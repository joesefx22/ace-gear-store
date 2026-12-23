import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  InsufficientStockError,
  convertOrderReservationsToSale,
  releaseOrderReservations,
  reserveOrderInventory,
} from "@/lib/core/inventory";
import { logger } from "@/lib/core/logger";
import {
  assertPaymentAttemptTransition,
  type PaymentAttemptStatus,
} from "@/lib/core/state-machines";
import { enqueueOutboxEvent, reconcileProviderTransactionDeltas } from "@/lib/payments/ledger";
import { inquirePaymobTransaction } from "@/lib/payments/paymob";

export async function reconcilePaymobAttempts(batchLimit = 50) {
  const payload = await getPayload({ config: configPromise });
  const candidates = await payload.db.drizzle.execute(sql`
    SELECT id, payment_id, order_id, internal_reference, paymob_order_id, status
      FROM payment_attempts
     WHERE status = 'ambiguous_timeout' OR (status = 'awaiting_gateway' AND expires_at <= NOW())
     ORDER BY expires_at ASC LIMIT ${batchLimit}
  `);

  let resolvedPaid = 0;
  let resolvedFailedOrExpired = 0;
  let stillAmbiguous = 0;

  for (const row of candidates.rows ?? []) {
    const attempt = row as {
      id: number;
      payment_id: number;
      order_id: number;
      internal_reference: string;
      paymob_order_id: string | null;
      status: PaymentAttemptStatus;
    };
    try {
      const inquiry = await inquirePaymobTransaction({
        merchantOrderId: attempt.internal_reference,
        paymobOrderId: attempt.paymob_order_id,
      });
      if (!inquiry.found) {
        await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
          assertPaymentAttemptTransition(attempt.status, "expired", { resolvedByInquiry: true });
          await tx.execute(
            sql`UPDATE payment_attempts SET status = 'expired', updated_at = NOW() WHERE id = ${attempt.id} AND status = ${attempt.status}`,
          );
        });
        resolvedFailedOrExpired += 1;
        continue;
      }
      if (inquiry.pending) {
        stillAmbiguous += 1;
        continue;
      }

      if (inquiry.isCaptured && inquiry.capturedAmountMinor > 0n) {
        await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
          const ordRes = await tx.execute(
            sql`SELECT id, status, cancellation_reason FROM orders WHERE id = ${attempt.order_id} FOR UPDATE`,
          );
          const order = ordRes.rows?.[0] as any;
          if (!order) return;

          assertPaymentAttemptTransition(attempt.status, "paid", { resolvedByInquiry: true });
          await tx.execute(
            sql`UPDATE payment_attempts SET status = 'paid', updated_at = NOW() WHERE id = ${attempt.id}`,
          );
          const reconciled = await reconcileProviderTransactionDeltas(tx, {
            paymentId: attempt.payment_id,
            orderId: attempt.order_id,
            attemptId: attempt.id,
            provider: "paymob",
            providerTransactionId: inquiry.transactionId,
            reportedCapturedMinor: inquiry.capturedAmountMinor,
            reportedRefundedMinor: inquiry.refundedAmountMinor,
            isLateProviderEvent: false,
          });

          if (order.status === "pending_confirmation") {
            await convertOrderReservationsToSale(tx, attempt.order_id, {
              reason: "inquiry_reconciled_capture",
            });
            await tx.execute(
              sql`UPDATE orders SET status = 'confirmed', updated_at = NOW() WHERE id = ${attempt.order_id}`,
            );
          } else if (
            order.status === "cancelled" &&
            order.cancellation_reason === "reservation_expired"
          ) {
            const itemsRes = await tx.execute(
              sql`SELECT product_id, variant_id, quantity FROM orders_items WHERE _parent_id = ${attempt.order_id}`,
            );
            try {
              await reserveOrderInventory(
                tx,
                (itemsRes.rows ?? []).map((i: any) => ({
                  productId: Number(i.product_id),
                  variantId: i.variant_id ? Number(i.variant_id) : undefined,
                  quantity: Number(i.quantity),
                })),
                attempt.order_id,
                new Date(Date.now() + 5 * 60 * 1000),
              );
              await convertOrderReservationsToSale(tx, attempt.order_id, {
                reason: "inquiry_late_capture_recovered",
              });
              await tx.execute(
                sql`UPDATE orders SET status = 'confirmed', cancellation_reason = NULL, updated_at = NOW() WHERE id = ${attempt.order_id}`,
              );
            } catch (stockErr) {
              if (!(stockErr instanceof InsufficientStockError)) throw stockErr;
              await tx.execute(
                sql`UPDATE orders SET status = 'exception', fulfillment_status = 'failed', updated_at = NOW() WHERE id = ${attempt.order_id}`,
              );
              await tx.execute(sql`
                INSERT INTO refunds (payment_id, order_id, amount_minor, reason, status, notes, created_at, updated_at)
                VALUES (${attempt.payment_id}, ${attempt.order_id}, ${reconciled.captureDeltaMinor.toString()}::bigint, 'late_payment_oversold', 'requested', 'Inquiry reconciled capture after stock oversold', NOW(), NOW())
              `);
              await enqueueOutboxEvent(tx, "admin.payment_exception", {
                orderId: attempt.order_id,
                reason: "late_payment_oversold",
              });
            }
          }
        });
        resolvedPaid += 1;
      } else {
        await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
          assertPaymentAttemptTransition(attempt.status, "failed", { resolvedByInquiry: true });
          await tx.execute(
            sql`UPDATE payment_attempts SET status = 'failed', updated_at = NOW() WHERE id = ${attempt.id}`,
          );
          await releaseOrderReservations(tx, attempt.order_id, "expired");
        });
        resolvedFailedOrExpired += 1;
      }
    } catch (err) {
      stillAmbiguous += 1;
      logger.error({ err, attemptId: attempt.id }, "Paymob inquiry reconciliation deferred");
    }
  }
  return { resolvedPaid, resolvedFailedOrExpired, stillAmbiguous };
}

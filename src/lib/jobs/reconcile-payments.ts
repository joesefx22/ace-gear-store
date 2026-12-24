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
  assertRefundAttemptTransition,
  type PaymentAttemptStatus,
  type RefundAttemptStatus,
} from "@/lib/core/state-machines";
import { enqueueOutboxEvent, reconcileProviderTransactionDeltas } from "@/lib/payments/ledger";
import { inquirePaymobTransaction } from "@/lib/payments/paymob";

export async function reconcilePaymobAttempts(batchLimit = 50) {
  const payload = await getPayload({ config: configPromise });

  // Include stuck `initiating` attempts (>2 min old), `ambiguous_timeout`, and expired `awaiting_gateway`
  const candidates = await payload.db.drizzle.execute(sql`
    SELECT id, payment_id, order_id, internal_reference, paymob_order_id, status
      FROM payment_attempts
     WHERE status = 'ambiguous_timeout'
        OR (status = 'awaiting_gateway' AND expires_at <= NOW())
        OR (status = 'initiating' AND created_at <= NOW() - INTERVAL '2 minutes')
     ORDER BY expires_at ASC
     LIMIT ${batchLimit}
  `);

  let resolvedPaid = 0;
  let resolvedFailedOrExpired = 0;
  let stillAmbiguous = 0;

  for (const row of candidates.rows ?? []) {
    const candidate = row as {
      id: number;
      payment_id: number;
      order_id: number;
      internal_reference: string;
      paymob_order_id: string | null;
      status: PaymentAttemptStatus;
    };
    try {
      const inquiry = await inquirePaymobTransaction({
        merchantOrderId: candidate.internal_reference,
        paymobOrderId: candidate.paymob_order_id,
      });

      if (!inquiry.found) {
        const changed = await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
          const lockedRes = await tx.execute(
            sql`SELECT status FROM payment_attempts WHERE id = ${candidate.id} FOR UPDATE`,
          );
          const currentStatus = (lockedRes.rows?.[0] as any)?.status as PaymentAttemptStatus | undefined;
          if (!currentStatus || currentStatus === "paid" || currentStatus === "failed" || currentStatus === "expired") {
            return false;
          }
          const nextStatus: PaymentAttemptStatus = currentStatus === "initiating" ? "failed" : "expired";
          assertPaymentAttemptTransition(currentStatus, nextStatus, { resolvedByInquiry: true });
          await tx.execute(
            sql`UPDATE payment_attempts SET status = ${nextStatus}, updated_at = NOW() WHERE id = ${candidate.id}`,
          );
          return true;
        });
        if (changed) resolvedFailedOrExpired += 1;
        continue;
      }

      if (inquiry.pending) {
        stillAmbiguous += 1;
        continue;
      }

      if (inquiry.isCaptured && inquiry.capturedAmountMinor > 0n) {
        const changed = await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
          const lockedAttRes = await tx.execute(
            sql`SELECT status FROM payment_attempts WHERE id = ${candidate.id} FOR UPDATE`,
          );
          const currentStatus = (lockedAttRes.rows?.[0] as any)?.status as PaymentAttemptStatus | undefined;
          if (!currentStatus) return false;

          const ordRes = await tx.execute(
            sql`SELECT id, status, cancellation_reason FROM orders WHERE id = ${candidate.order_id} FOR UPDATE`,
          );
          const order = ordRes.rows?.[0] as any;
          if (!order) return false;

          const isTerminal = currentStatus === "failed" || currentStatus === "expired";
          if (!isTerminal && currentStatus !== "paid") {
            if (currentStatus === "initiating") {
              assertPaymentAttemptTransition("initiating", "awaiting_gateway");
              assertPaymentAttemptTransition("awaiting_gateway", "paid");
            } else {
              assertPaymentAttemptTransition(currentStatus, "paid", { resolvedByInquiry: true });
            }
            await tx.execute(
              sql`UPDATE payment_attempts SET status = 'paid', updated_at = NOW() WHERE id = ${candidate.id}`,
            );
          }

          const reconciled = await reconcileProviderTransactionDeltas(tx, {
            paymentId: candidate.payment_id,
            orderId: candidate.order_id,
            attemptId: candidate.id,
            provider: "paymob",
            providerTransactionId: inquiry.transactionId,
            reportedCapturedMinor: inquiry.capturedAmountMinor,
            reportedRefundedMinor: inquiry.refundedAmountMinor,
            isLateProviderEvent: isTerminal,
          });

          if (reconciled.captureDeltaMinor > 0n) {
            if (order.status === "pending_confirmation") {
              await convertOrderReservationsToSale(tx, candidate.order_id, {
                reason: "inquiry_reconciled_capture",
              });
              await tx.execute(
                sql`UPDATE orders SET status = 'confirmed', updated_at = NOW() WHERE id = ${candidate.order_id}`,
              );
            } else if (
              order.status === "cancelled" &&
              order.cancellation_reason === "reservation_expired"
            ) {
              const itemsRes = await tx.execute(
                sql`SELECT product_id, variant_id, quantity FROM orders_items WHERE _parent_id = ${candidate.order_id}`,
              );
              let reReserved = false;
              await tx.execute(sql`SAVEPOINT sp_inquiry_late_reserve`);
              try {
                await reserveOrderInventory(
                  tx,
                  (itemsRes.rows ?? []).map((i: any) => ({
                    productId: Number(i.product_id),
                    variantId: i.variant_id ? Number(i.variant_id) : undefined,
                    quantity: Number(i.quantity),
                  })),
                  candidate.order_id,
                  new Date(Date.now() + 5 * 60 * 1000),
                );
                await convertOrderReservationsToSale(tx, candidate.order_id, {
                  reason: "inquiry_late_capture_recovered",
                });
                await tx.execute(sql`RELEASE SAVEPOINT sp_inquiry_late_reserve`);
                reReserved = true;
              } catch (stockErr) {
                await tx.execute(sql`ROLLBACK TO SAVEPOINT sp_inquiry_late_reserve`);
                await tx.execute(sql`RELEASE SAVEPOINT sp_inquiry_late_reserve`);
                if (!(stockErr instanceof InsufficientStockError)) throw stockErr;
              }

              if (reReserved) {
                await tx.execute(
                  sql`UPDATE orders SET status = 'confirmed', cancellation_reason = NULL, updated_at = NOW() WHERE id = ${candidate.order_id}`,
                );
              } else {
                await tx.execute(
                  sql`UPDATE orders SET status = 'exception', fulfillment_status = 'failed', updated_at = NOW() WHERE id = ${candidate.order_id}`,
                );
                await tx.execute(sql`
                  INSERT INTO refunds (payment_id, order_id, amount_minor, reason, status, notes, created_at, updated_at)
                  VALUES (${candidate.payment_id}, ${candidate.order_id}, ${reconciled.captureDeltaMinor.toString()}::bigint, 'late_payment_oversold', 'requested', 'Inquiry reconciled capture after stock oversold', NOW(), NOW())
                `);
                await enqueueOutboxEvent(tx, "admin.payment_exception", {
                  orderId: candidate.order_id,
                  reason: "late_payment_oversold",
                });
              }
            }
          }
          return true;
        });
        if (changed) resolvedPaid += 1;
      } else {
        const changed = await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
          const lockedAttRes = await tx.execute(
            sql`SELECT status FROM payment_attempts WHERE id = ${candidate.id} FOR UPDATE`,
          );
          const currentStatus = (lockedAttRes.rows?.[0] as any)?.status as PaymentAttemptStatus | undefined;
          if (!currentStatus || currentStatus === "paid" || currentStatus === "failed" || currentStatus === "expired") {
            return false;
          }
          assertPaymentAttemptTransition(currentStatus, "failed", { resolvedByInquiry: true });
          await tx.execute(
            sql`UPDATE payment_attempts SET status = 'failed', updated_at = NOW() WHERE id = ${candidate.id}`,
          );
          await releaseOrderReservations(tx, candidate.order_id, "expired");
          return true;
        });
        if (changed) resolvedFailedOrExpired += 1;
      }
    } catch (err) {
      stillAmbiguous += 1;
      logger.error({ err, attemptId: candidate.id }, "Paymob inquiry reconciliation deferred");
    }
  }

  // Reconcile stuck / ambiguous refund_attempts so failed or timed-out refunds never block retries forever
  const refundCandidates = await payload.db.drizzle.execute(sql`
    SELECT ra.id, ra.refund_id, ra.payment_id, ra.amount_minor, ra.status,
           pt.provider_transaction_id, p.order_id, pa.internal_reference, pa.paymob_order_id
      FROM refund_attempts ra
      JOIN payments p ON p.id = ra.payment_id
      LEFT JOIN provider_transactions pt ON pt.id = ra.provider_transaction_record_id
      LEFT JOIN payment_attempts pa ON pa.id = pt.attempt_id
     WHERE ra.status = 'ambiguous_timeout'
        OR (ra.status = 'awaiting_gateway' AND ra.expires_at <= NOW())
        OR (ra.status = 'initiating' AND ra.created_at <= NOW() - INTERVAL '2 minutes')
     ORDER BY ra.expires_at ASC
     LIMIT ${batchLimit}
  `);

  let reconciledRefundAttempts = 0;
  for (const rawRef of refundCandidates.rows ?? []) {
    const r = rawRef as {
      id: number;
      refund_id: number;
      payment_id: number;
      order_id: number;
      amount_minor: string | number;
      status: RefundAttemptStatus;
      provider_transaction_id: string | null;
      internal_reference: string | null;
      paymob_order_id: string | null;
    };
    try {
      const inquiry = await inquirePaymobTransaction({
        merchantOrderId: r.internal_reference,
        paymobOrderId: r.paymob_order_id,
      });
      await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        const lockRa = await tx.execute(
          sql`SELECT status FROM refund_attempts WHERE id = ${r.id} FOR UPDATE`,
        );
        const curStatus = (lockRa.rows?.[0] as any)?.status as RefundAttemptStatus | undefined;
        if (!curStatus || curStatus === "succeeded" || curStatus === "failed") return;

        if (inquiry.found && inquiry.refundedAmountMinor > 0n && r.provider_transaction_id) {
          const reconciled = await reconcileProviderTransactionDeltas(tx, {
            paymentId: r.payment_id,
            orderId: r.order_id,
            provider: "paymob",
            providerTransactionId: r.provider_transaction_id,
            reportedCapturedMinor: inquiry.capturedAmountMinor,
            reportedRefundedMinor: inquiry.refundedAmountMinor,
            isLateProviderEvent: false,
            refundId: r.refund_id,
            refundAttemptId: r.id,
          });
          if (reconciled.refundDeltaMinor > 0n) {
            if (curStatus === "initiating") {
              assertRefundAttemptTransition("initiating", "awaiting_gateway");
              assertRefundAttemptTransition("awaiting_gateway", "succeeded");
            } else {
              assertRefundAttemptTransition(curStatus, "succeeded", { resolvedByInquiry: true });
            }
            await tx.execute(sql`UPDATE refund_attempts SET status = 'succeeded', updated_at = NOW() WHERE id = ${r.id}`);
            await tx.execute(sql`UPDATE refunds SET status = 'succeeded', updated_at = NOW() WHERE id = ${r.refund_id}`);
            reconciledRefundAttempts += 1;
            return;
          }
        }

        assertRefundAttemptTransition(curStatus, "failed", { resolvedByInquiry: true });
        await tx.execute(sql`UPDATE refund_attempts SET status = 'failed', updated_at = NOW() WHERE id = ${r.id}`);
        await tx.execute(sql`UPDATE refunds SET status = 'failed', updated_at = NOW() WHERE id = ${r.refund_id} AND status = 'processing'`);
        reconciledRefundAttempts += 1;
      });
    } catch (err) {
      logger.error({ err, refundAttemptId: r.id }, "RefundAttempt reconciliation deferred");
    }
  }

  return { resolvedPaid, resolvedFailedOrExpired, stillAmbiguous, reconciledRefundAttempts };
}

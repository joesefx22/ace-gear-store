import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";

import type { Payload, PayloadRequest } from "payload";

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  InsufficientStockError,
  convertOrderReservationsToSale,
  releaseOrderReservations,
  reserveOrderInventory,
} from "@/lib/core/inventory";
import { logger } from "@/lib/core/logger";
import { parseMinorUnits } from "@/lib/core/money";
import {
  assertPaymentAttemptTransition,
  type PaymentAttemptStatus,
} from "@/lib/core/state-machines";
import {
  paymobCallbackEnvelopeSchema,
  paymobTransactionObjSchema,
} from "@/lib/core/validation";
import { enqueueOutboxEvent, reconcileProviderTransactionDeltas } from "@/lib/payments/ledger";
import { buildRedactedPaymobAudit, verifyPaymobTransactionHmac } from "@/lib/payments/paymob";

const INBOX_LEASE_SECONDS = 60;
const RETENTION_DAYS = 90;

export type WebhookProcessOutcome = {
  httpStatus: number;
  outcome:
    | "ignored_token_callback"
    | "already_processed"
    | "locked_in_progress"
    | "processed"
    | "invalid_signature"
    | "invalid_payload"
    | "failed";
  message: string;
};

export async function handlePaymobWebhookRequest(params: {
  payload: Payload;
  req: Request;
  rawBody: string;
  queryHmac?: string | null;
}): Promise<WebhookProcessOutcome> {
  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(params.rawBody);
  } catch {
    return { httpStatus: 400, outcome: "invalid_payload", message: "Invalid JSON" };
  }

  const envParsed = paymobCallbackEnvelopeSchema.safeParse(jsonBody);
  if (!envParsed.success) {
    return { httpStatus: 400, outcome: "invalid_payload", message: "Invalid Paymob envelope" };
  }

  const eventType = envParsed.data.type.toUpperCase();
  if (eventType === "TOKEN") {
    logger.info({ eventType }, "Ignoring Paymob TOKEN callback");
    return { httpStatus: 200, outcome: "ignored_token_callback", message: "Token callback ignored" };
  }
  if (eventType !== "TRANSACTION") {
    return {
      httpStatus: 200,
      outcome: "ignored_token_callback",
      message: `Unsupported type ${eventType}`,
    };
  }

  const receivedHmac = envParsed.data.hmac ?? params.queryHmac ?? null;
  if (!verifyPaymobTransactionHmac(envParsed.data.obj, receivedHmac)) {
    logger.warn("Paymob webhook rejected due to invalid HMAC signature");
    return { httpStatus: 401, outcome: "invalid_signature", message: "Invalid signature" };
  }

  const txParsed = paymobTransactionObjSchema.safeParse(envParsed.data.obj);
  if (!txParsed.success) {
    return { httpStatus: 400, outcome: "invalid_payload", message: "Invalid transaction payload" };
  }

  const txObj = txParsed.data;
  const { dedupKey, payloadSha256, redactedPayload } = buildRedactedPaymobAudit({
    rawBody: params.rawBody,
    eventType,
    obj: txObj,
  });
  const retentionExpiresAt = new Date(
    Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  await params.payload.db.drizzle.execute(sql`
    INSERT INTO integration_events (provider, dedup_key, event_type, status, payload_sha256, redacted_payload, attempt_count, retention_expires_at, created_at, updated_at)
    VALUES ('paymob', ${dedupKey}, ${eventType}, 'received', ${payloadSha256}, ${JSON.stringify(redactedPayload)}::jsonb, 0, ${retentionExpiresAt}, NOW(), NOW())
    ON CONFLICT (provider, dedup_key) DO NOTHING
  `);

  const inboxRes = await params.payload.db.drizzle.execute(sql`
    SELECT id FROM integration_events WHERE provider = 'paymob' AND dedup_key = ${dedupKey}
  `);
  const inboxRow = inboxRes.rows?.[0] as any;
  if (!inboxRow) {
    return { httpStatus: 500, outcome: "failed", message: "Inbox record lookup failed" };
  }

  return processInboxEventById(
    params.payload,
    Number(inboxRow.id),
    params.req as unknown as PayloadRequest,
  );
}

export async function processInboxEventById(
  payload: Payload,
  inboxEventId: number,
  req?: PayloadRequest,
): Promise<WebhookProcessOutcome> {
  const claimRes = await payload.db.drizzle.execute(sql`
    UPDATE integration_events
       SET status = 'processing',
           attempt_count = attempt_count + 1,
           locked_until = NOW() + (${INBOX_LEASE_SECONDS} * INTERVAL '1 second'),
           updated_at = NOW()
     WHERE id = ${inboxEventId}
       AND (status IN ('received', 'failed') OR (status = 'processing' AND (locked_until IS NULL OR locked_until < NOW())))
    RETURNING id, redacted_payload
  `);

  const claimed = claimRes.rows?.[0] as any;
  if (!claimed) {
    const check = await payload.db.drizzle.execute(
      sql`SELECT status FROM integration_events WHERE id = ${inboxEventId}`,
    );
    if ((check.rows?.[0] as any)?.status === "processed") {
      return { httpStatus: 200, outcome: "already_processed", message: "Already processed" };
    }
    return { httpStatus: 409, outcome: "locked_in_progress", message: "Event currently locked" };
  }

  const data = claimed.redacted_payload as {
    providerTransactionId: string;
    paymobOrderId: string;
    merchantOrderId: string | null;
    success: boolean;
    pending: boolean;
    isCaptured: boolean;
    capturedAmountCents: number;
    amountCents: number;
    isRefunded: boolean;
    refundedAmountCents: number;
    isVoided: boolean;
    currency: string;
  };

  try {
    if (data.currency !== "EGP") throw new Error(`Unsupported currency: ${data.currency}`);

    await withPayloadTransaction(payload as any, req, async (_txReq, tx) => {
      const attRes = data.merchantOrderId
        ? await tx.execute(
            sql`SELECT id, payment_id, order_id, status FROM payment_attempts WHERE internal_reference = ${data.merchantOrderId} FOR UPDATE`,
          )
        : await tx.execute(
            sql`SELECT id, payment_id, order_id, status FROM payment_attempts WHERE paymob_order_id = ${data.paymobOrderId} FOR UPDATE`,
          );

      const attempt = attRes.rows?.[0] as any;
      if (!attempt) {
        throw new Error(
          `No payment_attempt found for merchantOrderId=${data.merchantOrderId ?? "null"}`,
        );
      }

      const attemptId = Number(attempt.id);
      const paymentId = Number(attempt.payment_id);
      const orderId = Number(attempt.order_id);
      const attemptStatus = attempt.status as PaymentAttemptStatus;

      const ordRes = await tx.execute(
        sql`SELECT id, status, cancellation_reason FROM orders WHERE id = ${orderId} FOR UPDATE`,
      );
      const order = ordRes.rows?.[0] as any;
      if (!order) throw new Error(`Order #${orderId} not found`);

      const payBeforeRes = await tx.execute(
        sql`SELECT expected_amount_minor, captured_amount_minor FROM payments WHERE id = ${paymentId} FOR UPDATE`,
      );
      const payBefore = payBeforeRes.rows?.[0] as any;
      const prevCapturedTotal = parseMinorUnits(payBefore.captured_amount_minor);
      const expectedAmountMinor = parseMinorUnits(payBefore.expected_amount_minor);

      const isCaptured =
        data.success &&
        !data.pending &&
        !data.isVoided &&
        (data.isCaptured ||
          (data as any).isCapture === true ||
          data.capturedAmountCents > 0 ||
          ((data as any).isAuth !== true && (data as any).isStandalonePayment !== false));
      const reportedCapturedMinor = isCaptured
        ? parseMinorUnits(data.capturedAmountCents || data.amountCents)
        : 0n;
      const reportedRefundedMinor = parseMinorUnits(data.refundedAmountCents ?? 0);
      const isTerminalClosedAttempt = attemptStatus === "failed" || attemptStatus === "expired";

      if (isCaptured || reportedRefundedMinor > 0n) {
        const reconciled = await reconcileProviderTransactionDeltas(tx, {
          paymentId,
          orderId,
          attemptId,
          provider: "paymob",
          providerTransactionId: data.providerTransactionId,
          reportedCapturedMinor,
          reportedRefundedMinor,
          isLateProviderEvent: isTerminalClosedAttempt,
        });

        if (isCaptured && !isTerminalClosedAttempt && attemptStatus !== "paid") {
          assertPaymentAttemptTransition(attemptStatus, "paid", {
            resolvedByInquiry: attemptStatus === "ambiguous_timeout",
          });
          await tx.execute(
            sql`UPDATE payment_attempts SET status = 'paid', updated_at = NOW() WHERE id = ${attemptId}`,
          );
        }

        if (reconciled.captureDeltaMinor > 0n) {
          const totalCapturedAfter = reconciled.paymentTotals.capturedAmountMinor;

          if (prevCapturedTotal >= expectedAmountMinor) {
            await tx.execute(
              sql`UPDATE orders SET status = 'exception', updated_at = NOW() WHERE id = ${orderId}`,
            );
            await tx.execute(sql`
              INSERT INTO refunds (payment_id, order_id, amount_minor, reason, status, notes, created_at, updated_at)
              VALUES (${paymentId}, ${orderId}, ${reconciled.captureDeltaMinor.toString()}::bigint, 'duplicate_payment', 'requested', ${`Duplicate capture tx ${data.providerTransactionId}`}, NOW(), NOW())
            `);
            await enqueueOutboxEvent(tx, "admin.duplicate_payment_refund_required", {
              orderId,
              paymentId,
              providerTransactionId: data.providerTransactionId,
              amountMinor: reconciled.captureDeltaMinor.toString(),
            });
          } else if (order.status === "pending_confirmation" && totalCapturedAfter >= expectedAmountMinor) {
            await convertOrderReservationsToSale(tx, orderId, { reason: "paymob_captured" });
            await tx.execute(
              sql`UPDATE orders SET status = 'confirmed', updated_at = NOW() WHERE id = ${orderId}`,
            );
            await enqueueOutboxEvent(tx, "order.payment_confirmed", { orderId, paymentId });
          } else if (order.status === "cancelled") {
            if (order.cancellation_reason === "reservation_expired") {
              const itemsRes = await tx.execute(
                sql`SELECT product_id, variant_id, quantity FROM orders_items WHERE _parent_id = ${orderId}`,
              );
              let reReserved = false;
              await tx.execute(sql`SAVEPOINT sp_late_capture_reserve`);
              try {
                await reserveOrderInventory(
                  tx,
                  (itemsRes.rows ?? []).map((r: any) => ({
                    productId: Number(r.product_id),
                    variantId: r.variant_id ? Number(r.variant_id) : undefined,
                    quantity: Number(r.quantity),
                  })),
                  orderId,
                  new Date(Date.now() + 5 * 60 * 1000),
                );
                await convertOrderReservationsToSale(tx, orderId, {
                  reason: "late_paymob_capture_recovered",
                });
                await tx.execute(sql`RELEASE SAVEPOINT sp_late_capture_reserve`);
                reReserved = true;
              } catch (stockErr) {
                await tx.execute(sql`ROLLBACK TO SAVEPOINT sp_late_capture_reserve`);
                await tx.execute(sql`RELEASE SAVEPOINT sp_late_capture_reserve`);
                if (!(stockErr instanceof InsufficientStockError)) throw stockErr;
              }

              if (reReserved) {
                await tx.execute(
                  sql`UPDATE orders SET status = 'confirmed', cancellation_reason = NULL, updated_at = NOW() WHERE id = ${orderId}`,
                );
                await enqueueOutboxEvent(tx, "order.late_capture_recovered", { orderId, paymentId });
              } else {
                await tx.execute(
                  sql`UPDATE orders SET status = 'exception', fulfillment_status = 'failed', updated_at = NOW() WHERE id = ${orderId}`,
                );
                await tx.execute(sql`
                  INSERT INTO refunds (payment_id, order_id, amount_minor, reason, status, notes, created_at, updated_at)
                  VALUES (${paymentId}, ${orderId}, ${reconciled.captureDeltaMinor.toString()}::bigint, 'late_payment_oversold', 'requested', ${`Late capture oversold tx ${data.providerTransactionId}`}, NOW(), NOW())
                `);
                await enqueueOutboxEvent(tx, "admin.payment_exception", {
                  orderId,
                  paymentId,
                  reason: "late_payment_oversold",
                });
              }
            } else {
              await tx.execute(
                sql`UPDATE orders SET status = 'exception', fulfillment_status = 'failed', updated_at = NOW() WHERE id = ${orderId}`,
              );
              await tx.execute(sql`
                INSERT INTO refunds (payment_id, order_id, amount_minor, reason, status, notes, created_at, updated_at)
                VALUES (${paymentId}, ${orderId}, ${reconciled.captureDeltaMinor.toString()}::bigint, 'cancelled_order', 'requested', ${`Late capture on cancelled order tx ${data.providerTransactionId}`}, NOW(), NOW())
              `);
              await enqueueOutboxEvent(tx, "admin.payment_exception", {
                orderId,
                paymentId,
                reason: "cancelled_order",
              });
            }
          }
        }
      } else if (!data.success && !data.pending) {
        if (attemptStatus === "awaiting_gateway" || attemptStatus === "initiating") {
          assertPaymentAttemptTransition(attemptStatus, "failed");
          await tx.execute(
            sql`UPDATE payment_attempts SET status = 'failed', updated_at = NOW() WHERE id = ${attemptId}`,
          );
        }
        if (prevCapturedTotal === 0n && order.status === "pending_confirmation") {
          await tx.execute(
            sql`UPDATE payments SET status = 'failed', updated_at = NOW() WHERE id = ${paymentId} AND captured_amount_minor = 0`,
          );
          await tx.execute(
            sql`UPDATE orders SET status = 'cancelled', cancellation_reason = 'payment_failed', updated_at = NOW() WHERE id = ${orderId} AND status = 'pending_confirmation'`,
          );
          await releaseOrderReservations(tx, orderId, "released");
        }
      }

      await tx.execute(sql`
        UPDATE integration_events
           SET status = 'processed', processed_at = NOW(), locked_until = NULL, last_error = NULL, updated_at = NOW()
         WHERE id = ${inboxEventId}
      `);
    });

    return { httpStatus: 200, outcome: "processed", message: "Webhook processed" };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : "Unknown webhook error";
    logger.error({ err, inboxEventId }, "Webhook processing failed; marked for retry");
    await payload.db.drizzle.execute(sql`
      UPDATE integration_events SET status = 'failed', locked_until = NULL, last_error = ${errMsg.slice(0, 1000)}, updated_at = NOW()
       WHERE id = ${inboxEventId}
    `);
    return { httpStatus: 500, outcome: "failed", message: "Processing failed; scheduled for retry" };
  }
}

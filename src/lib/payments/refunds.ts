import "server-only";

import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";

import type { Payload, PayloadRequest } from "payload";

import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { type MinorAmount, parseMinorUnits } from "@/lib/core/money";
import { assertRefundAttemptTransition, assertRefundTransition, type RefundStatus } from "@/lib/core/state-machines";
import {
  applyPaymentAggregateDelta,
  postLedgerTransaction,
  reconcileProviderTransactionDeltas,
} from "@/lib/payments/ledger";
import { PaymobGatewayError, dispatchPaymobGatewayRefund } from "@/lib/payments/paymob";

export type RefundReason =
  | "return"
  | "late_payment_oversold"
  | "duplicate_payment"
  | "cancelled_order"
  | "admin";

export async function createRefundRecord(params: {
  payload: Payload;
  req: PayloadRequest | Request;
  orderId: number;
  amountMinor: MinorAmount;
  reason: RefundReason;
  returnRequestId?: number | null;
  adminUserId: number;
  notes?: string | null;
}): Promise<{ refundId: number }> {
  if (params.amountMinor <= 0n) {
    throw Object.assign(new Error("Refund amount must be positive"), { statusCode: 400 });
  }

  return withPayloadTransaction(params.payload as any, params.req, async (txReq, tx) => {
    const payRes = await tx.execute(sql`
      SELECT p.id, p.captured_amount_minor, p.refunded_amount_minor, o.customer_id
        FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.order_id = ${params.orderId} FOR UPDATE OF p
    `);
    const pay = payRes.rows?.[0] as any;
    if (!pay) throw Object.assign(new Error("Order payment not found"), { statusCode: 404 });

    const paymentId = Number(pay.id);
    const openRes = await tx.execute(
      sql`SELECT COALESCE(SUM(amount_minor), 0)::bigint AS open_sum FROM refunds WHERE payment_id = ${paymentId} AND status IN ('requested', 'processing')`,
    );
    const remaining =
      parseMinorUnits(pay.captured_amount_minor) -
      parseMinorUnits(pay.refunded_amount_minor) -
      parseMinorUnits(openRes.rows?.[0]?.open_sum ?? 0);

    if (params.amountMinor > remaining) {
      throw Object.assign(
        new Error(
          `Requested refund (${params.amountMinor.toString()}) exceeds refundable headroom (${remaining.toString()})`,
        ),
        { statusCode: 409 },
      );
    }

    const inserted = await tx.execute(sql`
      INSERT INTO refunds (payment_id, order_id, customer_id, return_request_id, amount_minor, reason, status, created_by_id, notes, created_at, updated_at)
      VALUES (${paymentId}, ${params.orderId}, ${pay.customer_id ?? null}, ${params.returnRequestId ?? null}, ${params.amountMinor.toString()}::bigint, ${params.reason}, 'requested', ${params.adminUserId}, ${params.notes ?? null}, NOW(), NOW())
      RETURNING id
    `);
    const refundId = Number(inserted.rows?.[0]?.id);
    await logAudit(txReq, {
      action: "refund.created",
      entity: "refunds",
      entityId: String(refundId),
      after: { orderId: params.orderId, amountMinor: params.amountMinor.toString(), reason: params.reason },
    });
    return { refundId };
  });
}

export async function executePaymobRefund(params: {
  payload: Payload;
  req: PayloadRequest | Request;
  refundId: number;
  providerTransactionRecordId: number;
}) {
  const claimed = await withPayloadTransaction(params.payload as any, params.req, async (_txReq, tx) => {
    const refRes = await tx.execute(
      sql`SELECT id, payment_id, order_id, amount_minor, status FROM refunds WHERE id = ${params.refundId} FOR UPDATE`,
    );
    const refund = refRes.rows?.[0] as any;
    if (!refund) throw Object.assign(new Error("Refund record not found"), { statusCode: 404 });

    const activeAttRes = await tx.execute(
      sql`SELECT id FROM refund_attempts WHERE refund_id = ${params.refundId} AND status IN ('initiating', 'awaiting_gateway', 'ambiguous_timeout') LIMIT 1`,
    );
    assertRefundTransition(refund.status as RefundStatus, "processing", {
      hasActiveOrAmbiguousRefundAttempt: Boolean(activeAttRes.rows?.[0]),
    });

    const ptRes = await tx.execute(
      sql`SELECT id, provider_transaction_id, last_reported_captured_minor, last_reported_refunded_minor FROM provider_transactions WHERE id = ${params.providerTransactionRecordId} AND payment_id = ${Number(refund.payment_id)} FOR UPDATE`,
    );
    const pt = ptRes.rows?.[0] as any;
    if (!pt) throw Object.assign(new Error("Provider transaction not found"), { statusCode: 404 });

    const refundAmount = parseMinorUnits(refund.amount_minor);
    const ptRemaining =
      parseMinorUnits(pt.last_reported_captured_minor) -
      parseMinorUnits(pt.last_reported_refunded_minor);
    if (refundAmount > ptRemaining) {
      throw Object.assign(
        new Error(
          `Refund exceeds remaining captured balance on provider tx (${ptRemaining.toString()})`,
        ),
        { statusCode: 409 },
      );
    }

    const numRes = await tx.execute(
      sql`SELECT COALESCE(MAX(attempt_number), 0)::int + 1 AS next_num FROM refund_attempts WHERE refund_id = ${params.refundId}`,
    );
    const attemptNumber = Number(numRes.rows?.[0]?.next_num ?? 1);
    const attInsert = await tx.execute(sql`
      INSERT INTO refund_attempts (uid, refund_id, payment_id, provider_transaction_record_id, attempt_number, internal_reference, amount_minor, status, expires_at, created_at, updated_at)
      VALUES (${randomUUID()}, ${params.refundId}, ${Number(refund.payment_id)}, ${params.providerTransactionRecordId}, ${attemptNumber}, ${`ace-ref-${params.refundId}-att-${attemptNumber}`}, ${refundAmount.toString()}::bigint, 'initiating', NOW() + INTERVAL '30 minutes', NOW(), NOW())
      RETURNING id
    `);
    await tx.execute(
      sql`UPDATE refunds SET status = 'processing', updated_at = NOW() WHERE id = ${params.refundId}`,
    );

    return {
      attemptId: Number(attInsert.rows?.[0]?.id),
      paymentId: Number(refund.payment_id),
      orderId: Number(refund.order_id),
      refundAmount,
      providerTransactionId: String(pt.provider_transaction_id),
      prevReportedCaptured: parseMinorUnits(pt.last_reported_captured_minor),
      prevReportedRefunded: parseMinorUnits(pt.last_reported_refunded_minor),
    };
  });

  try {
    const gatewayRes = await dispatchPaymobGatewayRefund({
      providerTransactionId: claimed.providerTransactionId,
      amountMinor: claimed.refundAmount,
    });
    await withPayloadTransaction(params.payload as any, params.req, async (_txReq, tx) => {
      // Strictly follow RefundAttempt state machine: initiating -> awaiting_gateway (-> succeeded)
      assertRefundAttemptTransition("initiating", "awaiting_gateway");
      await tx.execute(
        sql`UPDATE refund_attempts SET status = 'awaiting_gateway', provider_refund_id = ${gatewayRes.providerRefundId}, updated_at = NOW() WHERE id = ${claimed.attemptId} AND status = 'initiating'`,
      );

      if (gatewayRes.succeededImmediately) {
        assertRefundAttemptTransition("awaiting_gateway", "succeeded");
        await tx.execute(
          sql`UPDATE refund_attempts SET status = 'succeeded', updated_at = NOW() WHERE id = ${claimed.attemptId} AND status = 'awaiting_gateway'`,
        );
        await tx.execute(
          sql`UPDATE refunds SET status = 'succeeded', updated_at = NOW() WHERE id = ${params.refundId}`,
        );

        // Fresh FOR UPDATE read of provider_transactions avoids stale cumulative sums under concurrent refunds
        const freshPtRes = await tx.execute(sql`
          SELECT last_reported_captured_minor, last_reported_refunded_minor
            FROM provider_transactions
           WHERE id = ${params.providerTransactionRecordId}
           FOR UPDATE
        `);
        const freshPt = freshPtRes.rows?.[0] as any;
        const freshCaptured = parseMinorUnits(freshPt?.last_reported_captured_minor ?? claimed.prevReportedCaptured);
        const freshRefunded = parseMinorUnits(freshPt?.last_reported_refunded_minor ?? claimed.prevReportedRefunded);

        await reconcileProviderTransactionDeltas(tx, {
          paymentId: claimed.paymentId,
          orderId: claimed.orderId,
          provider: "paymob",
          providerTransactionId: claimed.providerTransactionId,
          reportedCapturedMinor: freshCaptured,
          reportedRefundedMinor: freshRefunded + claimed.refundAmount,
          isLateProviderEvent: false,
          refundId: params.refundId,
          refundAttemptId: claimed.attemptId,
        });
      }
    });
    return {
      attemptId: claimed.attemptId,
      status: gatewayRes.succeededImmediately ? "succeeded" : "awaiting_gateway",
    };
  } catch (err) {
    const isAmbiguous = !(err instanceof PaymobGatewayError) || err.kind !== "definitive_rejection";
    await withPayloadTransaction(params.payload as any, params.req, async (_txReq, tx) => {
      const nextAttStatus = isAmbiguous ? "ambiguous_timeout" : "failed";
      assertRefundAttemptTransition("initiating", nextAttStatus);
      await tx.execute(
        sql`UPDATE refund_attempts SET status = ${nextAttStatus}, updated_at = NOW() WHERE id = ${claimed.attemptId} AND status = 'initiating'`,
      );
      if (!isAmbiguous) {
        await tx.execute(
          sql`UPDATE refunds SET status = 'failed', updated_at = NOW() WHERE id = ${params.refundId}`,
        );
      }
    });
    return {
      attemptId: claimed.attemptId,
      status: isAmbiguous ? "ambiguous_timeout" : "failed",
    };
  }
}

export async function completeManualRefund(params: {
  payload: Payload;
  req: PayloadRequest | Request;
  refundId: number;
  bankTransferReference: string;
  provider: "instapay" | "cod_manual";
}) {
  await withPayloadTransaction(params.payload as any, params.req, async (txReq, tx) => {
    const refRes = await tx.execute(
      sql`SELECT id, payment_id, order_id, amount_minor, status FROM refunds WHERE id = ${params.refundId} FOR UPDATE`,
    );
    const refund = refRes.rows?.[0] as any;
    if (!refund) throw Object.assign(new Error("Refund record not found"), { statusCode: 404 });
    if (refund.status !== "requested" && refund.status !== "processing") {
      throw Object.assign(
        new Error(`Refund cannot be completed from status "${refund.status}"`),
        { statusCode: 409 },
      );
    }
    const amountMinor = parseMinorUnits(refund.amount_minor);
    const paymentId = Number(refund.payment_id);
    const posted = await postLedgerTransaction(tx, {
      paymentId,
      orderId: Number(refund.order_id),
      refundId: params.refundId,
      provider: params.provider,
      transactionType: "refund_settled",
      amountMinor,
      providerReference: params.bankTransferReference.trim(),
      idempotencyKey: `manual_refund:ref:${params.refundId}`,
    });
    if (posted.inserted) {
      await applyPaymentAggregateDelta(tx, { paymentId, refundedDeltaMinor: amountMinor });
    }
    await tx.execute(
      sql`UPDATE refunds SET status = 'succeeded', updated_at = NOW() WHERE id = ${params.refundId}`,
    );
    await logAudit(txReq, {
      action: "refund.manual_completed",
      entity: "refunds",
      entityId: String(params.refundId),
      after: { bankTransferReference: params.bankTransferReference.trim() },
    });
  });
}

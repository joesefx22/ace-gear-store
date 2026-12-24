import "server-only";

import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";

import type { DbTx } from "@/lib/core/inventory";
import type { PaymentStatus } from "@/lib/core/state-machines";

import { type MinorAmount, computeCumulativeDelta, parseMinorUnits } from "@/lib/core/money";
import { derivePaymentStatusFromTotals } from "@/lib/core/state-machines";

export type LedgerTransactionType =
  | "gateway_capture"
  | "instapay_verified"
  | "cod_collected"
  | "cod_settled"
  | "refund_settled"
  | "reversal"
  | "adjustment";

export type LedgerProvider = "paymob" | "instapay" | "cod_manual" | "cod_courier";

export async function postLedgerTransaction(
  tx: DbTx,
  params: {
    paymentId: number;
    orderId: number;
    attemptId?: number | null;
    providerTransactionRecordId?: number | null;
    refundId?: number | null;
    refundAttemptId?: number | null;
    shipmentId?: number | null;
    settlementBatchId?: number | null;
    reversalOfId?: number | null;
    provider: LedgerProvider;
    transactionType: LedgerTransactionType;
    isLateProviderEvent?: boolean;
    amountMinor: MinorAmount;
    providerReference?: string | null;
    idempotencyKey: string;
    occurredAt?: Date;
  },
): Promise<{ inserted: boolean; id: number | null }> {
  if (params.amountMinor <= 0n) return { inserted: false, id: null };

  const res = await tx.execute(sql`
    INSERT INTO payment_transactions (
      uid, payment_id, order_id, attempt_id, provider_transaction_record_id,
      refund_id, refund_attempt_id, shipment_id, settlement_batch_id, reversal_of_id,
      provider, transaction_type, is_late_provider_event, amount_minor, currency,
      provider_reference, idempotency_key, occurred_at, created_at, updated_at
    )
    VALUES (
      ${randomUUID()}, ${params.paymentId}, ${params.orderId}, ${params.attemptId ?? null},
      ${params.providerTransactionRecordId ?? null}, ${params.refundId ?? null}, ${params.refundAttemptId ?? null},
      ${params.shipmentId ?? null}, ${params.settlementBatchId ?? null}, ${params.reversalOfId ?? null},
      ${params.provider}, ${params.transactionType}, ${Boolean(params.isLateProviderEvent)},
      ${params.amountMinor.toString()}::bigint, 'EGP', ${params.providerReference ?? null},
      ${params.idempotencyKey}, ${(params.occurredAt ?? new Date()).toISOString()}, NOW(), NOW()
    )
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING id
  `);
  const row = res.rows?.[0];
  return { inserted: Boolean(row), id: row ? Number(row.id) : null };
}

export async function enqueueOutboxEvent(
  tx: DbTx,
  topic: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await tx.execute(sql`
    INSERT INTO outbox_events (uid, topic, payload, status, retry_count, next_attempt_at, created_at, updated_at)
    VALUES (${randomUUID()}, ${topic}, ${JSON.stringify(payload)}::jsonb, 'pending', 0, NOW(), NOW(), NOW())
  `);
}

export async function applyPaymentAggregateDelta(
  tx: DbTx,
  params: {
    paymentId: number;
    capturedDeltaMinor?: MinorAmount;
    refundedDeltaMinor?: MinorAmount;
    fallbackStatus?: "unpaid" | "pending" | "failed";
  },
): Promise<{
  expectedAmountMinor: MinorAmount;
  capturedAmountMinor: MinorAmount;
  refundedAmountMinor: MinorAmount;
  status: PaymentStatus;
}> {
  const payRes = await tx.execute(sql`
    SELECT id, expected_amount_minor, captured_amount_minor, refunded_amount_minor, status
      FROM payments WHERE id = ${params.paymentId} FOR UPDATE
  `);
  const row = payRes.rows?.[0];
  if (!row) throw new Error(`Payment #${params.paymentId} not found`);

  const expectedAmountMinor = parseMinorUnits(row.expected_amount_minor);
  const nextCaptured = parseMinorUnits(row.captured_amount_minor) + (params.capturedDeltaMinor ?? 0n);
  const nextRefunded = parseMinorUnits(row.refunded_amount_minor) + (params.refundedDeltaMinor ?? 0n);
  if (nextRefunded > nextCaptured) {
    throw new Error(
      `Refunded total (${nextRefunded.toString()}) cannot exceed captured total (${nextCaptured.toString()})`,
    );
  }

  const fallback =
    params.fallbackStatus ??
    (row.status === "unpaid" || row.status === "pending" || row.status === "failed"
      ? row.status
      : "pending");
  const nextStatus = derivePaymentStatusFromTotals({
    expectedAmountMinor,
    capturedAmountMinor: nextCaptured,
    refundedAmountMinor: nextRefunded,
    fallbackStatus: fallback,
  });

  await tx.execute(sql`
    UPDATE payments
       SET captured_amount_minor = ${nextCaptured.toString()}::bigint,
           refunded_amount_minor = ${nextRefunded.toString()}::bigint,
           status = ${nextStatus},
           updated_at = NOW()
     WHERE id = ${params.paymentId}
  `);
  return {
    expectedAmountMinor,
    capturedAmountMinor: nextCaptured,
    refundedAmountMinor: nextRefunded,
    status: nextStatus,
  };
}

export async function reconcileProviderTransactionDeltas(
  tx: DbTx,
  params: {
    paymentId: number;
    orderId: number;
    attemptId?: number | null;
    provider: "paymob";
    providerTransactionId: string;
    reportedCapturedMinor: MinorAmount;
    reportedRefundedMinor: MinorAmount;
    isLateProviderEvent: boolean;
    refundId?: number | null;
    refundAttemptId?: number | null;
  },
) {
  if (params.reportedRefundedMinor > params.reportedCapturedMinor) {
    throw new Error(`Provider transaction ${params.providerTransactionId} reported refunded > captured`);
  }

  await tx.execute(sql`
    INSERT INTO provider_transactions (
      uid, payment_id, order_id, attempt_id, provider, provider_transaction_id,
      last_reported_captured_minor, last_reported_refunded_minor, currency, status, created_at, updated_at
    )
    VALUES (${randomUUID()}, ${params.paymentId}, ${params.orderId}, ${params.attemptId ?? null}, ${params.provider}, ${params.providerTransactionId}, 0, 0, 'EGP', 'authorized', NOW(), NOW())
    ON CONFLICT (provider, provider_transaction_id) DO NOTHING
  `);

  const ptRes = await tx.execute(sql`
    SELECT id, last_reported_captured_minor, last_reported_refunded_minor
      FROM provider_transactions
     WHERE provider = ${params.provider} AND provider_transaction_id = ${params.providerTransactionId}
     FOR UPDATE
  `);
  const pt = ptRes.rows?.[0];
  const providerTxRecordId = Number(pt.id);

  const captureDeltaMinor = computeCumulativeDelta(
    parseMinorUnits(pt.last_reported_captured_minor),
    params.reportedCapturedMinor,
  );
  const refundDeltaMinor = computeCumulativeDelta(
    parseMinorUnits(pt.last_reported_refunded_minor),
    params.reportedRefundedMinor,
  );

  let appliedCapture = 0n;
  let appliedRefund = 0n;

  if (captureDeltaMinor > 0n) {
    const capPost = await postLedgerTransaction(tx, {
      paymentId: params.paymentId,
      orderId: params.orderId,
      attemptId: params.attemptId,
      providerTransactionRecordId: providerTxRecordId,
      provider: params.provider,
      transactionType: "gateway_capture",
      isLateProviderEvent: params.isLateProviderEvent,
      amountMinor: captureDeltaMinor,
      providerReference: params.providerTransactionId,
      idempotencyKey: `cap:${params.provider}:${params.providerTransactionId}:to:${params.reportedCapturedMinor.toString()}`,
    });
    if (capPost.inserted) appliedCapture = captureDeltaMinor;
  }

  if (refundDeltaMinor > 0n) {
    let resolvedRefundId = params.refundId ?? null;
    let resolvedRefundAttemptId = params.refundAttemptId ?? null;

    if (!resolvedRefundId) {
      // Match an existing open/processing refund for this payment first so it doesn't stay stuck
      const existingRefRes = await tx.execute(sql`
        SELECT id
          FROM refunds
         WHERE payment_id = ${params.paymentId}
           AND status IN ('processing', 'requested')
           AND amount_minor = ${refundDeltaMinor.toString()}::bigint
         ORDER BY created_at ASC
         LIMIT 1
         FOR UPDATE
      `);
      const existingRef = existingRefRes.rows?.[0] as any;
      if (existingRef) {
        resolvedRefundId = Number(existingRef.id);
        await tx.execute(sql`
          UPDATE refunds SET status = 'succeeded', updated_at = NOW() WHERE id = ${resolvedRefundId}
        `);
        const activeRefAtt = await tx.execute(sql`
          SELECT id FROM refund_attempts
           WHERE refund_id = ${resolvedRefundId}
             AND status IN ('awaiting_gateway', 'ambiguous_timeout')
           ORDER BY attempt_number DESC
           LIMIT 1
           FOR UPDATE
        `);
        if (activeRefAtt.rows?.[0]) {
          resolvedRefundAttemptId = Number((activeRefAtt.rows[0] as any).id);
          await tx.execute(sql`
            UPDATE refund_attempts SET status = 'succeeded', updated_at = NOW() WHERE id = ${resolvedRefundAttemptId}
          `);
        }
      } else {
        const refRes = await tx.execute(sql`
          INSERT INTO refunds (payment_id, order_id, amount_minor, reason, status, notes, created_at, updated_at)
          VALUES (${params.paymentId}, ${params.orderId}, ${refundDeltaMinor.toString()}::bigint, 'admin', 'succeeded', ${`Provider-initiated refund on tx ${params.providerTransactionId}`}, NOW(), NOW())
          RETURNING id
        `);
        resolvedRefundId = Number(refRes.rows?.[0]?.id);
      }
    }

    const refPost = await postLedgerTransaction(tx, {
      paymentId: params.paymentId,
      orderId: params.orderId,
      attemptId: params.attemptId,
      providerTransactionRecordId: providerTxRecordId,
      refundId: resolvedRefundId,
      refundAttemptId: resolvedRefundAttemptId,
      provider: params.provider,
      transactionType: "refund_settled",
      isLateProviderEvent: params.isLateProviderEvent,
      amountMinor: refundDeltaMinor,
      providerReference: params.providerTransactionId,
      idempotencyKey: `ref:${params.provider}:${params.providerTransactionId}:to:${params.reportedRefundedMinor.toString()}`,
    });
    if (refPost.inserted) appliedRefund = refundDeltaMinor;
  }

  const nextProviderStatus =
    params.reportedRefundedMinor > 0n
      ? params.reportedRefundedMinor >= params.reportedCapturedMinor
        ? "refunded"
        : "partially_refunded"
      : params.reportedCapturedMinor > 0n
        ? "captured"
        : "authorized";

  await tx.execute(sql`
    UPDATE provider_transactions
       SET last_reported_captured_minor = ${params.reportedCapturedMinor.toString()}::bigint,
           last_reported_refunded_minor = ${params.reportedRefundedMinor.toString()}::bigint,
           status = ${nextProviderStatus},
           updated_at = NOW()
     WHERE id = ${providerTxRecordId}
  `);

  const paymentTotals = await applyPaymentAggregateDelta(tx, {
    paymentId: params.paymentId,
    capturedDeltaMinor: appliedCapture,
    refundedDeltaMinor: appliedRefund,
  });

  return {
    providerTxRecordId,
    captureDeltaMinor: appliedCapture,
    refundDeltaMinor: appliedRefund,
    paymentTotals,
  };
}

export async function recordCodCollection(
  tx: DbTx,
  params: {
    shipmentId: number;
    collectedAmountMinor: MinorAmount;
    provider: "cod_manual" | "cod_courier";
    providerReference?: string | null;
  },
): Promise<void> {
  const shipRes = await tx.execute(
    sql`SELECT id, order_id, cod_collected_minor FROM shipments WHERE id = ${params.shipmentId} FOR UPDATE`,
  );
  const ship = shipRes.rows?.[0];
  if (!ship) throw new Error(`Shipment #${params.shipmentId} not found`);

  const orderId = Number(ship.order_id);
  const payRes = await tx.execute(sql`SELECT id FROM payments WHERE order_id = ${orderId} FOR UPDATE`);
  const paymentId = Number(payRes.rows?.[0]?.id);
  if (!paymentId) throw new Error(`Payment for order #${orderId} not found`);

  await tx.execute(sql`
    UPDATE shipments
       SET cod_collected_minor = COALESCE(cod_collected_minor, 0) + ${params.collectedAmountMinor.toString()}::bigint,
           cod_collected_at = COALESCE(cod_collected_at, NOW()),
           status = 'delivered',
           updated_at = NOW()
     WHERE id = ${params.shipmentId}
  `);

  const posted = await postLedgerTransaction(tx, {
    paymentId,
    orderId,
    shipmentId: params.shipmentId,
    provider: params.provider,
    transactionType: "cod_collected",
    amountMinor: params.collectedAmountMinor,
    providerReference: params.providerReference,
    idempotencyKey: `cod_collected:ship:${params.shipmentId}:${params.providerReference ?? "full"}`,
  });

  if (posted.inserted) {
    await applyPaymentAggregateDelta(tx, {
      paymentId,
      capturedDeltaMinor: params.collectedAmountMinor,
    });
  }
}

export async function recordCodSettlementBatch(
  tx: DbTx,
  params: {
    provider: "manual" | "jt" | "bosta";
    batchReference: string;
    bankStatementRef: string;
    receivedTotalMinor: MinorAmount;
    settledAt: Date;
    shipments: Array<{ shipmentId: number; settledAmountMinor: MinorAmount }>;
  },
): Promise<{ batchId: number }> {
  const sorted = [...params.shipments].sort((a, b) => a.shipmentId - b.shipmentId);
  let expectedTotalMinor = 0n;
  const lockedMeta = new Map<number, { orderId: number; paymentId: number }>();

  for (const entry of sorted) {
    expectedTotalMinor += entry.settledAmountMinor;
    const shipRes = await tx.execute(sql`
      SELECT s.id, s.order_id, s.cod_collected_minor, s.cod_settled_minor, p.id AS payment_id
        FROM shipments s JOIN payments p ON p.order_id = s.order_id
       WHERE s.id = ${entry.shipmentId}
       FOR UPDATE OF s
    `);
    const row = shipRes.rows?.[0];
    if (!row) throw Object.assign(new Error(`Shipment #${entry.shipmentId} not found`), { statusCode: 404 });

    const collected = parseMinorUnits(row.cod_collected_minor ?? 0);
    const settled = parseMinorUnits(row.cod_settled_minor ?? 0);
    if (collected <= 0n) {
      throw Object.assign(new Error(`Shipment #${entry.shipmentId} has no collected COD to settle`), {
        statusCode: 409,
      });
    }
    if (settled + entry.settledAmountMinor > collected) {
      throw Object.assign(
        new Error(
          `COD settlement overflow on shipment #${entry.shipmentId}: remaining ${(collected - settled).toString()} < requested ${entry.settledAmountMinor.toString()}`,
        ),
        { statusCode: 409 },
      );
    }
    lockedMeta.set(entry.shipmentId, {
      orderId: Number(row.order_id),
      paymentId: Number(row.payment_id),
    });
  }

  const batchInsert = await tx.execute(sql`
    INSERT INTO settlement_batches (provider, batch_reference, expected_total_minor, received_total_minor, bank_statement_ref, settled_at, created_at, updated_at)
    VALUES (${params.provider}, ${params.batchReference}, ${expectedTotalMinor.toString()}::bigint, ${params.receivedTotalMinor.toString()}::bigint, ${params.bankStatementRef}, ${params.settledAt.toISOString()}, NOW(), NOW())
    RETURNING id
  `);
  const batchId = Number(batchInsert.rows?.[0]?.id);

  for (let idx = 0; idx < sorted.length; idx++) {
    const entry = sorted[idx];
    const meta = lockedMeta.get(entry.shipmentId)!;
    await tx.execute(sql`
      INSERT INTO settlement_batches_shipments (_order, _parent_id, id, shipment_id, settled_amount_minor)
      VALUES (${idx + 1}, ${batchId}, ${randomUUID()}, ${entry.shipmentId}, ${entry.settledAmountMinor.toString()}::bigint)
    `);
    await postLedgerTransaction(tx, {
      paymentId: meta.paymentId,
      orderId: meta.orderId,
      shipmentId: entry.shipmentId,
      settlementBatchId: batchId,
      provider: params.provider === "manual" ? "cod_manual" : "cod_courier",
      transactionType: "cod_settled",
      amountMinor: entry.settledAmountMinor,
      providerReference: params.bankStatementRef,
      idempotencyKey: `cod_settled:batch:${batchId}:ship:${entry.shipmentId}`,
      occurredAt: params.settledAt,
    });
  }
  return { batchId };
}

import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";

import type { Payload, PayloadRequest } from "payload";

import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { convertOrderReservationsToSale } from "@/lib/core/inventory";
import { type MinorAmount, parseMinorUnits } from "@/lib/core/money";
import {
  applyPaymentAggregateDelta,
  enqueueOutboxEvent,
  postLedgerTransaction,
} from "@/lib/payments/ledger";
import { uploadToPrivateBucket } from "@/lib/storage/private-bucket";

export async function submitInstaPayProof(params: {
  payload: Payload;
  orderId: number;
  customerId: number | null;
  transferReference: string;
  senderHandle?: string | null;
  claimedAmountMinor: MinorAmount;
  imageBuffer: Buffer;
}): Promise<{ proofId: number; status: "awaiting_verification" }> {
  const { payload, orderId, customerId } = params;
  const payRes = await payload.db.drizzle.execute(sql`
    SELECT p.id AS payment_id, p.method, o.status AS order_status
      FROM payments p JOIN orders o ON o.id = p.order_id
     WHERE p.order_id = ${orderId}
  `);
  const row = payRes.rows?.[0] as any;
  if (!row) throw Object.assign(new Error("Order payment not found"), { statusCode: 404 });
  if (row.method !== "instapay") {
    throw Object.assign(new Error("Order payment method is not InstaPay"), { statusCode: 400 });
  }
  if (row.order_status !== "pending_confirmation") {
    throw Object.assign(new Error("Order no longer accepts proofs"), { statusCode: 409 });
  }

  const uploaded = await uploadToPrivateBucket({
    scope: "instapay-proofs",
    ownerId: customerId ?? `guest-order-${orderId}`,
    buffer: params.imageBuffer,
  });
  const insertRes = await payload.db.drizzle.execute(sql`
    INSERT INTO instapay_proofs (payment_id, order_id, customer_id, private_storage_key, transfer_reference, sender_handle, claimed_amount_minor, status, created_at, updated_at)
    VALUES (${Number(row.payment_id)}, ${orderId}, ${customerId}, ${uploaded.storageKey}, ${params.transferReference}, ${params.senderHandle ?? null}, ${params.claimedAmountMinor.toString()}::bigint, 'awaiting_verification', NOW(), NOW())
    RETURNING id
  `);
  return { proofId: Number(insertRes.rows?.[0]?.id), status: "awaiting_verification" };
}

export async function verifyInstaPayProof(params: {
  payload: Payload;
  req: PayloadRequest | Request;
  proofId: number;
  adminUserId: number;
  bankStatementRef: string;
  verifiedAmountMinor?: MinorAmount;
}) {
  if (!params.bankStatementRef || params.bankStatementRef.trim().length < 3) {
    throw Object.assign(new Error("bankStatementRef is required."), { statusCode: 400 });
  }
  return withPayloadTransaction(params.payload as any, params.req, async (txReq, tx) => {
    const proofRes = await tx.execute(
      sql`SELECT id, payment_id, order_id, claimed_amount_minor, status FROM instapay_proofs WHERE id = ${params.proofId} FOR UPDATE`,
    );
    const proof = proofRes.rows?.[0] as any;
    if (!proof) throw Object.assign(new Error("InstaPay proof not found"), { statusCode: 404 });
    if (proof.status !== "awaiting_verification") {
      throw Object.assign(new Error(`Cannot verify proof in status "${proof.status}"`), {
        statusCode: 409,
      });
    }

    const orderId = Number(proof.order_id);
    const paymentId = Number(proof.payment_id);
    const amountMinor = params.verifiedAmountMinor ?? parseMinorUnits(proof.claimed_amount_minor);

    await tx.execute(sql`
      UPDATE instapay_proofs
         SET status = 'verified', bank_statement_ref = ${params.bankStatementRef.trim()},
             verified_by_id = ${params.adminUserId}, verified_at = NOW(), updated_at = NOW()
       WHERE id = ${params.proofId}
    `);

    const posted = await postLedgerTransaction(tx, {
      paymentId,
      orderId,
      provider: "instapay",
      transactionType: "instapay_verified",
      amountMinor,
      providerReference: params.bankStatementRef.trim(),
      idempotencyKey: `instapay_verified:proof:${params.proofId}`,
    });

    const totals = await applyPaymentAggregateDelta(tx, {
      paymentId,
      capturedDeltaMinor: posted.inserted ? amountMinor : 0n,
    });
    if (totals.status === "paid") {
      await convertOrderReservationsToSale(tx, orderId, {
        createdById: params.adminUserId,
        reason: "instapay_verified",
      });
      await tx.execute(
        sql`UPDATE orders SET status = 'confirmed', updated_at = NOW() WHERE id = ${orderId} AND status = 'pending_confirmation'`,
      );
      await enqueueOutboxEvent(tx, "order.payment_confirmed", {
        orderId,
        paymentId,
        method: "instapay",
      });
    }

    await logAudit(txReq, {
      action: "instapay.verified",
      entity: "instapay-proofs",
      entityId: String(params.proofId),
      after: {
        orderId,
        bankStatementRef: params.bankStatementRef.trim(),
        amountMinor: amountMinor.toString(),
        paymentStatus: totals.status,
      },
    });
    return { orderId, paymentStatus: totals.status };
  });
}

export async function rejectInstaPayProof(params: {
  payload: Payload;
  req: PayloadRequest | Request;
  proofId: number;
  adminUserId: number;
  rejectionReason: string;
}) {
  await withPayloadTransaction(params.payload as any, params.req, async (txReq, tx) => {
    const res = await tx.execute(sql`
      UPDATE instapay_proofs
         SET status = 'rejected', rejection_reason = ${params.rejectionReason.trim()},
             verified_by_id = ${params.adminUserId}, verified_at = NOW(), updated_at = NOW()
       WHERE id = ${params.proofId} AND status = 'awaiting_verification'
      RETURNING id
    `);
    if (!res.rows?.[0]) {
      throw Object.assign(new Error("Proof not found or not awaiting verification"), {
        statusCode: 409,
      });
    }
    await logAudit(txReq, {
      action: "instapay.rejected",
      entity: "instapay-proofs",
      entityId: String(params.proofId),
      after: { rejectionReason: params.rejectionReason.trim() },
    });
  });
}

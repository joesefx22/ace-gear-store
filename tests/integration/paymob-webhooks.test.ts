import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { reserveOrderInventory } from "@/lib/core/inventory";
import { processPendingInboxEvents } from "@/lib/jobs/process-inbox";
import { computePaymobTransactionHmac } from "@/lib/payments/paymob";
import { handlePaymobWebhookRequest } from "@/lib/payments/webhook-processor";

import {
  createTestBrand,
  createTestOrderWithPayment,
  createTestProduct,
  getTestPayload,
} from "./helpers/db-setup";

const RUN_DB = Boolean(process.env.DATABASE_URL);

function makeSignedCallback(params: {
  txId: number;
  paymobOrderId: number;
  merchantOrderId: string;
  amountCents: number;
  isCaptured: boolean;
  capturedAmount?: number;
  isRefunded?: boolean;
  refundedAmountCents?: number;
  success?: boolean;
  type?: string;
  secret: string;
}) {
  const obj: Record<string, unknown> = {
    amount_cents: params.amountCents,
    created_at: new Date().toISOString(),
    currency: "EGP",
    error_occured: false,
    has_parent_transaction: false,
    id: params.txId,
    integration_id: 1001,
    is_3d_secure: true,
    is_auth: false,
    is_capture: params.isCaptured,
    is_captured: params.isCaptured,
    captured_amount:
      params.capturedAmount ?? (params.isCaptured ? params.amountCents : 0),
    is_refunded: Boolean(params.isRefunded),
    refunded_amount_cents: params.refundedAmountCents ?? 0,
    is_standalone_payment: true,
    is_voided: false,
    order: { id: params.paymobOrderId, merchant_order_id: params.merchantOrderId },
    owner: 1,
    pending: false,
    source_data: { pan: "4111-xxxx-1111", sub_type: "Visa", type: "card" },
    success: params.success ?? true,
    card_token: "tok_should_be_stripped",
  };

  const hmac = computePaymobTransactionHmac(obj, params.secret);
  return JSON.stringify({ type: params.type ?? "TRANSACTION", obj, hmac });
}

describe.skipIf(!RUN_DB)(
  "Paymob Webhooks: Gate 1 TOKEN, Duplicate Payments, Per-Tx Refund Delta & Retry",
  () => {
    it("ignores TOKEN callbacks, processes capture idempotently, and computes per-provider-tx partial refund deltas", async () => {
      const secret = process.env.PAYMOB_HMAC_SECRET || "test-hmac-secret-v2";
      process.env.PAYMOB_HMAC_SECRET = secret;

      const payload = await getTestPayload();
      const brandId = await createTestBrand(payload);
      const productId = await createTestProduct(payload, {
        brandId,
        onHand: 2,
        priceMinor: 100000,
      });
      const { orderId, paymentId } = await createTestOrderWithPayment(payload, {
        productId,
        totalMinor: 100000n,
        paymentMethod: "paymob",
      });

      await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await reserveOrderInventory(
          tx,
          [{ productId, quantity: 1 }],
          orderId,
          new Date(Date.now() + 900_000),
        );
      });

      const ref1 = `ace-ord-${orderId}-att-1`;
      await payload.db.drizzle.execute(sql`
        INSERT INTO payment_attempts (
          uid, payment_id, order_id, attempt_number, internal_reference,
          paymob_order_id, amount_minor, currency, status, expires_at, created_at, updated_at
        )
        VALUES (
          ${randomUUID()}, ${paymentId}, ${orderId}, 1, ${ref1},
          '77001', 100000, 'EGP', 'awaiting_gateway', NOW() + INTERVAL '15 minutes', NOW(), NOW()
        )
      `);

      const tokenRes = await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody: JSON.stringify({ type: "TOKEN", obj: { token: "tok_abc" } }),
      });
      expect(tokenRes.outcome).toBe("ignored_token_callback");

      const txA = Math.floor(Math.random() * 1_000_000) + 100_000;
      const capRaw = makeSignedCallback({
        txId: txA,
        paymobOrderId: 77001,
        merchantOrderId: ref1,
        amountCents: 100000,
        isCaptured: true,
        secret,
      });

      const r1 = await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody: capRaw,
      });
      expect(r1.outcome).toBe("processed");

      const r1Replay = await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody: capRaw,
      });
      expect(r1Replay.outcome).toBe("already_processed");

      const txB = txA + 1;
      const dupCapRaw = makeSignedCallback({
        txId: txB,
        paymobOrderId: 77001,
        merchantOrderId: ref1,
        amountCents: 100000,
        isCaptured: true,
        secret,
      });
      const rDup = await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody: dupCapRaw,
      });
      expect(rDup.outcome).toBe("processed");

      const ordAfterDup = (
        await payload.db.drizzle.execute(
          sql`SELECT status FROM orders WHERE id = ${orderId}`,
        )
      ).rows?.[0] as any;
      expect(ordAfterDup.status).toBe("exception");

      const refARaw = makeSignedCallback({
        txId: txA,
        paymobOrderId: 77001,
        merchantOrderId: ref1,
        amountCents: 100000,
        isCaptured: true,
        isRefunded: true,
        refundedAmountCents: 30000,
        secret,
      });
      const refBRaw = makeSignedCallback({
        txId: txB,
        paymobOrderId: 77001,
        merchantOrderId: ref1,
        amountCents: 100000,
        isCaptured: true,
        isRefunded: true,
        refundedAmountCents: 20000,
        secret,
      });

      await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody: refARaw,
      });
      await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody: refBRaw,
      });

      const payFinal = (
        await payload.db.drizzle.execute(
          sql`SELECT captured_amount_minor, refunded_amount_minor, status FROM payments WHERE id = ${paymentId}`,
        )
      ).rows?.[0] as any;
      expect(BigInt(payFinal.captured_amount_minor)).toBe(200000n);
      expect(BigInt(payFinal.refunded_amount_minor)).toBe(50000n);
      expect(payFinal.status).toBe("partially_refunded");

      const storedEvents = await payload.db.drizzle.execute(sql`
        SELECT redacted_payload::text AS txt FROM integration_events WHERE provider = 'paymob'
      `);
      for (const row of storedEvents.rows ?? []) {
        expect(String((row as any).txt)).not.toContain("tok_should_be_stripped");
        expect(String((row as any).txt)).not.toContain("4111");
      }

      const sweep = await processPendingInboxEvents(20);
      expect(sweep.failed).toBe(0);
    });
  },
);

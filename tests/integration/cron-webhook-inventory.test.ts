import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  convertOrderReservationsToSale,
  reserveOrderInventory,
} from "@/lib/core/inventory";
import { expirePendingOrders } from "@/lib/jobs/expire-pending-orders";
import { computePaymobTransactionHmac } from "@/lib/payments/paymob";
import { handlePaymobWebhookRequest } from "@/lib/payments/webhook-processor";

import {
  createTestBrand,
  createTestOrderWithPayment,
  createTestProduct,
  getTestPayload,
} from "./helpers/db-setup";

const RUN_DB = Boolean(process.env.DATABASE_URL);

describe.skipIf(!RUN_DB)(
  "Triple Integration: Cron Expiry + Customer B Purchase + Late Webhook A (Gate 2)",
  () => {
    it("keeps Customer B's purchase intact, keeps expired Attempt A terminal, sets Payment A = paid, Order A = exception, and creates refund", async () => {
      const secret = process.env.PAYMOB_HMAC_SECRET || "test-triple-hmac-secret";
      process.env.PAYMOB_HMAC_SECRET = secret;

      const payload = await getTestPayload();
      const brandId = await createTestBrand(payload);
      const productId = await createTestProduct(payload, {
        brandId,
        onHand: 1,
        priceMinor: 780000,
      });

      const orderA = await createTestOrderWithPayment(payload, {
        productId,
        totalMinor: 780000n,
        paymentMethod: "paymob",
      });

      await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await reserveOrderInventory(
          tx,
          [{ productId, quantity: 1 }],
          orderA.orderId,
          new Date(Date.now() - 5 * 60 * 1000),
        );
      });

      const refA = `ace-ord-${orderA.orderId}-att-1`;
      await payload.db.drizzle.execute(sql`
        INSERT INTO payment_attempts (
          uid, payment_id, order_id, attempt_number, internal_reference,
          paymob_order_id, amount_minor, currency, status, expires_at, created_at, updated_at
        )
        VALUES (
          ${randomUUID()}, ${orderA.paymentId}, ${orderA.orderId}, 1, ${refA},
          '88001', 780000, 'EGP', 'expired', NOW() - INTERVAL '5 minutes', NOW(), NOW()
        )
      `);

      const cronRes = await expirePendingOrders(50);
      expect(cronRes.expiredOrders).toBeGreaterThanOrEqual(1);

      const orderB = await createTestOrderWithPayment(payload, {
        productId,
        totalMinor: 780000n,
        paymentMethod: "cod",
      });
      await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await reserveOrderInventory(
          tx,
          [{ productId, quantity: 1 }],
          orderB.orderId,
          new Date(Date.now() + 900_000),
        );
        await convertOrderReservationsToSale(tx, orderB.orderId);
        await tx.execute(sql`
          UPDATE orders SET status = 'confirmed' WHERE id = ${orderB.orderId}
        `);
      });

      const stockMid = (
        await payload.db.drizzle.execute(
          sql`SELECT on_hand, reserved, available FROM products WHERE id = ${productId}`,
        )
      ).rows?.[0] as any;
      expect(Number(stockMid.on_hand)).toBe(0);
      expect(Number(stockMid.available)).toBe(0);

      const lateTxId = Math.floor(Math.random() * 1_000_000) + 500_000;
      const obj: Record<string, unknown> = {
        amount_cents: 780000,
        created_at: new Date().toISOString(),
        currency: "EGP",
        error_occured: false,
        has_parent_transaction: false,
        id: lateTxId,
        integration_id: 1001,
        is_3d_secure: true,
        is_auth: false,
        is_capture: true,
        is_captured: true,
        captured_amount: 780000,
        is_refunded: false,
        refunded_amount_cents: 0,
        is_standalone_payment: true,
        is_voided: false,
        order: { id: 88001, merchant_order_id: refA },
        owner: 1,
        pending: false,
        source_data: { pan: "5123", sub_type: "MasterCard", type: "card" },
        success: true,
      };
      const hmac = computePaymobTransactionHmac(obj, secret);
      const rawBody = JSON.stringify({ type: "TRANSACTION", obj, hmac });

      const webhookRes = await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody,
      });
      expect(webhookRes.outcome).toBe("processed");

      const attA = (
        await payload.db.drizzle.execute(
          sql`SELECT status FROM payment_attempts WHERE internal_reference = ${refA}`,
        )
      ).rows?.[0] as any;
      expect(attA.status).toBe("expired");

      const payA = (
        await payload.db.drizzle.execute(
          sql`SELECT status, captured_amount_minor FROM payments WHERE id = ${orderA.paymentId}`,
        )
      ).rows?.[0] as any;
      expect(payA.status).toBe("paid");
      expect(BigInt(payA.captured_amount_minor)).toBe(780000n);

      const ordA = (
        await payload.db.drizzle.execute(
          sql`SELECT status, fulfillment_status FROM orders WHERE id = ${orderA.orderId}`,
        )
      ).rows?.[0] as any;
      expect(ordA.status).toBe("exception");
      expect(ordA.fulfillment_status).toBe("failed");

      const refRow = (
        await payload.db.drizzle.execute(
          sql`SELECT amount_minor, reason, status FROM refunds WHERE order_id = ${orderA.orderId}`,
        )
      ).rows?.[0] as any;
      expect(BigInt(refRow.amount_minor)).toBe(780000n);
      expect(refRow.reason).toBe("late_payment_oversold");
      expect(refRow.status).toBe("requested");

      const ledgerRow = (
        await payload.db.drizzle.execute(
          sql`SELECT is_late_provider_event FROM payment_transactions WHERE order_id = ${orderA.orderId} AND transaction_type = 'gateway_capture'`,
        )
      ).rows?.[0] as any;
      expect(Boolean(ledgerRow.is_late_provider_event)).toBe(true);

      const ordB = (
        await payload.db.drizzle.execute(
          sql`SELECT status FROM orders WHERE id = ${orderB.orderId}`,
        )
      ).rows?.[0] as any;
      expect(ordB.status).toBe("confirmed");
    });
  },
);

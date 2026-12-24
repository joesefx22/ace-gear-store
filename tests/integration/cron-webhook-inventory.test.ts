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

    it("rolls back item #1 reservation via SAVEPOINT when item #2 is oversold during late capture", async () => {
      const secret = process.env.PAYMOB_HMAC_SECRET || "test-triple-hmac-secret";
      process.env.PAYMOB_HMAC_SECRET = secret;

      const payload = await getTestPayload();
      const brandId = await createTestBrand(payload);
      const p1 = await createTestProduct(payload, { brandId, onHand: 2, priceMinor: 100000 });
      const p2 = await createTestProduct(payload, { brandId, onHand: 0, priceMinor: 100000 });

      const orderMulti = await createTestOrderWithPayment(payload, {
        productId: p1,
        totalMinor: 200000n,
        paymentMethod: "paymob",
      });
      await payload.db.drizzle.execute(sql`
        INSERT INTO orders_items (
          _order, _parent_id, id, product_id, variant_id,
          product_snapshot, quantity, unit_price_minor, discount_minor, line_total_minor
        )
        VALUES (
          2, ${orderMulti.orderId}, ${randomUUID()}, ${p2}, NULL,
          ${JSON.stringify({ productId: p2, variantId: null, titleAr: "P2", titleEn: "P2", brandCanonical: "Test", condition: "new" })}::jsonb,
          1, 100000, 0, 100000
        )
      `);
      await payload.db.drizzle.execute(sql`
        UPDATE orders
           SET status = 'cancelled', cancellation_reason = 'reservation_expired'
         WHERE id = ${orderMulti.orderId}
      `);
      const refMulti = `ace-ord-${orderMulti.orderId}-att-1`;
      await payload.db.drizzle.execute(sql`
        INSERT INTO payment_attempts (
          uid, payment_id, order_id, attempt_number, internal_reference,
          paymob_order_id, amount_minor, currency, status, expires_at, created_at, updated_at
        )
        VALUES (
          ${randomUUID()}, ${orderMulti.paymentId}, ${orderMulti.orderId}, 1, ${refMulti},
          '88099', 200000, 'EGP', 'expired', NOW() - INTERVAL '5 minutes', NOW(), NOW()
        )
      `);

      const lateTxId = Math.floor(Math.random() * 1_000_000) + 600_000;
      const obj: Record<string, unknown> = {
        amount_cents: 200000,
        created_at: new Date().toISOString(),
        currency: "EGP",
        error_occured: false,
        has_parent_transaction: false,
        id: lateTxId,
        integration_id: 1001,
        is_3d_secure: true,
        is_auth: false,
        is_capture: false,
        is_refunded: false,
        refunded_amount_cents: 0,
        is_standalone_payment: true,
        is_voided: false,
        order: { id: 88099, merchant_order_id: refMulti },
        owner: 1,
        pending: false,
        source_data: { pan: "5123", sub_type: "Visa", type: "card" },
        success: true,
      };
      const hmac = computePaymobTransactionHmac(obj, secret);
      const res = await handlePaymobWebhookRequest({
        payload,
        req: new Request("http://local/api/webhook/paymob", { method: "POST" }),
        rawBody: JSON.stringify({ type: "TRANSACTION", obj, hmac }),
      });
      expect(res.outcome).toBe("processed");

      // Item #1 MUST have 0 leaked reservation and full on_hand=2, available=2!
      const p1Stock = (
        await payload.db.drizzle.execute(
          sql`SELECT on_hand, reserved, available FROM products WHERE id = ${p1}`,
        )
      ).rows?.[0] as any;
      expect(Number(p1Stock.on_hand)).toBe(2);
      expect(Number(p1Stock.reserved)).toBe(0);
      expect(Number(p1Stock.available)).toBe(2);
    });
  },
);

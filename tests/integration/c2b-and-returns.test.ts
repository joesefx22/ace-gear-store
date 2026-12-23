import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  receiveUnitToQuarantine,
  resolveQuarantinedUnit,
} from "@/lib/core/inventory";
import {
  applyPaymentAggregateDelta,
  postLedgerTransaction,
} from "@/lib/payments/ledger";
import { completeManualRefund, createRefundRecord } from "@/lib/payments/refunds";

import {
  createTestBrand,
  createTestOrderWithPayment,
  createTestProduct,
  getTestPayload,
} from "./helpers/db-setup";

const RUN_DB = Boolean(process.env.DATABASE_URL);

describe.skipIf(!RUN_DB)(
  "C2B quarantine intake, payout idempotency, and multi-partial returns",
  () => {
    it("enforces unique payout_idempotency_key on sell requests and quarantines C2B intake until inspection passes", async () => {
      const payload = await getTestPayload();
      const brandId = await createTestBrand(payload);
      const productId = await createTestProduct(payload, { brandId, onHand: 0 });

      const customer = await payload.create({
        collection: "users",
        overrideAccess: true,
        data: {
          email: `seller-${randomUUID().slice(0, 8)}@test.local`,
          password: "Password123!",
          name: "Seller User",
          roles: ["customer"],
        } as any,
      });

      const payoutKey = `payout-${randomUUID()}`;
      await payload.create({
        collection: "sell-requests",
        overrideAccess: true,
        data: {
          customer: Number(customer.id),
          title: "Used Bullpadel Hack 03",
          brand: brandId,
          sportType: "padel",
          productType: "racket",
          condition: "used",
          conditionGrade: "excellent",
          phone: "01012345678",
          description: "Clean condition, light play.",
          askingPriceMinor: 600000,
          status: "completed",
          ownershipAccepted: true,
          payoutIdempotencyKey: payoutKey,
        } as any,
      });

      await expect(
        payload.create({
          collection: "sell-requests",
          overrideAccess: true,
          data: {
            customer: Number(customer.id),
            title: "Duplicate Payout Test",
            brand: brandId,
            sportType: "padel",
            productType: "racket",
            condition: "used",
            conditionGrade: "good",
            phone: "01012345678",
            description: "Testing duplicate payout key.",
            askingPriceMinor: 500000,
            status: "completed",
            ownershipAccepted: true,
            payoutIdempotencyKey: payoutKey,
          } as any,
        }),
      ).rejects.toThrow();

      await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await receiveUnitToQuarantine(tx, {
          productId,
          quantity: 1,
          movementType: "c2b_intake",
          idempotencyKey: `c2b:intake:${productId}`,
          referenceType: "sell_request",
          referenceId: "1",
        });

        const qRow = (
          await tx.execute(
            sql`SELECT on_hand, quarantined, available FROM products WHERE id = ${productId}`,
          )
        ).rows?.[0] as any;
        expect(Number(qRow.on_hand)).toBe(1);
        expect(Number(qRow.quarantined)).toBe(1);
        expect(Number(qRow.available)).toBe(0);

        await resolveQuarantinedUnit(tx, {
          productId,
          quantity: 1,
          outcome: "restockable",
          idempotencyKey: `c2b:pass:${productId}`,
          referenceType: "sell_request",
          referenceId: "1",
        });

        const passRow = (
          await tx.execute(
            sql`SELECT on_hand, quarantined, available FROM products WHERE id = ${productId}`,
          )
        ).rows?.[0] as any;
        expect(Number(passRow.on_hand)).toBe(1);
        expect(Number(passRow.quarantined)).toBe(0);
        expect(Number(passRow.available)).toBe(1);
      });
    });

    it("supports multiple partial refunds on a single ReturnRequest without over-refunding", async () => {
      const payload = await getTestPayload();
      const brandId = await createTestBrand(payload);
      const productId = await createTestProduct(payload, {
        brandId,
        onHand: 2,
        priceMinor: 100000,
      });

      const admin = await payload.create({
        collection: "users",
        overrideAccess: true,
        data: {
          email: `admin-ref-${randomUUID().slice(0, 8)}@test.local`,
          password: "Password123!",
          name: "Admin",
          roles: ["admin"],
        } as any,
      });

      const { orderId, paymentId } = await createTestOrderWithPayment(payload, {
        productId,
        totalMinor: 100000n,
        paymentMethod: "instapay",
        customerId: Number(admin.id),
      });

      await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await postLedgerTransaction(tx, {
          paymentId,
          orderId,
          provider: "instapay",
          transactionType: "instapay_verified",
          amountMinor: 100000n,
          idempotencyKey: `test:cap:${orderId}`,
        });
        await applyPaymentAggregateDelta(tx, {
          paymentId,
          capturedDeltaMinor: 100000n,
        });
      });

      const retRes = await payload.db.drizzle.execute(sql`
        INSERT INTO return_requests (customer_id, order_id, status, reason, created_at, updated_at)
        VALUES (${Number(admin.id)}, ${orderId}, 'inspected', 'Partial return test', NOW(), NOW())
        RETURNING id
      `);
      const returnRequestId = Number(retRes.rows?.[0]?.id);

      const r1 = await createRefundRecord({
        payload,
        req: {} as any,
        orderId,
        amountMinor: 40000n,
        reason: "return",
        returnRequestId,
        adminUserId: Number(admin.id),
      });
      await completeManualRefund({
        payload,
        req: {} as any,
        refundId: r1.refundId,
        bankTransferReference: `IP-REF-1-${orderId}`,
        provider: "instapay",
      });

      const payMid = (
        await payload.db.drizzle.execute(
          sql`SELECT status, refunded_amount_minor FROM payments WHERE id = ${paymentId}`,
        )
      ).rows?.[0] as any;
      expect(payMid.status).toBe("partially_refunded");
      expect(BigInt(payMid.refunded_amount_minor)).toBe(40000n);

      await expect(
        createRefundRecord({
          payload,
          req: {} as any,
          orderId,
          amountMinor: 70000n,
          reason: "return",
          returnRequestId,
          adminUserId: Number(admin.id),
        }),
      ).rejects.toThrow(/exceeds refundable headroom/);

      const r2 = await createRefundRecord({
        payload,
        req: {} as any,
        orderId,
        amountMinor: 60000n,
        reason: "return",
        returnRequestId,
        adminUserId: Number(admin.id),
      });
      await completeManualRefund({
        payload,
        req: {} as any,
        refundId: r2.refundId,
        bankTransferReference: `IP-REF-2-${orderId}`,
        provider: "instapay",
      });

      const payEnd = (
        await payload.db.drizzle.execute(
          sql`SELECT status, refunded_amount_minor FROM payments WHERE id = ${paymentId}`,
        )
      ).rows?.[0] as any;
      expect(payEnd.status).toBe("refunded");
      expect(BigInt(payEnd.refunded_amount_minor)).toBe(100000n);
    });
  },
);

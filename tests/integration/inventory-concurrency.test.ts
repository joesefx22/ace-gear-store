import { sql } from "@payloadcms/db-postgres/drizzle";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  InsufficientStockError,
  checkReservedReconciliation,
  convertOrderReservationsToSale,
  receiveUnitToQuarantine,
  releaseOrderReservations,
  reserveOrderInventory,
  resolveQuarantinedUnit,
} from "@/lib/core/inventory";

import {
  createTestBrand,
  createTestOrderWithPayment,
  createTestProduct,
  getTestPayload,
} from "./helpers/db-setup";

const RUN_DB = Boolean(process.env.DATABASE_URL);

describe.skipIf(!RUN_DB)("Inventory concurrency, All-or-Nothing, Idempotency & Quarantine", () => {
  it("prevents overselling the last unit under parallel race and keeps release idempotent", async () => {
    const payload = await getTestPayload();
    const brandId = await createTestBrand(payload);
    const productId = await createTestProduct(payload, { brandId, onHand: 1 });

    const orderA = await createTestOrderWithPayment(payload, { productId });
    const orderB = await createTestOrderWithPayment(payload, { productId });

    const future = new Date(Date.now() + 15 * 60 * 1000);

    const [resA, resB] = await Promise.allSettled([
      withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await reserveOrderInventory(tx, [{ productId, quantity: 1 }], orderA.orderId, future);
      }),
      withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await reserveOrderInventory(tx, [{ productId, quantity: 1 }], orderB.orderId, future);
      }),
    ]);

    const succeeded = [resA, resB].filter((r) => r.status === "fulfilled").length;
    const failed = [resA, resB].filter((r) => r.status === "rejected").length;
    expect(succeeded).toBe(1);
    expect(failed).toBe(1);

    const winnerId = resA.status === "fulfilled" ? orderA.orderId : orderB.orderId;
    const loserId = resA.status === "fulfilled" ? orderB.orderId : orderA.orderId;

    await payload.db.drizzle.execute(sql`
      UPDATE inventory_reservations
         SET expires_at = NOW() - INTERVAL '2 minutes'
       WHERE order_id = ${winnerId}
    `);

    await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
      await reserveOrderInventory(tx, [{ productId, quantity: 1 }], loserId, future);
    });

    await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
      const count = await releaseOrderReservations(tx, winnerId, "expired");
      expect(count).toBe(0);

      const stockRes = await tx.execute(sql`
        SELECT on_hand, reserved, quarantined, available FROM products WHERE id = ${productId}
      `);
      const s = stockRes.rows?.[0] as any;
      expect(Number(s.on_hand)).toBe(1);
      expect(Number(s.reserved)).toBe(1);
      expect(Number(s.available)).toBe(0);

      const rec = await checkReservedReconciliation(tx, { productId });
      expect(rec.matches).toBe(true);
    });
  });

  it("rolls back ALL items (All-or-Nothing) when the last cart item lacks stock", async () => {
    const payload = await getTestPayload();
    const brandId = await createTestBrand(payload);
    const p1 = await createTestProduct(payload, { brandId, onHand: 3 });
    const p2 = await createTestProduct(payload, { brandId, onHand: 0 });
    const ord = await createTestOrderWithPayment(payload, { productId: p1 });

    await expect(
      withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        await reserveOrderInventory(
          tx,
          [
            { productId: p1, quantity: 2 },
            { productId: p2, quantity: 1 },
          ],
          ord.orderId,
          new Date(Date.now() + 600_000),
        );
      }),
    ).rejects.toThrow(InsufficientStockError);

    const p1Row = (
      await payload.db.drizzle.execute(
        sql`SELECT reserved, available FROM products WHERE id = ${p1}`,
      )
    ).rows?.[0] as any;
    expect(Number(p1Row.reserved)).toBe(0);
    expect(Number(p1Row.available)).toBe(3);
  });

  it("handles sale -> damaged return into quarantine -> write-off accurately", async () => {
    const payload = await getTestPayload();
    const brandId = await createTestBrand(payload);
    const productId = await createTestProduct(payload, { brandId, onHand: 1 });
    const ord = await createTestOrderWithPayment(payload, { productId });

    await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
      await reserveOrderInventory(
        tx,
        [{ productId, quantity: 1 }],
        ord.orderId,
        new Date(Date.now() + 600_000),
      );
      await convertOrderReservationsToSale(tx, ord.orderId);

      await receiveUnitToQuarantine(tx, {
        productId,
        quantity: 1,
        movementType: "return_intake",
        idempotencyKey: `test:ret:${ord.orderId}`,
        referenceType: "return_request",
        referenceId: String(ord.orderId),
      });

      const mid = (
        await tx.execute(
          sql`SELECT on_hand, quarantined, available FROM products WHERE id = ${productId}`,
        )
      ).rows?.[0] as any;
      expect(Number(mid.on_hand)).toBe(1);
      expect(Number(mid.quarantined)).toBe(1);
      expect(Number(mid.available)).toBe(0);

      await resolveQuarantinedUnit(tx, {
        productId,
        quantity: 1,
        outcome: "damaged",
        idempotencyKey: `test:wo:${ord.orderId}`,
        referenceType: "return_request",
        referenceId: String(ord.orderId),
      });

      const after = (
        await tx.execute(
          sql`SELECT on_hand, quarantined, available FROM products WHERE id = ${productId}`,
        )
      ).rows?.[0] as any;
      expect(Number(after.on_hand)).toBe(0);
      expect(Number(after.quarantined)).toBe(0);
      expect(Number(after.available)).toBe(0);
    });
  });
});

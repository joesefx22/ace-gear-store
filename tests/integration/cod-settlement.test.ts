import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  recordCodCollection,
  recordCodSettlementBatch,
} from "@/lib/payments/ledger";

import {
  createTestBrand,
  createTestOrderWithPayment,
  createTestProduct,
  getTestPayload,
} from "./helpers/db-setup";

const RUN_DB = Boolean(process.env.DATABASE_URL);

describe.skipIf(!RUN_DB)("Gate 5: COD partial settlement & concurrency cap", () => {
  it("blocks two concurrent settlements whose sum exceeds cod_collected_minor and preserves payment totals", async () => {
    const payload = await getTestPayload();
    const brandId = await createTestBrand(payload);
    const productId = await createTestProduct(payload, { brandId, onHand: 2 });
    const { orderId, paymentId } = await createTestOrderWithPayment(payload, {
      productId,
      totalMinor: 150000n,
      paymentMethod: "cod",
    });

    const shipInsert = await payload.db.drizzle.execute(sql`
      INSERT INTO shipments (
        order_id, provider, tracking_number, status,
        cod_expected_minor, cod_settled_minor, created_at, updated_at
      )
      VALUES (${orderId}, 'jt', ${`JT-${randomUUID().slice(0, 6)}`}, 'out_for_delivery', 150000, 0, NOW(), NOW())
      RETURNING id
    `);
    const shipmentId = Number(shipInsert.rows?.[0]?.id);

    await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
      await recordCodCollection(tx, {
        shipmentId,
        collectedAmountMinor: 150000n,
        provider: "cod_courier",
        providerReference: "JT-COL-1",
      });
    });

    const [b1, b2] = await Promise.allSettled([
      withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        return recordCodSettlementBatch(tx, {
          provider: "jt",
          batchReference: `BATCH-A-${randomUUID().slice(0, 6)}`,
          bankStatementRef: "BANK-A",
          receivedTotalMinor: 100000n,
          settledAt: new Date(),
          shipments: [{ shipmentId, settledAmountMinor: 100000n }],
        });
      }),
      withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        return recordCodSettlementBatch(tx, {
          provider: "jt",
          batchReference: `BATCH-B-${randomUUID().slice(0, 6)}`,
          bankStatementRef: "BANK-B",
          receivedTotalMinor: 100000n,
          settledAt: new Date(),
          shipments: [{ shipmentId, settledAmountMinor: 100000n }],
        });
      }),
    ]);

    const okCount = [b1, b2].filter((r) => r.status === "fulfilled").length;
    const failCount = [b1, b2].filter((r) => r.status === "rejected").length;
    expect(okCount).toBe(1);
    expect(failCount).toBe(1);

    await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
      await recordCodSettlementBatch(tx, {
        provider: "jt",
        batchReference: `BATCH-C-${randomUUID().slice(0, 6)}`,
        bankStatementRef: "BANK-C",
        receivedTotalMinor: 50000n,
        settledAt: new Date(),
        shipments: [{ shipmentId, settledAmountMinor: 50000n }],
      });
    });

    const shipFinal = (
      await payload.db.drizzle.execute(
        sql`SELECT cod_collected_minor, cod_settled_minor FROM shipments WHERE id = ${shipmentId}`,
      )
    ).rows?.[0] as any;
    expect(BigInt(shipFinal.cod_collected_minor)).toBe(150000n);
    expect(BigInt(shipFinal.cod_settled_minor)).toBe(150000n);

    const payFinal = (
      await payload.db.drizzle.execute(
        sql`SELECT captured_amount_minor, status FROM payments WHERE id = ${paymentId}`,
      )
    ).rows?.[0] as any;
    expect(BigInt(payFinal.captured_amount_minor)).toBe(150000n);
    expect(payFinal.status).toBe("paid");
  });
});

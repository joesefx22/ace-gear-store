import { describe, expect, it, vi } from "vitest";

import { withPayloadTransaction } from "@/lib/core/db/transaction";

describe("withPayloadTransaction", () => {
  it("passes the Drizzle session.db handle (not the session wrapper) and commits", async () => {
    const sessionDb = { execute: vi.fn().mockResolvedValue({ rows: [] }) };
    const fallbackDb = { execute: vi.fn() };
    const commitTransaction = vi.fn().mockResolvedValue(undefined);
    const rollbackTransaction = vi.fn().mockResolvedValue(undefined);

    const payload = {
      db: {
        drizzle: fallbackDb,
        beginTransaction: vi.fn().mockResolvedValue("tx-123"),
        commitTransaction,
        rollbackTransaction,
        sessions: {
          "tx-123": { db: sessionDb, client: {} },
        },
      },
    } as any;

    const result = await withPayloadTransaction(payload, undefined, async (txReq, tx) => {
      expect(tx).toBe(sessionDb);
      expect(txReq.transactionID).toBe("tx-123");
      await tx.execute({} as any);
      return "ok";
    });

    expect(result).toBe("ok");
    expect(sessionDb.execute).toHaveBeenCalledTimes(1);
    expect(fallbackDb.execute).not.toHaveBeenCalled();
    expect(commitTransaction).toHaveBeenCalledWith("tx-123");
    expect(rollbackTransaction).not.toHaveBeenCalled();
  });

  it("rolls back on error and rethrows", async () => {
    const sessionDb = { execute: vi.fn() };
    const commitTransaction = vi.fn().mockResolvedValue(undefined);
    const rollbackTransaction = vi.fn().mockResolvedValue(undefined);

    const payload = {
      db: {
        drizzle: { execute: vi.fn() },
        beginTransaction: vi.fn().mockResolvedValue(42),
        commitTransaction,
        rollbackTransaction,
        sessions: {
          42: { db: sessionDb },
        },
      },
    } as any;

    await expect(
      withPayloadTransaction(payload, undefined, async (_txReq, tx) => {
        expect(tx).toBe(sessionDb);
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    expect(commitTransaction).not.toHaveBeenCalled();
    expect(rollbackTransaction).toHaveBeenCalledWith(42);
  });
});

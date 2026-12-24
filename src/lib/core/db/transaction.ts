import type { Payload, PayloadRequest } from "payload";

import type { DbTx } from "@/lib/core/inventory";

type PayloadWithDb = Payload & {
  db: {
    drizzle: DbTx;
    beginTransaction?: () => Promise<string | number | null>;
    commitTransaction?: (id: string | number) => Promise<void>;
    rollbackTransaction?: (id: string | number) => Promise<void>;
    sessions?: Record<string | number, { db?: DbTx }>;
  };
};

/**
 * Runs a callback inside ONE PostgreSQL transaction managed by Payload's session system.
 * Passes BOTH `txReq` (carrying `transactionID` & `payload`) AND the exact transactional
 * Drizzle handle `tx` so ORM operations and raw SQL share the exact same transaction.
 */
export async function withPayloadTransaction<T>(
  payload: PayloadWithDb,
  reqInput: Partial<PayloadRequest> | Request | undefined,
  fn: (txReq: PayloadRequest, tx: DbTx) => Promise<T>,
): Promise<T> {
  const existingTxId = (reqInput as Partial<PayloadRequest> | undefined)?.transactionID;
  if (existingTxId !== undefined && existingTxId !== null) {
    const resolvedExistingTxId = await existingTxId; const existingTx = (payload.db as any).sessions?.[resolvedExistingTxId]?.db ?? payload.db.drizzle;
    const reqObj = {
      ...(reqInput && typeof reqInput === "object" && !(reqInput instanceof Request)
        ? reqInput
        : {}),
      payload,
      transactionID: existingTxId,
    } as PayloadRequest;
    return fn(reqObj, existingTx);
  }

  const txId = await payload.db.beginTransaction?.();
  const txReq: PayloadRequest = {
    ...(reqInput && typeof reqInput === "object" && !(reqInput instanceof Request)
      ? reqInput
      : {}),
    ...(reqInput instanceof Request ? { headers: reqInput.headers } : {}),
    payload,
    ...(txId !== undefined && txId !== null ? { transactionID: txId } : {}),
  } as PayloadRequest;

  const txHandle: DbTx =
    txId !== undefined && txId !== null
      ? (payload.db.sessions?.[String(await txId)] ?? (payload.db as any).sessions?.[await (txId as any)]?.db ?? payload.db.drizzle)
      : payload.db.drizzle;

  try {
    const result = await fn(txReq, txHandle);
    if (txId !== undefined && txId !== null) {
      await payload.db.commitTransaction?.(txId);
    }
    return result;
  } catch (err) {
    if (txId !== undefined && txId !== null) {
      await payload.db.rollbackTransaction?.(txId).catch(() => undefined);
    }
    throw err;
  }
}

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

function resolveSessionTx(
  payload: PayloadWithDb,
  txId: string | number | null | undefined,
): DbTx {
  if (txId === undefined || txId === null) {
    return payload.db.drizzle;
  }
  const sessions = payload.db.sessions;
  const session = sessions?.[txId] ?? sessions?.[String(txId)];
  return session?.db ?? payload.db.drizzle;
}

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
    const resolvedExistingTxId = await existingTxId;
    const existingTx = resolveSessionTx(payload, resolvedExistingTxId);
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
  const resolvedTxId = txId !== undefined && txId !== null ? await txId : null;
  const txReq: PayloadRequest = {
    ...(reqInput && typeof reqInput === "object" && !(reqInput instanceof Request)
      ? reqInput
      : {}),
    ...(reqInput instanceof Request ? { headers: reqInput.headers } : {}),
    payload,
    ...(resolvedTxId !== null ? { transactionID: resolvedTxId } : {}),
  } as PayloadRequest;

  const txHandle: DbTx = resolveSessionTx(payload, resolvedTxId);

  try {
    const result = await fn(txReq, txHandle);
    if (resolvedTxId !== null) {
      await payload.db.commitTransaction?.(resolvedTxId);
    }
    return result;
  } catch (err) {
    if (resolvedTxId !== null) {
      await payload.db.rollbackTransaction?.(resolvedTxId).catch(() => undefined);
    }
    throw err;
  }
}

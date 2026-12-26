import { sql } from "@payloadcms/db-postgres/drizzle";

import { parseMinorUnits } from "@/lib/core/money";

/**
 * Allocates a unique 1..99 piaster discount (e.g. 500.00 -> 499.87 EGP)
 * inside the active checkout DB transaction for pending InstaPay orders.
 */
export async function allocateInstaPayDiscountMinor(
  tx: any,
  baseTotalMinor: bigint,
): Promise<bigint> {
  if (baseTotalMinor <= 100n) return 0n;
  const res = await tx.execute(sql`
    SELECT allocate_instapay_discount_minor(${baseTotalMinor.toString()}::bigint) AS discount_minor
  `);
  return parseMinorUnits((res.rows?.[0] as any)?.discount_minor ?? 0);
}

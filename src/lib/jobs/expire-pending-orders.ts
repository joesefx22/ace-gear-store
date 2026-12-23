import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { releaseOrderReservations } from "@/lib/core/inventory";
import { logger } from "@/lib/core/logger";

export async function expirePendingOrders(batchLimit = 100) {
  const payload = await getPayload({ config: configPromise });
  const candidateRes = await payload.db.drizzle.execute(sql`
    SELECT r.order_id
      FROM inventory_reservations r
      JOIN orders o ON o.id = r.order_id
      LEFT JOIN payments p ON p.order_id = o.id
     WHERE r.status = 'active' AND r.expires_at <= NOW()
       AND o.status = 'pending_confirmation' AND COALESCE(p.captured_amount_minor, 0) = 0
     GROUP BY r.order_id
     ORDER BY MIN(r.expires_at) ASC
     LIMIT ${batchLimit}
  `);

  let expiredOrders = 0;
  let failedOrders = 0;

  for (const row of candidateRes.rows ?? []) {
    const orderId = Number((row as any).order_id);
    try {
      const didExpire = await withPayloadTransaction(payload as any, undefined, async (_txReq, tx) => {
        const ambiguous = await tx.execute(
          sql`SELECT id FROM payment_attempts WHERE order_id = ${orderId} AND status = 'ambiguous_timeout' LIMIT 1`,
        );
        if (ambiguous.rows?.[0]) return false;
        const upd = await tx.execute(sql`
          UPDATE orders SET status = 'cancelled', cancellation_reason = 'reservation_expired', updated_at = NOW()
           WHERE id = ${orderId} AND status = 'pending_confirmation' RETURNING id
        `);
        if (!upd.rows?.[0]) return false;
        await releaseOrderReservations(tx, orderId, "expired");
        await tx.execute(
          sql`UPDATE payments SET status = 'failed', updated_at = NOW() WHERE order_id = ${orderId} AND captured_amount_minor = 0 AND status IN ('pending', 'unpaid')`,
        );
        return true;
      });
      if (didExpire) expiredOrders += 1;
    } catch (err) {
      failedOrders += 1;
      logger.error({ err, orderId }, "Failed to expire pending order");
    }
  }
  return { expiredOrders, failedOrders };
}

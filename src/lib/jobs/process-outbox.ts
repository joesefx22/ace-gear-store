import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { logger } from "@/lib/core/logger";
import { OrderNotifier } from "@/lib/core/order-notifier";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

const MAX_OUTBOX_RETRIES = 6;

export async function processPendingOutboxEvents(batchLimit = 50) {
  const payload = await getPayload({ config: configPromise });
  const env = getServerEnv();
  const rowsRes = await payload.db.drizzle.execute(sql`
    SELECT id, topic, payload, retry_count FROM outbox_events
     WHERE status IN ('pending', 'failed') AND retry_count < ${MAX_OUTBOX_RETRIES} AND next_attempt_at <= NOW()
     ORDER BY created_at ASC LIMIT ${batchLimit}
  `);

  let dispatched = 0;
  let failed = 0;
  for (const raw of rowsRes.rows ?? []) {
    const event = raw as {
      id: number;
      topic: string;
      payload: Record<string, any>;
      retry_count: number;
    };
    const claim = await payload.db.drizzle.execute(sql`
      UPDATE outbox_events SET status = 'processing', updated_at = NOW()
       WHERE id = ${event.id} AND status IN ('pending', 'failed') RETURNING id
    `);
    if (!claim.rows?.[0]) continue;

    try {
      if (
        (event.topic === "order.payment_confirmed" ||
          event.topic === "order.late_capture_recovered") &&
        event.payload?.orderId &&
        env.SEND_EMAIL_WHATSAPP
      ) {
        const order = await payload.findByID({
          collection: "orders",
          id: String(event.payload.orderId),
          depth: 0,
          overrideAccess: true,
        });
        await new OrderNotifier(payload).send(order as any);
      } else if (
        (event.topic === "admin.payment_exception" ||
          event.topic === "admin.duplicate_payment_refund_required") &&
        publicEnv.CONTACT_EMAIL &&
        env.SEND_EMAIL_WHATSAPP
      ) {
        await payload.sendEmail({
          to: publicEnv.CONTACT_EMAIL,
          subject: `[URGENT] ${event.topic} — Order #${event.payload?.orderId ?? "?"}`,
          html: `<pre>${JSON.stringify(event.payload, null, 2)}</pre>`,
        });
      }
      await payload.db.drizzle.execute(
        sql`UPDATE outbox_events SET status = 'dispatched', dispatched_at = NOW(), last_error = NULL, updated_at = NOW() WHERE id = ${event.id}`,
      );
      dispatched += 1;
    } catch (err) {
      failed += 1;
      const msg = err instanceof Error ? err.message : "Outbox dispatch failed";
      const backoffMins = Math.min(60, 2 ** (event.retry_count + 1));
      logger.error({ err, outboxId: event.id, topic: event.topic }, "Outbox dispatch failed");
      await payload.db.drizzle.execute(sql`
        UPDATE outbox_events
           SET status = 'failed', retry_count = retry_count + 1,
               next_attempt_at = NOW() + (${backoffMins} * INTERVAL '1 minute'),
               last_error = ${msg.slice(0, 1000)}, updated_at = NOW()
         WHERE id = ${event.id}
      `);
    }
  }
  return { dispatched, failed };
}

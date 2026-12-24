import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { logger } from "@/lib/core/logger";
import { OrderNotifier } from "@/lib/core/order-notifier";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

const MAX_OUTBOX_RETRIES = 6;
const OUTBOX_LEASE_SECONDS = 90;

const ORDER_NOTIFY_TOPICS = new Set([
  "order.created",
  "order.quick_created",
  "order.payment_confirmed",
  "order.late_capture_recovered",
]);

const ADMIN_ALERT_TOPICS = new Set([
  "admin.payment_exception",
  "admin.duplicate_payment_refund_required",
]);

export async function processPendingOutboxEvents(batchLimit = 50) {
  const payload = await getPayload({ config: configPromise });
  const env = getServerEnv();

  const rowsRes = await payload.db.drizzle.execute(sql`
    SELECT id, topic, payload, retry_count
      FROM outbox_events
     WHERE retry_count < ${MAX_OUTBOX_RETRIES}
       AND (
         (status IN ('pending', 'failed') AND next_attempt_at <= NOW())
         OR (status = 'processing' AND (locked_until IS NULL OR locked_until < NOW()))
       )
     ORDER BY created_at ASC
     LIMIT ${batchLimit}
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
      UPDATE outbox_events
         SET status = 'processing',
             locked_until = NOW() + (${OUTBOX_LEASE_SECONDS} * INTERVAL '1 second'),
             updated_at = NOW()
       WHERE id = ${event.id}
         AND (
           status IN ('pending', 'failed')
           OR (status = 'processing' AND (locked_until IS NULL OR locked_until < NOW()))
         )
      RETURNING id
    `);
    if (!claim.rows?.[0]) continue;

    try {
      if (ORDER_NOTIFY_TOPICS.has(event.topic) && event.payload?.orderId && env.SEND_EMAIL_WHATSAPP) {
        const order = await payload.findByID({
          collection: "orders",
          id: String(event.payload.orderId),
          depth: 0,
          overrideAccess: true,
        });
        await new OrderNotifier(payload).send(order as any);
      } else if (ADMIN_ALERT_TOPICS.has(event.topic) && publicEnv.CONTACT_EMAIL && env.SEND_EMAIL_WHATSAPP) {
        await payload.sendEmail({
          to: publicEnv.CONTACT_EMAIL,
          subject: `[URGENT] ${event.topic} — Order #${event.payload?.orderId ?? "?"}`,
          html: `<pre>${JSON.stringify(event.payload, null, 2)}</pre>`,
        });
      }

      await payload.db.drizzle.execute(sql`
        UPDATE outbox_events
           SET status = 'dispatched',
               dispatched_at = NOW(),
               locked_until = NULL,
               last_error = NULL,
               updated_at = NOW()
         WHERE id = ${event.id}
      `);
      dispatched += 1;
    } catch (err) {
      failed += 1;
      const msg = err instanceof Error ? err.message : "Outbox dispatch failed";
      const backoffMins = Math.min(60, 2 ** (event.retry_count + 1));
      logger.error({ err, outboxId: event.id, topic: event.topic }, "Outbox dispatch failed");
      await payload.db.drizzle.execute(sql`
        UPDATE outbox_events
           SET status = 'failed',
               retry_count = retry_count + 1,
               next_attempt_at = NOW() + (${backoffMins} * INTERVAL '1 minute'),
               locked_until = NULL,
               last_error = ${msg.slice(0, 1000)},
               updated_at = NOW()
         WHERE id = ${event.id}
      `);
    }
  }
  return { dispatched, failed };
}

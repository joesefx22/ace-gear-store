import "server-only";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { logger } from "@/lib/core/logger";
import { processInboxEventById } from "@/lib/payments/webhook-processor";

const MAX_INBOX_ATTEMPTS = 10;

export async function processPendingInboxEvents(batchLimit = 50) {
  const payload = await getPayload({ config: configPromise });
  const candidates = await payload.db.drizzle.execute(sql`
    SELECT id FROM integration_events
     WHERE provider = 'paymob' AND attempt_count < ${MAX_INBOX_ATTEMPTS}
       AND (status IN ('received', 'failed') OR (status = 'processing' AND (locked_until IS NULL OR locked_until < NOW())))
     ORDER BY created_at ASC LIMIT ${batchLimit}
  `);

  let processed = 0;
  let failed = 0;
  for (const row of candidates.rows ?? []) {
    const res = await processInboxEventById(payload, Number((row as any).id));
    if (res.outcome === "processed" || res.outcome === "already_processed") processed += 1;
    else if (res.outcome === "failed") failed += 1;
  }

  const purgeRes = await payload.db.drizzle.execute(
    sql`DELETE FROM integration_events WHERE status = 'processed' AND retention_expires_at <= NOW()`,
  );
  const purgedExpired = Number(purgeRes.rowCount ?? 0);
  if (processed > 0 || failed > 0 || purgedExpired > 0) {
    logger.info({ processed, failed, purgedExpired }, "Webhook inbox sweep complete");
  }
  return { processed, failed, purgedExpired };
}

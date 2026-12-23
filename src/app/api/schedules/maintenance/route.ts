import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { logger } from "@/lib/core/logger";
import { getServerEnv } from "@/lib/env/server";
import { expirePendingOrders } from "@/lib/jobs/expire-pending-orders";
import { processPendingInboxEvents } from "@/lib/jobs/process-inbox";
import { processPendingOutboxEvents } from "@/lib/jobs/process-outbox";
import { reconcilePaymobAttempts } from "@/lib/jobs/reconcile-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorizedCron(req: Request): boolean {
  const expected = getServerEnv().CRON_SECRET;
  if (!expected || expected.length < 16) {
    logger.error("CRON_SECRET is not configured or shorter than 16 chars (fail-closed)");
    return false;
  }

  const header = req.headers.get("authorization") ?? "";
  const expectedHeader = `Bearer ${expected}`;
  const a = Buffer.from(header, "utf8");
  const b = Buffer.from(expectedHeader, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function runMaintenance(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const [inbox, reconcile, expire, outbox] = await Promise.allSettled([
    processPendingInboxEvents(50),
    reconcilePaymobAttempts(50),
    expirePendingOrders(100),
    processPendingOutboxEvents(50),
  ]);

  const anyFailed = [inbox, reconcile, expire, outbox].some(
    (r) => r.status === "rejected",
  );

  if (anyFailed) {
    logger.error(
      {
        inbox: inbox.status === "rejected" ? String(inbox.reason) : "ok",
        reconcile: reconcile.status === "rejected" ? String(reconcile.reason) : "ok",
        expire: expire.status === "rejected" ? String(expire.reason) : "ok",
        outbox: outbox.status === "rejected" ? String(outbox.reason) : "ok",
      },
      "Maintenance schedule completed with errors",
    );
  }

  return NextResponse.json(
    {
      ok: !anyFailed,
      durationMs: Date.now() - startedAt,
      results: {
        inbox: inbox.status === "fulfilled" ? inbox.value : { error: "failed" },
        reconcile: reconcile.status === "fulfilled" ? reconcile.value : { error: "failed" },
        expire: expire.status === "fulfilled" ? expire.value : { error: "failed" },
        outbox: outbox.status === "fulfilled" ? outbox.value : { error: "failed" },
      },
    },
    { status: anyFailed ? 500 : 200 },
  );
}

export async function POST(req: Request) {
  return runMaintenance(req);
}

export async function GET(req: Request) {
  return runMaintenance(req);
}

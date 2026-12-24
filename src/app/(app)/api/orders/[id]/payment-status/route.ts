import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { getCurrentUser } from "@/lib/auth/get-current-user";
import { verifySecretToken } from "@/lib/auth/guest-tokens";
import { serializeMinor } from "@/lib/core/money";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(
    `guest-order-lookup:${ip}`,
    RATE_LIMITS.guestOrderLookup,
  );
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ message: "Invalid order ID" }, { status: 400 });
  }

  const url = new URL(req.url);
  const guestToken = req.headers.get("x-guest-token")?.trim() || url.searchParams.get("guestToken");
  const user = await getCurrentUser(req);
  const payload = await getPayload({ config: configPromise });

  const res = await payload.db.drizzle.execute(sql`
    SELECT
      o.id,
      o.customer_id,
      o.guest_access_token_hash,
      o.guest_access_expires_at,
      o.guest_access_revoked_at,
      o.status AS order_status,
      o.fulfillment_status,
      o.payment_method,
      o.total_minor,
      p.status AS payment_status,
      p.captured_amount_minor,
      p.refunded_amount_minor,
      (
        SELECT pa.status FROM payment_attempts pa
         WHERE pa.order_id = o.id
         ORDER BY pa.attempt_number DESC
         LIMIT 1
      ) AS latest_attempt_status
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.id = ${orderId}
  `);

  const row = res.rows?.[0] as any;
  if (!row) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const isAdmin = Boolean(user?.roles?.includes("admin"));
  const isOwner = Boolean(
    user && row.customer_id && Number(user.id) === Number(row.customer_id),
  );
  const guestValid =
    Boolean(guestToken) &&
    !row.guest_access_revoked_at &&
    row.guest_access_expires_at &&
    new Date(row.guest_access_expires_at) > new Date() &&
    verifySecretToken(guestToken, row.guest_access_token_hash);

  if (!isAdmin && !isOwner && !guestValid) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    orderId: Number(row.id),
    orderStatus: row.order_status,
    fulfillmentStatus: row.fulfillment_status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status ?? "pending",
    latestAttemptStatus: row.latest_attempt_status ?? null,
    totalMinor: serializeMinor(BigInt(row.total_minor ?? 0)),
    capturedAmountMinor: serializeMinor(BigInt(row.captured_amount_minor ?? 0)),
    refundedAmountMinor: serializeMinor(BigInt(row.refunded_amount_minor ?? 0)),
  });
}

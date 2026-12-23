import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { getCurrentUser } from "@/lib/auth/get-current-user";
import { verifySecretToken } from "@/lib/auth/guest-tokens";
import { logger } from "@/lib/core/logger";
import { parseMinorUnits, toMinorFromMajorString } from "@/lib/core/money";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { formatZodError, instaPayProofSubmitSchema } from "@/lib/core/validation";
import { submitInstaPayProof } from "@/lib/payments/instapay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(
    `instapay-proof:${ip}`,
    RATE_LIMITS.instapayProof,
  );
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { message: "Expected multipart/form-data" },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { message: "Receipt image file is required" },
      { status: 400 },
    );
  }

  const parsed = instaPayProofSubmitSchema.safeParse({
    orderId: formData.get("orderId"),
    transferReference: formData.get("transferReference"),
    senderHandle: formData.get("senderHandle") || undefined,
    claimedAmountMinor: formData.get("claimedAmountMinor") || formData.get("claimedAmountEGP"),
    guestToken: formData.get("guestToken") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const user = await getCurrentUser(req);
  const payload = await getPayload({ config: configPromise });

  const ordRes = await payload.db.drizzle.execute(sql`
    SELECT customer_id, guest_access_token_hash, guest_access_expires_at, guest_access_revoked_at
      FROM orders
     WHERE id = ${parsed.data.orderId}
  `);
  const order = ordRes.rows?.[0] as any;
  if (!order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 });
  }

  const isAdmin = Boolean(user?.roles?.includes("admin"));
  const isOwner = Boolean(
    user && order.customer_id && Number(user.id) === Number(order.customer_id),
  );
  const guestValid =
    Boolean(parsed.data.guestToken) &&
    !order.guest_access_revoked_at &&
    order.guest_access_expires_at &&
    new Date(order.guest_access_expires_at) > new Date() &&
    verifySecretToken(parsed.data.guestToken, order.guest_access_token_hash);

  if (!isAdmin && !isOwner && !guestValid) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  try {
    const claimedAmountMinor = formData.get("claimedAmountMinor")
      ? parseMinorUnits(parsed.data.claimedAmountMinor)
      : toMinorFromMajorString(String(formData.get("claimedAmountEGP") ?? "0"));

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await submitInstaPayProof({
      payload,
      orderId: parsed.data.orderId,
      customerId: user ? Number(user.id) : null,
      transferReference: parsed.data.transferReference,
      senderHandle: parsed.data.senderHandle,
      claimedAmountMinor,
      imageBuffer: buffer,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    logger.error({ err, orderId: parsed.data.orderId }, "InstaPay proof upload failed");
    return NextResponse.json(
      { message: err?.message ?? "Upload failed" },
      { status: err?.statusCode ?? 400 },
    );
  }
}

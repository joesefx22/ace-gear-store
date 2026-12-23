import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { requireUser } from "@/lib/auth/get-current-user";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { formatZodError, reviewCreateSchema } from "@/lib/core/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`review:${ip}`, RATE_LIMITS.review);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = reviewCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const { productId, title, body: reviewBody, rating } = parsed.data;
  const payload = await getPayload({ config: configPromise });

  const purchaseCheck = await payload.db.drizzle.execute(sql`
    SELECT o.id
      FROM orders o
      JOIN orders_items oi ON oi._parent_id = o.id
     WHERE o.customer_id = ${Number(user.id)}
       AND o.status = 'confirmed'
       AND o.fulfillment_status = 'delivered'
       AND oi.product_id = ${productId}
     LIMIT 1
  `);

  if (!purchaseCheck.rows?.[0]) {
    return NextResponse.json(
      { message: "Only verified buyers who received this product may leave a review." },
      { status: 403 },
    );
  }

  const existing = await payload.find({
    collection: "reviews",
    limit: 1,
    depth: 0,
    overrideAccess: true,
    where: {
      and: [
        { product: { equals: productId } },
        { authorEmail: { equals: user.email } },
      ],
    },
  });

  if (existing.totalDocs > 0) {
    return NextResponse.json(
      { message: "You have already reviewed this product." },
      { status: 409 },
    );
  }

  const created = await payload.create({
    collection: "reviews",
    overrideAccess: true,
    data: {
      product: productId,
      authorUser: Number(user.id),
      authorName: user.name || user.email,
      authorEmail: user.email,
      title,
      body: reviewBody,
      rating,
    } as any,
  });

  return NextResponse.json({ doc: created }, { status: 201 });
}

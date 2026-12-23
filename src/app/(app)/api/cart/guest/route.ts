import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { getCurrentUser } from "@/lib/auth/get-current-user";
import {
  GUEST_CART_COOKIE,
  generateSecretToken,
  getGuestCartCookieOptions,
  hashSecretToken,
  readCookieFromHeader,
} from "@/lib/auth/guest-tokens";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Ensures a guest visitor has a server-verified cart backed by an HttpOnly
 * `ace_cart_token` cookie matched against `carts.guestSecretHash`.
 */
export async function POST(req: Request) {
  const rate = await checkRateLimit(`guest-cart:${getClientIp(req)}`, RATE_LIMITS.guestCart);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  const payload = await getPayload({ config: configPromise });
  const user = await getCurrentUser(req);

  if (user) {
    const existing = await payload.find({
      collection: "carts",
      where: { customer: { equals: Number(user.id) } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    if (existing.docs[0]) {
      return NextResponse.json({ cartId: Number(existing.docs[0].id), isGuest: false });
    }
    const created = await payload.create({
      collection: "carts",
      data: { customer: Number(user.id), currency: "EGP", items: [] } as any,
      overrideAccess: true,
    });
    return NextResponse.json({ cartId: Number(created.id), isGuest: false }, { status: 201 });
  }

  const existingCookie = readCookieFromHeader(req.headers.get("cookie"), GUEST_CART_COOKIE);
  if (existingCookie && existingCookie.length >= 32) {
    const hit = await payload.find({
      collection: "carts",
      where: { guestSecretHash: { equals: hashSecretToken(existingCookie) } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    if (hit.docs[0]) {
      return NextResponse.json({ cartId: Number(hit.docs[0].id), isGuest: true });
    }
  }

  const { rawToken, hash } = generateSecretToken();
  const created = await payload.create({
    collection: "carts",
    data: { guestSecretHash: hash, currency: "EGP", items: [] } as any,
    overrideAccess: true,
  });

  const isProd = getServerEnv().NODE_ENV === "production";
  const res = NextResponse.json({ cartId: Number(created.id), isGuest: true }, { status: 201 });
  res.cookies.set(GUEST_CART_COOKIE, rawToken, getGuestCartCookieOptions(isProd));
  return res;
}

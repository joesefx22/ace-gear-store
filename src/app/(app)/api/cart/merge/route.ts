import { NextResponse } from "next/server";
import { getPayload } from "payload";
import { z } from "zod";

import configPromise from "@payload-config";

import { requireUser } from "@/lib/auth/get-current-user";
import { GUEST_CART_COOKIE, readCookieFromHeader } from "@/lib/auth/guest-tokens";
import { mergeGuestCartIntoUserCart } from "@/lib/core/cart-merge";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mergeSchema = z.object({
  guestCartId: z.coerce.number().int().positive(),
});

export async function POST(req: Request) {
  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const guestCartToken = readCookieFromHeader(
    req.headers.get("cookie"),
    GUEST_CART_COOKIE,
  );
  if (!guestCartToken) {
    return NextResponse.json({ cartId: null, items: [], adjustments: [] });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = mergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid guestCartId" }, { status: 400 });
  }

  const payload = await getPayload({ config: configPromise });
  const result = await mergeGuestCartIntoUserCart({
    payload,
    userId: Number(user.id),
    guestCartId: parsed.data.guestCartId,
    guestCartToken,
  });

  const res = NextResponse.json(result);
  if (result.cartId !== null) {
    res.cookies.set(GUEST_CART_COOKIE, "", {
      httpOnly: true,
      secure: getServerEnv().NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return res;
}

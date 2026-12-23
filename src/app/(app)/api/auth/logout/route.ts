import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { AUTH_HINT_COOKIE } from "@/lib/auth/guest-tokens";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const payload = await getPayload({ config: configPromise });
  const cookieName = `${payload.config.cookiePrefix || "payload"}-token`;
  const isProd = getServerEnv().NODE_ENV === "production";

  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookieName, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(AUTH_HINT_COOKIE, "", {
    httpOnly: false,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/lib/core/constants";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const env = getServerEnv();
  if (!env.GOOGLE_CLIENT_ID) {
    return NextResponse.json(
      { error: "Google login not configured" },
      { status: 500 },
    );
  }

  const url = new URL(req.url);
  const rawLocale = url.searchParams.get("locale");
  const locale =
    rawLocale && (SUPPORTED_LOCALES as readonly string[]).includes(rawLocale)
      ? rawLocale
      : DEFAULT_LOCALE;

  const state = randomBytes(32).toString("hex");
  const redirectUri = `${publicEnv.BASE_URL.replace(/\/+$/, "")}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
    state,
  });

  const isProd = env.NODE_ENV === "production";
  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  );

  res.cookies.set("google_oauth_state", state, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 60 * 10,
  });
  res.cookies.set("google_oauth_locale", locale, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 60 * 10,
  });

  return res;
}

import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getFieldsToSign, getPayload, jwtSign } from "payload";

import configPromise from "@payload-config";

import {
  AUTH_HINT_COOKIE,
  getAuthHintCookieOptions,
} from "@/lib/auth/guest-tokens";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/lib/core/constants";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function redirectWithClear(path: string) {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  const res = NextResponse.redirect(`${base}${path}`);
  res.cookies.delete({ name: "google_oauth_state", path: "/api/auth/google" });
  res.cookies.delete({ name: "google_oauth_locale", path: "/api/auth/google" });
  return res;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const cookieStore = await cookies();
  const storedState = cookieStore.get("google_oauth_state")?.value;
  const rawLocale = cookieStore.get("google_oauth_locale")?.value;
  const locale =
    rawLocale && (SUPPORTED_LOCALES as readonly string[]).includes(rawLocale)
      ? rawLocale
      : DEFAULT_LOCALE;

  if (error || !code) {
    return redirectWithClear(`/${locale}/login?error=google_denied`);
  }
  if (!state || !storedState || !safeEqual(state, storedState)) {
    return redirectWithClear(`/${locale}/login?error=invalid_state`);
  }

  const env = getServerEnv();
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return redirectWithClear(`/${locale}/login?error=not_configured`);
  }

  const redirectUri = `${publicEnv.BASE_URL.replace(/\/+$/, "")}/api/auth/google/callback`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return redirectWithClear(`/${locale}/login?error=token_exchange_failed`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return redirectWithClear(`/${locale}/login?error=token_exchange_failed`);
  }

  const userInfoRes = await fetch(
    "https://www.googleapis.com/oauth2/v2/userinfo",
    { headers: { Authorization: `Bearer ${tokenData.access_token}` } },
  );

  if (!userInfoRes.ok) {
    return redirectWithClear(`/${locale}/login?error=userinfo_failed`);
  }

  const googleUser = (await userInfoRes.json()) as {
    email?: string;
    name?: string;
    verified_email?: boolean;
  };

  if (!googleUser.email || googleUser.verified_email !== true) {
    return redirectWithClear(`/${locale}/login?error=email_not_verified`);
  }

  const payload = await getPayload({ config: configPromise });
  const normalizedEmail = googleUser.email.trim().toLowerCase();

  const existing = await payload.find({
    collection: "users",
    where: { email: { equals: normalizedEmail } },
    limit: 1,
    overrideAccess: true,
  });

  let user: any = existing.docs[0];
  if (!user) {
    user = await payload.create({
      collection: "users",
      overrideAccess: true,
      data: {
        email: normalizedEmail,
        password: `${randomBytes(32).toString("hex")}Aa1!`,
        name: googleUser.name ?? undefined,
        roles: ["customer"],
      } as any,
    });
  }

  const collectionConfig = payload.collections["users"].config;
  const authConfig = collectionConfig.auth;
  const tokenExpiration = authConfig.tokenExpiration || 60 * 60 * 24 * 30;

  let sid: string | undefined;
  if (authConfig.useSessions) {
    const now = new Date();
    sid = randomUUID();
    const activeSessions = Array.isArray(user.sessions)
      ? user.sessions.filter((s: any) => s?.expiresAt && new Date(s.expiresAt) > now)
      : [];
    activeSessions.push({
      id: sid,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + tokenExpiration * 1000).toISOString(),
    });
    await payload.update({
      collection: "users",
      id: user.id,
      data: { sessions: activeSessions } as any,
      overrideAccess: true,
    });
  }

  const fieldsToSign = getFieldsToSign({
    collectionConfig,
    email: user.email,
    user: { ...user, collection: "users" },
  });
  if (sid) (fieldsToSign as any).sid = sid;

  const { token } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration,
  });

  const isAdmin = Array.isArray(user.roles) && user.roles.includes("admin");
  const isProd = env.NODE_ENV === "production";
  const cookieName = `${payload.config.cookiePrefix || "payload"}-token`;

  const res = redirectWithClear(isAdmin ? "/admin" : `/${locale}/account/orders`);
  res.cookies.set(cookieName, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: tokenExpiration,
  });
  res.cookies.set(AUTH_HINT_COOKIE, "1", getAuthHintCookieOptions(isProd));

  return res;
}

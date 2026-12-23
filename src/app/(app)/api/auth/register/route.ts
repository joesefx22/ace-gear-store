import { NextResponse } from "next/server";
import { getPayload } from "payload";
import { z } from "zod";

import configPromise from "@payload-config";

import {
  AUTH_HINT_COOKIE,
  getAuthHintCookieOptions,
} from "@/lib/auth/guest-tokens";
import { logger } from "@/lib/core/logger";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { getServerEnv } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
  name: z.string().trim().min(2).max(100),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`register:${ip}`, RATE_LIMITS.register);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const { email, password, name } = parsed.data;
  const payload = await getPayload({ config: configPromise });
  const isProd = getServerEnv().NODE_ENV === "production";

  try {
    const user = await payload.create({
      collection: "users",
      overrideAccess: true,
      data: {
        email,
        password,
        name,
        roles: ["customer"],
      } as any,
    });

    const loginResult = await payload.login({
      collection: "users",
      data: { email, password },
      req: req as any,
    });

    const cookieName = `${payload.config.cookiePrefix || "payload"}-token`;
    const res = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          roles: user.roles,
        },
      },
      { status: 201 },
    );

    if (loginResult.token) {
      res.cookies.set(cookieName, loginResult.token, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      res.cookies.set(AUTH_HINT_COOKIE, "1", getAuthHintCookieOptions(isProd));
    }

    return res;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (
      msg.includes("already") ||
      msg.includes("unique") ||
      msg.includes("duplicate")
    ) {
      return NextResponse.json(
        { message: "Email is already registered" },
        { status: 409 },
      );
    }

    logger.error({ err }, "Registration failed");
    return NextResponse.json(
      { message: "Registration failed" },
      { status: 500 },
    );
  }
}

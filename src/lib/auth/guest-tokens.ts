import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const AUTH_HINT_COOKIE = "ace_auth";
export const GUEST_CART_COOKIE = "ace_cart_token";
export const GUEST_ORDER_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;
export const GUEST_CART_TTL_SECONDS = 60 * 60 * 24 * 30;

export function generateSecretToken(): { rawToken: string; hash: string } {
  const rawToken = randomBytes(32).toString("hex");
  return { rawToken, hash: hashSecretToken(rawToken) };
}

export function hashSecretToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function verifySecretToken(
  rawToken: string | null | undefined,
  storedHash: string | null | undefined,
): boolean {
  if (!rawToken || !storedHash) return false;
  const computed = hashSecretToken(rawToken);
  const a = Buffer.from(computed, "utf8");
  const b = Buffer.from(storedHash, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function readCookieFromHeader(
  cookieHeader: string | null | undefined,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function getAuthHintCookieOptions(isProd: boolean) {
  return {
    httpOnly: false,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}

export function getGuestCartCookieOptions(isProd: boolean) {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: GUEST_CART_TTL_SECONDS,
  };
}

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { logger } from "@/lib/core/logger";

export type RateLimitConfig = { limit: number; windowMs: number };
export type RateLimitResult = { allowed: boolean; remaining: number; reset: number };

export const RATE_LIMITS = {
  register: { limit: 5, windowMs: 60 * 60 * 1000 },
  login: { limit: 10, windowMs: 15 * 60 * 1000 },
  checkout: { limit: 15, windowMs: 60_000 },
  guestCart: { limit: 30, windowMs: 60_000 },
  quickOrder: { limit: 5, windowMs: 60_000 },
  paymobInitiate: { limit: 10, windowMs: 60_000 },
  instapayProof: { limit: 10, windowMs: 60 * 60 * 1000 },
  sellRequest: { limit: 5, windowMs: 60 * 60 * 1000 },
  sellUpload: { limit: 25, windowMs: 60 * 60 * 1000 },
  returnRequest: { limit: 5, windowMs: 60 * 60 * 1000 },
  review: { limit: 5, windowMs: 60 * 60 * 1000 },
  search: { limit: 60, windowMs: 60_000 },
  webhook: { limit: 180, windowMs: 60_000 },
  guestOrderLookup: { limit: 20, windowMs: 60_000 },
} as const satisfies Record<string, RateLimitConfig>;

const hasUpstash = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
);
const redis = hasUpstash ? Redis.fromEnv() : null;
const upstashLimiters = new Map<string, Ratelimit>();
const MAX_LOCAL_KEYS = 5_000;
const localStore = new Map<string, { count: number; resetAt: number }>();

function getUpstashLimiter(config: RateLimitConfig): Ratelimit | null {
  if (!redis) return null;
  const windowSec = Math.max(1, Math.ceil(config.windowMs / 1000));
  const cacheKey = `${config.limit}:${windowSec}`;
  let limiter = upstashLimiters.get(cacheKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.limit, `${windowSec} s`),
      analytics: false,
      prefix: "ace_rl",
    });
    upstashLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

function checkLocalRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  if (localStore.size >= MAX_LOCAL_KEYS) {
    for (const [k, v] of localStore) {
      if (v.resetAt <= now) localStore.delete(k);
    }
    if (localStore.size >= MAX_LOCAL_KEYS) {
      const oldest = localStore.keys().next().value;
      if (oldest) localStore.delete(oldest);
    }
  }
  const existing = localStore.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + config.windowMs;
    localStore.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, config.limit - 1), reset: resetAt };
  }
  if (existing.count >= config.limit) {
    return { allowed: false, remaining: 0, reset: existing.resetAt };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, config.limit - existing.count),
    reset: existing.resetAt,
  };
}

export function resetLocalRateLimitStore(): void {
  localStore.clear();
}

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const limiter = getUpstashLimiter(config);
  if (limiter) {
    try {
      const res = await limiter.limit(key);
      return { allowed: res.success, remaining: res.remaining, reset: res.reset };
    } catch (err) {
      logger.error({ err, key }, "Upstash rate limit error; falling back to local");
    }
  } else if (process.env.NODE_ENV === "production") {
    logger.warn("Upstash Redis not configured in production; using local fallback");
  }
  return checkLocalRateLimit(key, config);
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

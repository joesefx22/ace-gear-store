import { beforeEach, describe, expect, it } from "vitest";

import {
  checkRateLimit,
  resetLocalRateLimitStore,
} from "@/lib/core/rate-limit";

describe("rate-limit enforcement (async)", () => {
  beforeEach(() => {
    resetLocalRateLimitStore();
  });

  it("allows up to limit requests and blocks subsequent requests until window resets", async () => {
    const cfg = { limit: 3, windowMs: 60_000 };
    const r1 = await checkRateLimit("test:ip:1", cfg);
    const r2 = await checkRateLimit("test:ip:1", cfg);
    const r3 = await checkRateLimit("test:ip:1", cfg);
    const r4 = await checkRateLimit("test:ip:1", cfg);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
  });
});

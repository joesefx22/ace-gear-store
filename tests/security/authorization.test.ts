import { describe, expect, it } from "vitest";

import { apiFetch, loginAs } from "./helpers/setup";

const SERVER_RUNNING = process.env.RUN_LIVE_SECURITY_TESTS === "1";

describe.skipIf(!SERVER_RUNNING)("Collection & endpoint authorization locks", () => {
  const lockedCollections = [
    "orders",
    "payments",
    "payment-attempts",
    "provider-transactions",
    "payment-transactions",
    "refunds",
    "refund-attempts",
    "instapay-proofs",
    "inventory-reservations",
    "inventory-movements",
    "sell-requests",
    "private-sell-request-media",
    "return-requests",
    "integration-events",
    "outbox-events",
    "audit-logs",
    "reviews",
    "users",
  ];

  it("blocks unauthenticated direct POST to every locked Payload REST collection", async () => {
    for (const slug of lockedCollections) {
      const res = await apiFetch(`/api/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect([401, 403]).toContain(res.status);
    }
  });

  it("rejects ace_auth visual hint cookie without valid HttpOnly session token", async () => {
    const res = await apiFetch("/api/admin/stats", {
      method: "GET",
      cookie: "ace_auth=1",
    });
    expect(res.status).toBe(401);
  });

  it("blocks non-admin customer from admin stats, revalidate-bootstrap, and settlements", async () => {
    const { cookie } = await loginAs(
      "player@acegearstore.com",
      "Player@ChangeMe123!",
    );

    const [statsRes, revalRes, settleRes] = await Promise.all([
      apiFetch("/api/admin/stats", { method: "GET", cookie }),
      apiFetch("/api/globals/site-settings/revalidate-bootstrap", {
        method: "POST",
        cookie,
      }),
      apiFetch("/api/admin/settlements", { method: "GET", cookie }),
    ]);

    expect(statsRes.status).toBe(403);
    expect(revalRes.status).toBe(403);
    expect(settleRes.status).toBe(403);
  });
});

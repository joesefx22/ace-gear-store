import { describe, expect, it } from "vitest";

import { apiFetch, loginAs } from "./helpers/setup";

const SERVER_RUNNING = process.env.RUN_LIVE_SECURITY_TESTS === "1";

describe.skipIf(!SERVER_RUNNING)("IDOR & private media isolation", () => {
  it("prevents unauthenticated or forged guestToken access to order payment status", async () => {
    const noAuth = await apiFetch("/api/orders/1/payment-status");
    expect([403, 404]).toContain(noAuth.status);

    const badToken = await apiFetch(
      "/api/orders/1/payment-status?guestToken=00000000000000000000000000000000",
    );
    expect([403, 404]).toContain(badToken.status);
  });

  it("blocks non-owner customer from reading financial ledger tables", async () => {
    const { cookie } = await loginAs(
      "player@acegearstore.com",
      "Player@ChangeMe123!",
    );

    const ledgerRes = await apiFetch("/api/payment-transactions", { cookie });
    expect(ledgerRes.status).toBe(403);

    const attemptsRes = await apiFetch("/api/payment-attempts", { cookie });
    expect(attemptsRes.status).toBe(403);
  });
});

import { expect, test } from "@playwright/test";

test.describe("Auth, guest access & OAuth error surfacing", () => {
  test("surfaces OAuth error toast when redirected back with ?error=invalid_state", async ({
    page,
  }) => {
    await page.goto("/ar/login?error=invalid_state");
    await expect(page.getByText(/انتهت صلاحية جلسة التحقق/)).toBeVisible();
  });

  test("rejects forged guest order tracking token with 404", async ({
    page,
  }) => {
    const res = await page.request.get(
      "/ar/orders/guest/0000000000000000000000000000000000000000",
    );
    expect(res.status()).toBe(404);
  });
});

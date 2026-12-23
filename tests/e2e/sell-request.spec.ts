import { expect, test } from "@playwright/test";

test.describe("C2B Sell Equipment page", () => {
  test("prompts unauthenticated users to sign in on /ar/sell and renders cleanly on mobile & desktop", async ({
    page,
  }) => {
    await page.goto("/ar/sell");
    await expect(page.locator("h1")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "تسجيل الدخول" }).first(),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
  });
});

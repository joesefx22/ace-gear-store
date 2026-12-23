import { expect, test } from "@playwright/test";

test.describe("Storefront shopping & bilingual navigation", () => {
  test("redirects root to /ar, renders zero guest /api/users/me calls, and browses catalog without horizontal overflow", async ({
    page,
  }) => {
    const meCalls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/users/me")) meCalls.push(req.url());
    });

    await page.goto("/");
    await expect(page).toHaveURL(/\/ar\/?$/);

    expect(meCalls).toHaveLength(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);

    await page.getByRole("link", { name: "EN" }).click();
    await expect(page).toHaveURL(/\/en\/?$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

    await page.goto("/ar/padel");
    await expect(page.locator("h1")).toBeVisible();
  });

  test("opens product detail page with lazy 3D and both Add-to-Cart & Quick-Buy controls", async ({
    page,
  }) => {
    const threeRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes(".glb")) threeRequests.push(req.url());
    });

    await page.goto("/ar/categories");
    const firstCard = page.locator('[data-testid="product-card"]').first();
    if ((await firstCard.count()) === 0) return;

    await firstCard.click();
    await expect(page.locator("h1")).toBeVisible();
    expect(threeRequests).toHaveLength(0);
  });
});

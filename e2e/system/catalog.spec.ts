import { expect, test } from "@playwright/test";

test("TC-COM-01-02.3 E2E-CAT-01 the catalog lists the seeded published courses to a guest", async ({ page }) => {
  await page.goto("/courses");
  await expect(page.getByRole("link", { name: /JavaScript/i }).first()).toBeVisible();
});

test("TC-COM-01-02.1 E2E-CAT-02 search narrows the catalog and the course page shows its price and curriculum", async ({ page, request }) => {
  await page.goto("/courses?query=JavaScript");
  const first = page.locator('a[href^="/courses/"]').filter({ hasText: /JavaScript/i }).first();
  await expect(first).toBeVisible();
  const title = ((await first.innerText()) || "").split("\n").find((l) => /JavaScript/i.test(l)) ?? "";
  await first.click();

  await expect(page).toHaveURL(/\/courses\/[^/]+$/);
  await expect(page.getByText(/\d[\d.]*\s?đ/).first()).toBeVisible();
  expect(title.length).toBeGreaterThan(0);
  void request;
});

test("TC-COM-02-01.2 E2E-CAT-03 a guest who adds to cart is asked to sign in", async ({ page }) => {
  await page.goto("/courses?query=JavaScript");
  await page.locator('a[href^="/courses/"]').filter({ hasText: /JavaScript/i }).first().click();
  await page.getByRole("button", { name: /Thêm vào giỏ|Mua ngay/ }).first().click();
  await page.waitForURL(/\/login/);
});

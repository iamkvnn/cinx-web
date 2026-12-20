import { expect, test } from "@playwright/test";
import { INSTRUCTOR, LEARNER, PASSWORD, signIn } from "./support";

test("TC-AUTH-01-01.7 E2E-AUTH-01 a seeded learner signs in through the form and reaches the app", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(LEARNER);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  await page.waitForURL((u) => !/^\/(login|register)/.test(u.pathname), { timeout: 30_000 });
  await expect(page.getByRole("button", { name: /^Menu tài khoản/ })).toBeVisible();
});

test("TC-AUTH-01-01.8 E2E-AUTH-02 a wrong password keeps the user on the sign-in page", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(LEARNER);
  await page.locator('input[type="password"]').fill(PASSWORD + "-wrong");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("TC-AUTH-01-01.11 E2E-AUTH-03 a guest opening a protected page is sent to sign in", async ({ page }) => {
  await page.goto("/my-learning");
  await page.waitForURL(/\/login/);
});

test("TC-AUTH-01-01.9 E2E-AUTH-04 a reload keeps the session", async ({ page }) => {
  await signIn(page, LEARNER, "/my-learning");
  await expect(page).toHaveURL(/\/my-learning/);
  await page.reload();
  await expect(page).toHaveURL(/\/my-learning/);
  await expect(page.getByRole("button", { name: /^Menu tài khoản/ })).toBeVisible();
});

test("TC-AUTH-01-01.12 E2E-AUTH-05 a learner is refused the instructor studio, an instructor is let in", async ({ page }) => {
  await signIn(page, LEARNER, "/instructor/dashboard");
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 10_000 }).not.toBe("/instructor/dashboard");

  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await signIn(page, INSTRUCTOR, "/instructor/dashboard");
  await expect(page).toHaveURL(/\/instructor\/dashboard/);
});

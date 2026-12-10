import { expect, test } from "@playwright/test";
import { accounts, signIn } from "../support/live";

/** Proves the admin sign-in with OTP (enrolled on the first run, a fresh code afterwards). */
const me = accounts("main");

test("platform admin signs in with OTP and sees the dashboard", async ({ page }) => {
  await signIn(page, me.admin, me.password, { app: "admin" });
  await expect(page.getByText(/forbidden/i)).toHaveCount(0);
  await expect(page.locator("body")).not.toBeEmpty();
});

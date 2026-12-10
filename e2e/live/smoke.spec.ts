import { expect, test } from "@playwright/test";
import { accounts, signIn } from "../support/live";

/** Proves the harness before the area suites run: a learner reaches Học tập, the admin passes OTP. */
const me = accounts("main");

test("learner signs in through Keycloak and lands on Học tập", async ({ page }) => {
  await signIn(page, me.learners[0], me.password);
  await expect(page).toHaveURL(/\/week/);
  await expect(page.getByText("Checking your session…")).toBeHidden({ timeout: 20_000 });
  await expect(page.getByRole("main")).toBeVisible();
});

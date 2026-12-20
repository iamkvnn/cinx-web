import { expect, test, type Page } from "@playwright/test";
import { flow, ok, problem, type Api } from "./support";

// Case IDs: claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md. The primary case of an AC is TC-<US>-<n>, an edge of it TC-<US>-<n>.<k>.

const FREE = {
  code: "LEARNER_FREE", productLine: "LEARNING", version: 1, defaultLocale: "vi", name: "Học viên Free", purchasable: true, features: [],
  offers: [{ offerId: "o-free", market: "VN", status: "PUBLISHED", amount: null, currency: null, billingInterval: null, intervalCount: null }],
};
const PLUS = {
  code: "LEARNER_PLUS", productLine: "LEARNING", version: 1, defaultLocale: "vi", name: "Học viên Plus", purchasable: true,
  features: [{ key: "assistant.credits", valueType: "QUOTA", enabled: true, quotaLimit: 500, quotaUnlimited: false, quotaUnit: "credit" }],
  offers: [
    { offerId: "o-plus-m", market: "VN", status: "PUBLISHED", amount: 199_000, currency: "VND", billingInterval: "MONTH", intervalCount: 1 },
    { offerId: "o-plus-y", market: "VN", status: "PUBLISHED", amount: 1_990_000, currency: "VND", billingInterval: "YEAR", intervalCount: 1 },
  ],
};
const subscription = (planCode: string, over = {}) => ({
  subscriptionId: "s1", planCode, billingStatus: "ACTIVE", accessStatus: "ACTIVE", currentPeriodEnd: "2027-01-20T00:00:00Z",
  cancelAtPeriodEnd: false, entitlementVersion: 1, ...over,
});
const USAGE = { used: 120, limit: 500, unlimited: false, unit: "credit", resetsAt: "2027-01-01T00:00:00Z" };
/** The usage endpoint answers the bare object, without the envelope. */
const usageReply = { status: 200, body: USAGE };

const freeCard = (page: Page) => page.getByRole("article", { name: "Học viên Free" });

/** A learner who finished onboarding, on the plans page with the given answers. */
async function learnerOn(api: Api, plans: unknown[], sub: ReturnType<typeof subscription> | "none") {
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/plans", ok(plans));
  api.on("GET", "/subscriptions/me", sub === "none" ? problem(404, "SUBSCRIPTION_NOT_FOUND") : ok(sub));
  api.on("GET", "/subscriptions/me/creator", problem(404, "SUBSCRIPTION_NOT_FOUND"));
  api.on("GET", "/assistant/usage", usageReply);
}

test("TC-PLAN-04-03 a paid learner who picks the free plan asks first, then sends a cancellation and never a change", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  await learnerOn(api, [FREE, PLUS], subscription("LEARNER_PLUS"));
  api.on("POST", "/subscriptions/me/cancel", ok(subscription("LEARNER_PLUS", { cancelAtPeriodEnd: true })));
  await page.goto("/plans");
  await freeCard(page).getByRole("button").click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Huỷ gói Học viên Plus?");
  expect(api.to("POST", "/subscriptions/me/cancel")).toHaveLength(0);
  await dialog.getByRole("button", { name: "Huỷ gói", exact: true }).click();

  await expect(page.getByText("Đã đặt huỷ.")).toBeVisible();
  expect(api.to("POST", "/subscriptions/me/cancel")).toHaveLength(1);
  expect(api.to("POST", "/subscriptions/me/change")).toHaveLength(0);
  api.done();
});

test("TC-PLAN-04-03.1 keeping the plan in the dialog sends nothing", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  await learnerOn(api, [FREE, PLUS], subscription("LEARNER_PLUS"));
  await page.goto("/plans");
  await freeCard(page).getByRole("button").click();
  await page.getByRole("dialog").getByRole("button", { name: "Giữ gói", exact: true }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(api.to("POST", "/subscriptions/me/cancel")).toHaveLength(0);
  expect(api.calls.filter((c) => c.method === "POST")).toHaveLength(0);
  api.done();
});

test("TC-PLAN-03-01.1 a confirmed payment says the plan changed once and leaves the waiting state", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  await learnerOn(api, [FREE, PLUS], subscription("LEARNER_PLUS"));
  await page.addInitScript(() => sessionStorage.setItem("cinx.plans.checkout", JSON.stringify({ before: "LEARNER_FREE", target: "LEARNER_PLUS", at: Date.now() })));
  await page.goto("/plans?checkout=return");

  await expect(page.getByText("Đã nâng cấp lên Học viên Plus.")).toBeVisible();
  await expect(page).not.toHaveURL(/checkout=return/);
  await expect(page.getByText("Đang xác nhận thanh toán của bạn.")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("cinx.plans.checkout"))).toBeNull();
  api.done();
});

test("TC-PLAN-05-01 when the usage call fails the credit meter is hidden and the call is not retried", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  await learnerOn(api, [FREE, PLUS], subscription("LEARNER_PLUS"));
  api.on("GET", "/assistant/usage", problem(500, "INTERNAL_ERROR"));
  await page.goto("/plans");

  await expect(freeCard(page).getByRole("button")).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await page.waitForTimeout(1_500);
  expect(api.to("GET", "/assistant/usage")).toHaveLength(1);
  api.done();
});

test("TC-PLAN-05-01.1 with usage answered the meter shows the credits left", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  await learnerOn(api, [FREE, PLUS], subscription("LEARNER_PLUS"));
  await page.goto("/plans");

  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "380");
  api.done();
});

test("TC-PLAN-03-02.1 with billing closed the paid plan is marked not on sale and the page says billing is paused", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  await learnerOn(api, [FREE, { ...PLUS, purchasable: false }], "none");
  await page.goto("/plans");

  await expect(page.getByText("Thanh toán gói đang tạm đóng.")).toBeVisible();
  await expect(page.getByRole("article", { name: "Học viên Plus" }).getByRole("button", { name: "Chưa mở bán" })).toBeDisabled();
  expect(api.to("POST", "/subscriptions/checkout-sessions")).toHaveLength(0);
  api.done();
});

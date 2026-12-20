import { expect, test, type Page } from "@playwright/test";
import { created, flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const PROFILE = { id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", status: "ACTIVE" };
const POLICIES = [
  { id: "pol-terms", slug: "dieu-khoan", title: "Điều khoản", policyType: "TERMS", status: "PUBLISHED" },
  { id: "pol-privacy", slug: "bao-mat", title: "Chính sách bảo mật", policyType: "PRIVACY", status: "PUBLISHED" },
];
const CATEGORIES = [{ id: "cat-1", name: "Lập trình", courseCount: 3 }];

/** Name step, the four goal questions skipped, then the topics step. */
async function toTopics(page: Page) {
  await page.getByRole("textbox", { name: /Họ và tên/ }).fill("Trần Minh Anh");
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Bỏ qua câu này" }).click();
  await expect(page.getByRole("button", { name: "Hoàn tất", exact: true })).toBeVisible();
}

test("TC-AUTH-02-01 a signed-in account with no profile is sent to onboarding with the way back", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(404, "PROFILE_NOT_FOUND"));
  await page.goto("/my-learning");

  await expect(page).toHaveURL(/\/onboarding\?returnUrl=%2Fmy-learning/);
  expect(api.to("GET", "/profiles/me")).toHaveLength(1);
  api.done();
});

test("TC-AUTH-02-01.1 an account that already has a profile stays on the page it asked for", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", ok(PROFILE));
  const answered = page.waitForResponse((r) => r.url().includes("/api/v1/profiles/me"));
  await page.goto("/my-learning");
  // the URL is already here while the guard waits on the profile: settle before reading it
  await answered;
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/my-learning$/);
  expect(api.to("POST", "/profiles/me/onboarding")).toHaveLength(0);
  api.done();
});

test("TC-AUTH-02-01.2 a 500 on the profile lookup still opens the page: the failure counts as onboarded", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(500, "INTERNAL_ERROR"));
  await page.goto("/my-learning");

  // a failed lookup counts as onboarded at once, so the page opens without waiting
  await expect.poll(() => api.to("GET", "/profiles/me").length).toBeGreaterThanOrEqual(1);
  await expect(page.getByText("Checking your session…")).toHaveCount(0, { timeout: 10_000 });
  await expect(page).toHaveURL(/\/my-learning$/);
  expect(api.to("GET", "/profiles/me").length).toBeLessThanOrEqual(2);
  api.done();
});

test("TC-AUTH-02-02.1 the name is required, and an unticked agreement sends nothing on finish", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(404, "PROFILE_NOT_FOUND"));
  api.on("GET", "/policies", ok(POLICIES));
  api.on("GET", "/courses/categories", ok(CATEGORIES));
  api.on("POST", "/profiles/me/onboarding", created(PROFILE));
  await page.goto("/onboarding?returnUrl=%2Fmy-learning");

  await page.getByRole("textbox", { name: /Họ và tên/ }).fill("");
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  await expect(page.getByText("Hãy nhập họ và tên của bạn.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hoàn tất", exact: true })).toHaveCount(0);

  await page.getByRole("textbox", { name: /Họ và tên/ }).fill("Trần Minh Anh");
  await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Bỏ qua câu này" }).click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  const finish = page.getByRole("button", { name: "Hoàn tất", exact: true });
  await expect(finish).toHaveAttribute("aria-disabled", "true");
  await finish.click({ force: true });

  await expect(page.getByText("Đánh dấu đồng ý điều khoản ở trên để hoàn tất hoặc bỏ qua.")).toBeVisible();
  expect(api.to("POST", "/profiles/me/onboarding")).toHaveLength(0);
  api.done();
});

test("TC-AUTH-02-02.2 finishing sends one POST with an Idempotency-Key, the accepted policy ids and the chosen topic", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(404, "PROFILE_NOT_FOUND"));
  api.on("GET", "/policies", ok(POLICIES));
  api.on("GET", "/courses/categories", ok(CATEGORIES));
  api.on("POST", "/profiles/me/onboarding", created(PROFILE));
  await page.goto("/onboarding?returnUrl=%2Fmy-learning");
  await toTopics(page);

  await page.getByRole("button", { name: /Lập trình/ }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();

  await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
  const posts = api.to("POST", "/profiles/me/onboarding");
  expect(posts).toHaveLength(1);
  expect(posts[0].body).toMatchObject({
    name: "Trần Minh Anh",
    acceptedPolicyIds: ["pol-terms", "pol-privacy"],
    preferredCategoryIds: ["cat-1"],
  });
  expect(posts[0].headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/);
  api.done();
});

test("TC-AUTH-02-02.3 a double click on finish sends one request", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(404, "PROFILE_NOT_FOUND"));
  api.on("GET", "/policies", ok(POLICIES));
  api.on("GET", "/courses/categories", ok(CATEGORIES));
  api.on("POST", "/profiles/me/onboarding", { ...created(PROFILE), delay: 800 });
  await page.goto("/onboarding?returnUrl=%2Fmy-learning");
  await toTopics(page);
  await page.getByRole("checkbox").check();

  await page.getByRole("button", { name: "Hoàn tất", exact: true }).dblclick();
  await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
  expect(api.to("POST", "/profiles/me/onboarding")).toHaveLength(1);
  api.done();
});

test("TC-AUTH-02-02.4 a 500 on save keeps the answers, and the same finish then succeeds with the same key", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(404, "PROFILE_NOT_FOUND"));
  api.on("GET", "/policies", ok(POLICIES));
  api.on("GET", "/courses/categories", ok(CATEGORIES));
  api.on("POST", "/profiles/me/onboarding", (_c, n) => (n === 1 ? problem(500, "INTERNAL_ERROR") : created(PROFILE)));
  await page.goto("/onboarding?returnUrl=%2Fmy-learning");
  await toTopics(page);
  await page.getByRole("checkbox").check();

  await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();
  await expect(page.getByText("Không tạo được hồ sơ. Kiểm tra kết nối rồi thử lại.")).toBeVisible();
  await expect(page.getByRole("checkbox")).toBeChecked();
  await expect(page.getByRole("button", { name: "Hoàn tất", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();
  await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
  const posts = api.to("POST", "/profiles/me/onboarding");
  expect(posts).toHaveLength(2);
  expect(posts[1].headers["idempotency-key"]).toBe(posts[0].headers["idempotency-key"]);
  api.done();
});

test("TC-AUTH-02-03 once the profile is saved the app opens in the same session, without a new sign-in", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  let saved = false;
  api.on("GET", "/profiles/me", () => (saved ? ok(PROFILE) : problem(404, "PROFILE_NOT_FOUND")));
  api.on("GET", "/policies", ok(POLICIES));
  api.on("GET", "/courses/categories", ok(CATEGORIES));
  api.on("POST", "/profiles/me/onboarding", () => {
    saved = true;
    return created(PROFILE);
  });
  await page.goto("/onboarding?returnUrl=%2Fmy-learning");
  await toTopics(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();

  const skip = page.getByRole("button", { name: "Chạm để bỏ qua" });
  if (await skip.isVisible({ timeout: 3_000 }).catch(() => false)) await skip.click();
  await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
  expect(api.to("POST", "/auth/login")).toHaveLength(0);
  expect(api.to("GET", "/profiles/me").length).toBeGreaterThanOrEqual(1);
  await expect(page).not.toHaveURL(/\/login|\/onboarding/);
  api.done();
});

test("TC-AUTH-02-05.1 a 409 on finish means the profile already exists: the page loads it and goes on with no error", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  let exists = false;
  api.on("GET", "/profiles/me", () => (exists ? ok(PROFILE) : problem(404, "PROFILE_NOT_FOUND")));
  api.on("GET", "/policies", ok(POLICIES));
  api.on("GET", "/courses/categories", ok(CATEGORIES));
  api.on("POST", "/profiles/me/onboarding", () => {
    exists = true;
    return problem(409, "PROFILE_ALREADY_EXISTS");
  });
  await page.goto("/onboarding?returnUrl=%2Fmy-learning");
  await toTopics(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();

  const skip = page.getByRole("button", { name: "Chạm để bỏ qua" });
  if (await skip.isVisible({ timeout: 3_000 }).catch(() => false)) await skip.click();
  await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
  await expect(page.getByText("Không tạo được hồ sơ. Kiểm tra kết nối rồi thử lại.")).toHaveCount(0);
  expect(api.to("POST", "/profiles/me/onboarding")).toHaveLength(1);
  api.done();
});

test("TC-AUTH-02-05.2 a dropped connection on finish, then a retry with the same body: the same Idempotency-Key", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(404, "PROFILE_NOT_FOUND"));
  api.on("GET", "/policies", ok(POLICIES));
  api.on("GET", "/courses/categories", ok(CATEGORIES));
  api.on("POST", "/profiles/me/onboarding", (_c, n) => (n === 1 ? { abort: true } : created(PROFILE)));
  await page.goto("/onboarding?returnUrl=%2Fmy-learning");
  await toTopics(page);
  await page.getByRole("checkbox").check();

  await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();
  await expect(page.getByText("Không tạo được hồ sơ. Kiểm tra kết nối rồi thử lại.")).toBeVisible();

  await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();
  await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
  const posts = api.to("POST", "/profiles/me/onboarding");
  expect(posts).toHaveLength(2);
  expect(posts[1].body).toEqual(posts[0].body);
  expect(posts[1].headers["idempotency-key"]).toBe(posts[0].headers["idempotency-key"]);
  api.done();
});

import { expect, test } from "@playwright/test";
import { flow, ok, problem, fakeToken } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const SESSION_KEY = "cinx.auth.session";
// the signature part differs, so a request carrying it proves the renewed token was used
const NEW_ACCESS = fakeToken("learner").replace(/\.flow$/, ".renewed");
const PROFILE = { id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", status: "ACTIVE" };
const REFRESHED = {
  status: "AUTHENTICATED", accessToken: NEW_ACCESS, expiresIn: 900, refreshToken: "r-2", refreshExpiresIn: 86400, tokenType: "Bearer", sessionId: "s-flow",
  user: { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] },
};

test("TC-AUTH-04-02 a 401 renews the session once, then the same request is sent again with the new token", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  let renewed = false;
  api.on("GET", "/profiles/me", () => (renewed ? ok(PROFILE) : problem(401, "TOKEN_EXPIRED")));
  api.on("POST", "/auth/refresh", () => {
    renewed = true;
    return ok(REFRESHED);
  });
  await page.goto("/my-learning");

  await expect(page).toHaveURL(/\/my-learning$/);
  await expect.poll(() => api.to("GET", "/profiles/me").some((c) => c.headers.authorization === `Bearer ${NEW_ACCESS}`)).toBe(true);
  expect(api.to("POST", "/auth/refresh")).toHaveLength(1);
  expect(api.to("POST", "/auth/refresh")[0].body).toMatchObject({ refreshToken: "flow" });
  expect(api.to("GET", "/profiles/me")[0].headers.authorization).toBe(`Bearer ${fakeToken("learner")}`);
  api.done();
});

test("TC-AUTH-04-02.1 several requests that get a 401 at once share one renewal, and each is sent again", async ({ page }) => {
  const api = await flow(page, "learner");
  let renewed = false;
  let unauthorized = 0;
  api.on("GET", /.*/, async () => {
    if (renewed) return ok(PROFILE);
    unauthorized += 1;
    await new Promise((r) => setTimeout(r, 300));
    return problem(401, "TOKEN_EXPIRED");
  });
  api.on("POST", "/auth/refresh", async () => {
    await new Promise((r) => setTimeout(r, 300));
    renewed = true;
    return ok(REFRESHED);
  });
  await page.goto("/my-learning");

  await expect.poll(() => api.to("POST", "/auth/refresh").length).toBeGreaterThanOrEqual(1);
  await expect.poll(() => unauthorized).toBeGreaterThanOrEqual(2);
  await expect(page).toHaveURL(/\/my-learning$/);
  expect(api.to("POST", "/auth/refresh")).toHaveLength(1);
  const retried = () => api.calls.filter((c) => c.method === "GET" && c.headers.authorization === `Bearer ${NEW_ACCESS}`).length;
  await expect.poll(() => retried() >= unauthorized && unauthorized >= 2).toBe(true);
  api.done();
});

test("TC-AUTH-04-02.2 a refresh that fails ends the session: the visitor is sent to sign in and the tokens are gone", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", problem(401, "TOKEN_EXPIRED"));
  api.on("POST", "/auth/refresh", problem(401, "REFRESH_INVALID"));
  await page.goto("/my-learning");

  await expect(page).toHaveURL(/\/login\?returnUrl=%2Fmy-learning/);
  expect(api.to("POST", "/auth/refresh")).toHaveLength(1);
  expect(await page.evaluate((key) => window.localStorage.getItem(key), SESSION_KEY)).toBeNull();
  api.done();
});

test("TC-OA-05-01.1 security lists the devices, marks this one, and signs out another one at once, reporting a failure", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", ok(PROFILE));
  api.on("GET", "/auth/me/security", ok({ email: "minhanh@example.com", hasPassword: true, googleLinked: false, totpEnabled: false, totpRequired: false }));
  api.on("GET", "/auth/sessions", ok([
    { id: "s-flow", client: "web", deviceName: "Chrome trên Windows", createdAt: new Date().toISOString(), lastUsedAt: new Date().toISOString(), current: true },
    { id: "s-phone", client: "mobile", deviceName: "iPhone của Minh Anh", createdAt: new Date().toISOString(), lastUsedAt: new Date(Date.now() - 3_600_000).toISOString(), current: false },
  ]));
  let deletes = 0;
  api.on("DELETE", "/auth/sessions/s-phone", () => {
    deletes += 1;
    return deletes === 1 ? problem(500, "INTERNAL_ERROR") : { status: 204 };
  });
  await page.goto("/user-profile?tab=security");

  const list = page.getByRole("list").filter({ hasText: "iPhone của Minh Anh" });
  await expect(list.getByText("Thiết bị này")).toBeVisible();
  const signOut = page.getByRole("button", { name: "Đăng xuất iPhone của Minh Anh" });
  await expect(signOut).toBeVisible();
  await expect(page.getByRole("button", { name: /Đăng xuất Chrome trên Windows/ })).toHaveCount(0);

  await signOut.click();
  await expect(page.getByText("Chưa thực hiện được, thử lại sau.")).toBeVisible();
  await expect(list.getByText("iPhone của Minh Anh")).toBeVisible();

  await signOut.click();
  await expect(page.getByText("Đã đăng xuất thiết bị.")).toBeVisible();
  expect(api.to("DELETE", "/auth/sessions/s-phone")).toHaveLength(2);
  api.done();
});

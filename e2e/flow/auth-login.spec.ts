import { expect, test, type Page } from "@playwright/test";
import { flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const TOKENS = {
  status: "AUTHENTICATED", accessToken: "x.y.z", expiresIn: 900, refreshToken: "r", refreshExpiresIn: 86400, tokenType: "Bearer", sessionId: "s1",
  user: { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] },
};

async function fill(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("textbox", { name: "Mật khẩu" }).fill(password);
}

test("TC-AUTH-01-01 a guest on a protected page is sent to sign in with the way back, and lands there after signing in", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("POST", "/auth/login", ok(TOKENS));
  await page.goto("/my-learning");
  await expect(page).toHaveURL(/\/login\?returnUrl=%2Fmy-learning/);

  await fill(page, "minhanh@example.com", "Correct-horse-9");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  await expect(page).toHaveURL(/\/my-learning/);
  expect(api.to("POST", "/auth/login")[0].body).toMatchObject({ email: "minhanh@example.com", password: "Correct-horse-9" });
});

test("TC-AUTH-01-01.1 submitting an empty form names both fields and sends nothing", async ({ page }) => {
  const api = await flow(page);
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("textbox", { name: "Mật khẩu" })).toHaveAttribute("aria-invalid", "true");
  expect(api.calls).toHaveLength(0);
});

test("TC-AUTH-01-01.2 a double click sends one sign-in request", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/login", { ...ok(TOKENS), delay: 600 });
  await page.goto("/login");
  await fill(page, "minhanh@example.com", "Correct-horse-9");
  const submit = page.getByRole("button", { name: "Đăng nhập", exact: true });
  await submit.dblclick();

  await expect(page).not.toHaveURL(/\/login/);
  expect(api.to("POST", "/auth/login")).toHaveLength(1);
});

test("TC-AUTH-01-01.3 a wrong password shows the refusal, keeps the form filled and lets the user try again", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/login", (_c, n) => (n === 1 ? problem(401, "INVALID_CREDENTIALS") : ok(TOKENS)));
  await page.goto("/login");
  await fill(page, "minhanh@example.com", "wrong-password");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel("Email")).toHaveValue("minhanh@example.com");

  await page.getByRole("textbox", { name: "Mật khẩu" }).fill("Correct-horse-9");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  expect(api.to("POST", "/auth/login")).toHaveLength(2);
});

test("TC-AUTH-01-01.4 a locked account disables the button and says how long to wait", async ({ page }) => {
  const api = await flow(page);
  api.on("POST", "/auth/login", { ...problem(423, "ACCOUNT_LOCKED_TEMPORARILY"), body: { ...problem(423, "ACCOUNT_LOCKED_TEMPORARILY").body as object, retryAfterSeconds: 90 } });
  await page.goto("/login");
  await fill(page, "minhanh@example.com", "wrong-password");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  await expect(page.getByRole("alert")).toContainText(/phút|giây/);
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeDisabled();
});

test("TC-AUTH-01-01.5 a dropped connection shows a message and the same request works once the network is back", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/login", (_c, n) => (n === 1 ? { abort: true } : ok(TOKENS)));
  await page.goto("/login");
  await fill(page, "minhanh@example.com", "Correct-horse-9");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
});

test("TC-AUTH-01-01.6 Enter in the password field submits, and a malformed email is flagged on leaving the field", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/login", ok(TOKENS));
  await page.goto("/login");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("textbox", { name: "Mật khẩu" }).focus();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");

  await page.getByLabel("Email").fill("minhanh@example.com");
  await page.getByRole("textbox", { name: "Mật khẩu" }).fill("Correct-horse-9");
  await page.getByRole("textbox", { name: "Mật khẩu" }).press("Enter");
  await expect(page).not.toHaveURL(/\/login/);
  expect(api.to("POST", "/auth/login")).toHaveLength(1);
});

test("TC-AUTH-01-01.10 an account with TOTP gets the code screen and no session is stored yet", async ({ page }) => {
  const api = await flow(page);
  api.on("POST", "/auth/login", ok({ status: "MFA_REQUIRED", challengeToken: "c1", expiresIn: 300 }));
  await page.goto("/login");
  await fill(page, "minhanh@example.com", "Correct-horse-9");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  await expect(page).toHaveURL(/\/login\/mfa/);
  expect(await page.evaluate(() => localStorage.getItem("cinx.auth.session"))).toBeNull();
  expect(api.to("GET", /^\/profiles\/me/)).toHaveLength(0);
});

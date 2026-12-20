import { expect, test, type Page } from "@playwright/test";
import { created, flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (auth-onboarding.md, US-OA-04 #1).

const SENT = { email: "minhanh@example.com", expiresInSeconds: 600, resendAfterSeconds: 60 };

const TOKENS = {
  status: "AUTHENTICATED", accessToken: "x.y.z", expiresIn: 900, refreshToken: "r", refreshExpiresIn: 86400, tokenType: "Bearer", sessionId: "s1",
  user: { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] },
};

/** Gets to the code and new-password step through the email form. */
async function sendCodeAndOpenReset(page: Page) {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("minhanh@example.com");
  await page.getByRole("button", { name: "Gửi mã", exact: true }).click();
  await expect(page.getByText("Nếu email có tài khoản, mã đã được gửi.", { exact: true })).toBeVisible();
}

async function typeCode(page: Page, code: string) {
  await page.getByRole("textbox", { name: "Chữ số 1 trên 6" }).click();
  await page.keyboard.type(code);
}

test("TC-OA-04-01.1 a forgotten password is reset with the mailed code, a weak password is refused, and the reset signs the user in", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/password/forgot", created(SENT));
  api.on("POST", "/auth/password/reset", (_c, n) => (n === 1
    ? problem(400, "WEAK_PASSWORD", "The password is not allowed", [{ field: "password", message: "COMMON" }])
    : ok(TOKENS)));
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  await sendCodeAndOpenReset(page);

  await typeCode(page, "482719");
  const newPassword = page.getByRole("textbox", { name: "Mật khẩu mới", exact: true });
  const submit = page.getByRole("button", { name: "Đổi mật khẩu", exact: true });

  await newPassword.fill("abc");
  await submit.click();
  await expect(page.getByText("Mật khẩu cần từ 8 đến 128 ký tự.", { exact: true })).toBeVisible();
  expect(api.to("POST", "/auth/password/reset")).toHaveLength(0);

  await newPassword.fill("password-1234");
  await submit.click();
  await expect(page.getByText("Mật khẩu này quá phổ biến, hãy chọn mật khẩu khác.", { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Chữ số 1 trên 6" })).toHaveValue("4");

  await newPassword.fill("Correct-horse-9");
  await submit.click();
  await expect(page).not.toHaveURL(/forgot-password/);
  await expect(page).toHaveURL(/localhost:\d+\/?$/);

  const resets = api.to("POST", "/auth/password/reset");
  expect(resets).toHaveLength(2);
  expect(resets[1].body).toMatchObject({ email: "minhanh@example.com", code: "482719", newPassword: "Correct-horse-9", client: "web" });
  api.done();
});

test("TC-OA-04-01.2 an account with two-step sign-in gets the code screen after the reset instead of a session", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/password/forgot", created(SENT));
  api.on("POST", "/auth/password/reset", ok({ status: "MFA_REQUIRED", challengeToken: "ch-1" }));
  await sendCodeAndOpenReset(page);

  await typeCode(page, "482719");
  await page.getByRole("textbox", { name: "Mật khẩu mới", exact: true }).fill("Correct-horse-9");
  await page.getByRole("button", { name: "Đổi mật khẩu", exact: true }).click();

  await expect(page).toHaveURL(/\/login\/mfa$/);
  await expect(page.getByRole("group", { name: "Mã xác thực 6 số" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cinx.auth.session"))).toBeNull();
  expect(api.to("GET", "/profiles/me")).toHaveLength(0);
  api.done();
});

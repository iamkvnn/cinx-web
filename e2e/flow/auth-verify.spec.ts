import { expect, test, type Page } from "@playwright/test";
import { created, flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (auth-onboarding.md, US-OA-02 #1).

// The server's 60 s resend wait is shortened to 4 s here; the page counts down whatever the server sends.
const CODE_SENT = { email: "minhanh@example.com", expiresInSeconds: 600, resendAfterSeconds: 4 };

const TOKENS = {
  status: "AUTHENTICATED", accessToken: "x.y.z", expiresIn: 900, refreshToken: "r", refreshExpiresIn: 86400, tokenType: "Bearer", sessionId: "s1",
  user: { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] },
};

/** Registers through the form, so the code screen opens with the email it needs. */
async function registerAndOpenCodeScreen(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Tên hiển thị").fill("Trần Minh Anh");
  await page.getByLabel("Email").fill("minhanh@example.com");
  await page.getByRole("textbox", { name: "Mật khẩu", exact: true }).fill("Correct-horse-9");
  await page.getByRole("button", { name: "Tạo tài khoản", exact: true }).click();
  await expect(page).toHaveURL(/\/verify-email$/);
}

async function typeCode(page: Page, code: string) {
  await page.getByRole("textbox", { name: "Chữ số 1 trên 6" }).click();
  await page.keyboard.type(code);
}

test("TC-OA-02-01.1 a wrong code says how many tries are left, an expired code says so, and resend waits before it is enabled again", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/register", created(CODE_SENT));
  api.on("POST", "/auth/verify-email", (_c, n) => (n === 1
    ? { status: 400, body: { ...(problem(400, "CODE_INVALID").body as object), attemptsLeft: 2 } }
    : problem(410, "CODE_EXPIRED")));
  api.on("POST", "/auth/resend-code", created(CODE_SENT));
  await registerAndOpenCodeScreen(page);

  const waiting = page.getByRole("button", { name: /Gửi lại mã sau \d+ giây/ });
  await expect(waiting).toBeDisabled();

  await typeCode(page, "111111");
  await expect(page.getByText("Mã chưa đúng. Còn 2 lần thử.", { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Chữ số 1 trên 6" })).toHaveValue("");

  await typeCode(page, "222222");
  await expect(page.getByText("Mã đã hết hạn. Gửi mã mới để tiếp tục.", { exact: true })).toBeVisible();

  const resend = page.getByRole("button", { name: "Gửi lại mã", exact: true });
  await expect(resend).toBeEnabled({ timeout: 10_000 });
  await resend.click();
  await expect(page.getByText("Đã gửi mã mới tới minhanh@example.com.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Gửi lại mã sau \d+ giây/ })).toBeDisabled();

  const verifies = api.to("POST", "/auth/verify-email");
  expect(verifies.map((c) => (c.body as { code: string }).code)).toEqual(["111111", "222222"]);
  expect(api.to("POST", "/auth/resend-code")[0].body).toMatchObject({ email: "minhanh@example.com", purpose: "VERIFY_EMAIL" });
  api.done();
});

test("TC-OA-02-01.2 a six-digit code pasted into the first box is checked once and lands in onboarding", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/register", created(CODE_SENT));
  api.on("POST", "/auth/verify-email", ok(TOKENS));
  api.on("GET", "/profiles/me", problem(404, "NOT_FOUND"));
  await registerAndOpenCodeScreen(page);

  await page.getByRole("textbox", { name: "Chữ số 1 trên 6" }).evaluate((el) => {
    const data = new DataTransfer();
    data.setData("text", "482719");
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });

  await expect(page).toHaveURL(/\/onboarding/);
  const verifies = api.to("POST", "/auth/verify-email");
  expect(verifies).toHaveLength(1);
  expect(verifies[0].body).toMatchObject({ email: "minhanh@example.com", code: "482719", client: "web" });
  api.done();
});

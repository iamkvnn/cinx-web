import { expect, test, type Page } from "@playwright/test";
import { flow, ok, problem, fakeToken } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const PROFILE = { id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", status: "ACTIVE" };
const CHALLENGE = { status: "MFA_REQUIRED", challengeToken: "ch-1", expiresIn: 300 };

/** Signs in with a password; the server answers with a second-factor challenge. */
async function toMfa(page: Page) {
  await page.getByLabel("Email").fill("minhanh@example.com");
  await page.getByRole("textbox", { name: "Mật khẩu" }).fill("Correct-horse-9");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/login\/mfa/);
}

test("TC-ADM-01-01.3 a wrong authenticator code shows the refusal and clears the digits; a recovery code signs in", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/login", ok(CHALLENGE));
  api.on("POST", "/auth/login/mfa", (c) =>
    c.body && (c.body as { code: string }).code === "111111"
      ? problem(401, "TOTP_INVALID")
      : ok({ status: "AUTHENTICATED", accessToken: fakeToken("learner"), expiresIn: 900, refreshToken: "r", refreshExpiresIn: 86400, tokenType: "Bearer", sessionId: "s-flow",
        user: { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] } }));
  api.on("GET", "/profiles/me", ok(PROFILE));
  await page.goto("/login");
  await toMfa(page);

  // a wrong code: six digits typed submit on their own
  await page.getByRole("textbox", { name: "Chữ số 1 trên 6" }).focus();
  await page.keyboard.type("111111");
  await expect(page.getByRole("alert")).toHaveText("Mã chưa đúng. Kiểm tra giờ trên điện thoại rồi thử lại.");
  await expect(page.getByRole("textbox", { name: "Chữ số 1 trên 6" })).toHaveValue("");
  await expect(page).toHaveURL(/\/login\/mfa/);
  expect(api.to("POST", "/auth/login/mfa")).toHaveLength(1);
  expect(api.to("POST", "/auth/login/mfa")[0].body).toMatchObject({ challengeToken: "ch-1", code: "111111" });

  // a recovery code: lower-cased and trimmed before it is sent
  await page.getByRole("button", { name: "Dùng mã dự phòng" }).click();
  await page.getByRole("textbox", { name: "Mã dự phòng" }).fill("  ABCD-1234 ");
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();

  // the page behind the sign-in is not the subject: the session being stored is what signed in means
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cinx.auth.session") !== null)).toBe(true);
  const last = api.to("POST", "/auth/login/mfa").at(-1);
  expect(last?.body).toMatchObject({ challengeToken: "ch-1", code: "abcd-1234" });
  expect(api.to("POST", "/auth/login/mfa")).toHaveLength(2);
  api.done();
});

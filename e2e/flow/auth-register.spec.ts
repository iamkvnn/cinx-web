import { expect, test, type Page } from "@playwright/test";
import { created, flow, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (auth-onboarding.md, US-AUTH-01 #2).

const CODE_SENT = { email: "minhanh@example.com", expiresInSeconds: 600, resendAfterSeconds: 60 };
const SUBMIT = { name: "Tạo tài khoản", exact: true } as const;

async function fillRegister(page: Page, password = "Correct-horse-9") {
  await page.getByLabel("Tên hiển thị").fill("Trần Minh Anh");
  await page.getByLabel("Email").fill("minhanh@example.com");
  await page.getByRole("textbox", { name: "Mật khẩu", exact: true }).fill(password);
}

test("TC-AUTH-01-02 a guest who registers sends the form once and lands on the code screen", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/register", created(CODE_SENT));
  await page.goto("/register");
  await fillRegister(page);
  await page.getByRole("button", SUBMIT).click();

  await expect(page).toHaveURL(/\/verify-email$/);
  await expect(page.getByText("minhanh@example.com", { exact: true })).toBeVisible();
  const sent = api.to("POST", "/auth/register");
  expect(sent).toHaveLength(1);
  expect(sent[0].body).toEqual({ displayName: "Trần Minh Anh", email: "minhanh@example.com", password: "Correct-horse-9", locale: "vi" });
  api.done();
});

test("TC-AUTH-01-02.1 an empty form flags each field and sends nothing", async ({ page }) => {
  const api = await flow(page);
  await page.goto("/register");
  await page.getByRole("button", SUBMIT).click();

  await expect(page.getByLabel("Tên hiển thị")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("textbox", { name: "Mật khẩu", exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Nhập thông tin này để tiếp tục.")).toHaveCount(2);
  await expect(page.getByText("Mật khẩu cần từ 8 đến 128 ký tự.")).toBeVisible();
  expect(api.calls).toHaveLength(0);
});

test("TC-AUTH-01-02.2 a password the server calls weak is refused with its reason, and the form keeps what was typed", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/register", problem(400, "WEAK_PASSWORD", "The password is not allowed", [{ field: "password", message: "COMMON" }]));
  await page.goto("/register");
  await fillRegister(page, "password-1234");
  await page.getByRole("button", SUBMIT).click();

  await expect(page.getByText("Mật khẩu này quá phổ biến, hãy chọn mật khẩu khác.")).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByLabel("Tên hiển thị")).toHaveValue("Trần Minh Anh");
  await expect(page.getByLabel("Email")).toHaveValue("minhanh@example.com");
  await expect(page.getByRole("textbox", { name: "Mật khẩu", exact: true })).toHaveValue("password-1234");
  expect(api.to("POST", "/auth/register")).toHaveLength(1);
  api.done();
});

test("TC-AUTH-01-02.3 an email that already has an account says so, with a way to sign in", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/register", problem(409, "EMAIL_TAKEN"));
  await page.goto("/register");
  await fillRegister(page);
  await page.getByRole("button", SUBMIT).click();

  const alert = page.getByRole("alert").filter({ hasText: "Email này đã có tài khoản." });
  await expect(alert).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByLabel("Email")).toHaveValue("minhanh@example.com");

  await alert.getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(api.to("POST", "/auth/register")).toHaveLength(1);
  api.done();
});

test("TC-AUTH-01-02.4 a double click on register sends one request, then opens the code screen", async ({ page }) => {
  const api = await flow(page);
  api.quietGets();
  api.on("POST", "/auth/register", { ...created(CODE_SENT), delay: 600 });
  await page.goto("/register");
  await fillRegister(page);
  await page.getByRole("button", SUBMIT).dblclick();

  await expect(page).toHaveURL(/\/verify-email$/);
  expect(api.to("POST", "/auth/register")).toHaveLength(1);
  api.done();
});

import { expect, test } from "@playwright/test";
import { ADMIN, ADMIN_WEB, API, PASSWORD, enrolAdminTotp, signIn, totpCode, unique } from "./support";

// Needs a freshly seeded stack: the seed leaves three courses waiting for approval and this run approves the first, and the admin
// enrolment fails once the admin already has two-step verification. These belong to that first course.
const INSTRUCTOR = "nhung.vu@seed.example.com";
const COURSE = "Tiếng Hàn sơ cấp";

test.describe.serial("E2E-X-01 a course waiting for approval goes live after the admin approves it", () => {
  let secret = "";
  test.beforeAll(async ({ playwright }) => {
    const request = await playwright.request.newContext();
    secret = await enrolAdminTotp(request);
    // a TOTP code is accepted once: wait for the next 30 s step so sign-in does not replay the one enrolment used
    await new Promise((resolve) => setTimeout(resolve, 30_500 - (Date.now() % 30_000)));
    await request.dispose();
  });

  test("the instructor sees the course waiting and a guest cannot find it", async ({ page, browser }) => {
    await signIn(page, INSTRUCTOR, "/instructor/courses");
    const row = page.getByRole("row").filter({ hasText: COURSE });
    await expect(row).toBeVisible();
    await expect(row).toContainText(/Chờ duyệt/);

    const guest = await browser.newPage();
    const list = await guest.request.get(`${API}/courses?keyword=${encodeURIComponent(COURSE)}`);
    expect(JSON.stringify(await list.json())).not.toContain(COURSE);
    await guest.close();
  });

  test("TC-ADM-01-01.4 the admin signs in with the second step and approves it in the admin app", async ({ page }) => {
    await page.goto(`${ADMIN_WEB}/login`);
    await page.locator('input[type="email"]').fill(ADMIN);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.locator("#code").fill(totpCode(secret));
    await page.getByRole("button", { name: /Xác nhận|Đăng nhập|Tiếp tục/ }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));

    await page.goto(`${ADMIN_WEB}/courses`);
    await page.getByPlaceholder(/Tìm kiếm khóa học/).fill(COURSE);
    const row = page.getByRole("row").filter({ hasText: COURSE });
    await expect(row).toContainText("Chờ duyệt");
    await row.getByRole("button").last().click();
    await page.getByRole("button", { name: "Phê duyệt" }).click();
    await expect(page.getByText(/đã được duyệt|thành công|Đã xuất bản|PUBLISHED/i).first()).toBeVisible();
  });

  test("a learner finds it in the catalog and the instructor sees it on sale", async ({ page, browser }) => {
    const learner = await browser.newPage();
    await learner.goto(`/courses?query=${encodeURIComponent(COURSE)}`);
    await expect(learner.locator('a[href^="/courses/"]').filter({ hasText: COURSE }).first()).toBeVisible();
    await learner.close();

    await signIn(page, INSTRUCTOR, "/instructor/courses");
    await expect(page.getByRole("row").filter({ hasText: COURSE })).toContainText(/Đang bán/);
    void unique;
  });
});

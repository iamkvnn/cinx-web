import { expect, test, type Page } from "@playwright/test";
import { accounts, signIn, unique, WEB } from "../support/live";

/** Studio pages on seeded data (S-07 to S-09). Everything here is read-only except the instructor's own profile in S-09. */
const me = accounts("agent4-studio");
const reader = me.instructors[0]; // bao.mai: "HTML & CSS từ con số 0" (51 learners, 4 quizzes) and one course waiting for review
const writer = me.instructors[1]; // the profile editor of S-09

async function openSeededCourse(page: Page, pageName: string | null) {
  await signIn(page, reader, me.password, { path: "/instructor/courses" });
  await page.getByRole("link", { name: /HTML & CSS từ con số 0/ }).first().click();
  await expect(page).toHaveURL(/\/instructor\/courses\/[0-9a-f-]{36}$/);
  if (pageName) await page.getByRole("link", { name: pageName, exact: true }).first().click();
}

test("S-07 course overview, learners, work and quizzes open with real data", async ({ page }) => {
  await openSeededCourse(page, null);
  await expect(page.getByText("Tổng quan khoá học")).toBeVisible();
  await expect(page.getByRole("tab", { name: /^Học viên mới/ })).toBeVisible();
  await expect(page.getByText("Cả giáo trình (24 bài)")).toBeVisible();
  await expect(page.getByText("Làm quen với web: tổng quan").first()).toBeVisible();

  await page.getByRole("link", { name: /^Học viên \(51\)/ }).first().click();
  await expect(page).toHaveURL(/\/learners$/);
  await expect(page.getByText(/51 học viên/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Xuất CSV/ })).toBeVisible();
  await expect(page.getByText("Lê Hoàng Hiếu").first()).toBeVisible();

  await page.getByRole("link", { name: /^Việc \(\d+\)/ }).first().click();
  await expect(page).toHaveURL(/\/work$/);
  await expect(page.getByText("Việc của khoá")).toBeVisible();
  await expect(page.getByText("Bài tập: Dự án trang cá nhân").first()).toBeVisible();
  await expect(page.getByText(/\d+ bài nộp/).first()).toBeVisible();

  await page.getByRole("link", { name: "Quiz", exact: true }).first().click();
  await expect(page).toHaveURL(/\/quizzes$/);
  await expect(page.getByText(/4 quiz/).first()).toBeVisible();
  await expect(page.getByText("Kiểm tra nhanh: Cấu trúc trang bằng HTML")).toBeVisible();
  await expect(page.getByText("Kiểm tra nhanh: Responsive design")).toBeVisible();
});

test("S-08 team, settings, certificates and notifications pages open", async ({ page }) => {
  await openSeededCourse(page, "Đội ngũ");
  await expect(page).toHaveURL(/\/team$/);
  await expect(page.getByText("Mai Công Bảo (bạn)")).toBeVisible();
  await expect(page.getByText("Chủ khoá", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Mời người cùng dạy/ })).toBeVisible();

  await page.getByRole("link", { name: "Cài đặt", exact: true }).first().click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByText(/Khoá đang bán từ .* 51 học viên/)).toBeVisible();
  await expect(page.getByText("Hoàn thành tối thiểu")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sửa điều kiện" })).toBeVisible();

  await page.goto(WEB + "/instructor/certificates");
  await expect(page.getByRole("heading", { name: "Chứng chỉ" })).toBeVisible();
  await expect(page.getByText("Mai Bảo Hương")).toBeVisible();
  await expect(page.getByText("HTML & CSS từ con số 0").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Duyệt", exact: true }).first()).toBeVisible();

  await page.goto(WEB + "/instructor/notifications");
  await expect(page.getByRole("heading", { name: "Thông báo" })).toBeVisible();
  await expect(page.getByText("Đánh giá mới cho khóa học").first()).toBeVisible();
  await expect(page.getByText(/Yêu cầu cấp chứng chỉ mới/).first()).toBeVisible();
});

test("S-09 instructor profile edit shows on the public instructor page", async ({ page }) => {
  await signIn(page, writer, me.password, { path: "/instructor/profile" });
  const bio = page.locator("#profile-bio");
  await expect(bio).not.toHaveValue("");
  const original = await bio.inputValue();
  const publicPath = (await page.getByRole("link", { name: "Xem trang công khai" }).getAttribute("href"))!;
  const marker = unique("Giới thiệu mới");

  try {
    await bio.fill(`${marker}\n${original}`);
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(page.getByText("Chưa có thay đổi")).toBeVisible();

    await page.goto(WEB + publicPath);
    await expect(page.getByText(marker).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(marker).first()).toBeVisible();
  } finally {
    await page.goto(WEB + "/instructor/profile");
    await page.locator("#profile-bio").fill(original);
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(page.getByText("Chưa có thay đổi")).toBeVisible();
  }
});

import { expect, test, type Page } from "@playwright/test";
import { accounts, signIn, unique, WEB } from "../support/live";
import { addChapter, addLesson, createCourseThroughUi, openEditor, solidPng, tinyPdf } from "./agent4.helpers";

/** Studio journeys on the real stack: S-01 to S-06. Seeded courses are only read; every course written here is this run's own. */
const me = accounts("agent4-studio");
const author = me.instructors[4]; // hoa.le: creates and edits the run's own course
const reader = me.instructors[0]; // bao.mai: seeded published course "HTML & CSS từ con số 0", read only

test("S-01 dashboard and inbox show the instructor's real data; an inbox item opens", async ({ page }) => {
  await signIn(page, reader, me.password, { path: "/instructor/dashboard" });
  await expect(page.getByText("STUDIO · TỔNG QUAN")).toBeVisible();
  await expect(page.getByText("Doanh thu gộp")).toBeVisible();
  await expect(page.getByText("tổng 51 học viên")).toBeVisible();
  await expect(page.getByRole("row", { name: /HTML & CSS từ con số 0 Đang bán 51/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Kế toán cho người không chuyên Chờ duyệt/ })).toBeVisible();

  await page.getByRole("link", { name: "Mở hộp việc" }).click();
  await expect(page).toHaveURL(/\/instructor\/inbox/);
  await expect(page.getByRole("heading", { name: "Hộp việc" })).toBeVisible();
  const group = page.getByText("Chứng chỉ chờ duyệt", { exact: true });
  await expect(group).toBeVisible();

  // a queue item opens its tool with the real requests
  await group.click();
  await expect(page).toHaveURL(/group=CERTIFICATES/);
  await expect(page.getByText("HTML & CSS từ con số 0 · 5 yêu cầu")).toBeVisible();
  await expect(page.getByText("Mai Bảo Hương").first()).toBeVisible();
});

test.describe("one new course, from draft to submitted", () => {
  test.describe.configure({ mode: "serial" });
  const title = unique("Khoá Studio");
  let page: Page;
  let courseId = "";

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    await signIn(page, author, me.password, { path: "/instructor/courses" });
  });
  test.afterAll(async () => { await page.close(); });

  test("S-02 create a course (title, category, price) -> listed as draft", async () => {
    courseId = await createCourseThroughUi(page, title, { category: "Lập trình Web", price: "249000" });
    await expect(page).toHaveURL(/edit\?page=intro/);
    await page.goto(WEB + "/instructor/courses");
    const row = page.locator("li, article, div, tr").filter({ hasText: title }).last();
    await expect(row).toBeVisible();
    await expect(row.getByText("Nháp")).toBeVisible();
    await openEditor(page, courseId, "?page=price");
    await expect(page.getByRole("textbox", { name: /Giá/ }).first()).toHaveValue(/249[.,]000/);
  });

  test("S-03 editor: add a section and an article lesson -> kept after reload", async () => {
    await openEditor(page, courseId);
    await addChapter(page, "Chương mở đầu");
    await addLesson(page, "Bài đọc nhập môn", "Bài đọc");
    await page.locator('input[type=file][accept*=".pdf"]').first().setInputFiles({ name: "nhap-mon.pdf", mimeType: "application/pdf", buffer: tinyPdf() });
    await expect(page.getByText("nhap-mon.pdf").first()).toBeVisible();
    await expect(page.getByText("đã tải lên").first()).toBeVisible();

    await page.reload();
    await expect(page.getByText("Chương mở đầu", { exact: true }).first()).toBeVisible();
    await page.getByText("Bài đọc nhập môn", { exact: true }).first().click();
    await expect(page.getByText("nhap-mon.pdf").first()).toBeVisible();
  });

  test("S-04 editor: add a quiz lesson with questions in the quiz studio -> kept", async () => {
    await openEditor(page, courseId);
    await addLesson(page, "Quiz nhập môn", "Quiz");
    await page.getByRole("button", { name: "Soạn câu hỏi đầu tiên" }).click();
    const studio = page.getByRole("dialog", { name: "Soạn bài kiểm tra" });

    await studio.locator("#q1-text").fill("HTML là viết tắt của gì?");
    await studio.getByLabel("Đáp án 1", { exact: true }).fill("HyperText Markup Language");
    await studio.getByLabel("Đáp án 2", { exact: true }).fill("High Tech Modern Language");
    await studio.getByRole("radio", { name: "Đáp án 1 là đúng" }).check();
    await studio.getByRole("button", { name: /Lưu câu hỏi/ }).click();
    await expect(studio.getByText("Chưa lưu")).toBeHidden();

    await studio.getByRole("button", { name: /Thêm câu hỏi/ }).first().click();
    await studio.locator("#q2-text").fill("CSS dùng để làm gì?");
    await studio.getByLabel("Đáp án 1", { exact: true }).fill("Định dạng giao diện");
    await studio.getByLabel("Đáp án 2", { exact: true }).fill("Lưu dữ liệu");
    await studio.getByRole("radio", { name: "Đáp án 1 là đúng" }).check();
    await studio.getByRole("button", { name: /Lưu câu hỏi/ }).click();
    await expect(studio.getByText("Chưa lưu")).toBeHidden();
    await studio.getByRole("button", { name: "Đóng", exact: true }).last().click();
    await expect(studio).toBeHidden();

    await page.reload();
    await page.getByText("Quiz nhập môn", { exact: true }).first().click();
    await expect(page.getByText(/2 câu/).first()).toBeVisible();
    await expect(page.getByText("HTML là viết tắt của gì?")).toBeVisible();
    await expect(page.getByText("CSS dùng để làm gì?")).toBeVisible();
  });

  test("S-06 submit for review -> status changes; the course leaves draft", async () => {
    await openEditor(page, courseId, "?page=intro");
    await page.locator('input[type=file][accept="image/*"]').first().setInputFiles({ name: "bia.png", mimeType: "image/png", buffer: solidPng() });
    await expect(page.getByText("1 ảnh")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sẵn sàng gửi duyệt" })).toBeVisible();

    await page.getByRole("button", { name: "Gửi duyệt", exact: true }).click();
    const confirm = page.getByRole("dialog", { name: /Gửi duyệt khoá/ });
    await expect(confirm.getByText(/1 chương · 2 bài/)).toBeVisible();
    await confirm.getByRole("button", { name: "Gửi duyệt", exact: true }).click();
    await expect(page.getByText("Đang chờ duyệt").first()).toBeVisible();

    await page.goto(WEB + "/instructor/courses");
    const row = page.locator("li, article, div, tr").filter({ hasText: title }).last();
    await expect(row.getByText("Chờ duyệt")).toBeVisible();
    await expect(row.getByText("Nháp")).toHaveCount(0);

    await openEditor(page, courseId);
    await expect(page.getByRole("button", { name: "Rút yêu cầu duyệt" })).toBeVisible();
  });
});

test("S-05 editor: a video lesson with a seeded subtitle shows the subtitles panel", async ({ page }) => {
  await signIn(page, reader, me.password, { path: "/instructor/courses" });
  await page.getByRole("link", { name: /HTML & CSS từ con số 0/ }).first().click();
  await page.getByRole("link", { name: "Soạn khoá" }).first().click();
  await page.getByText("Làm quen với web: tổng quan", { exact: true }).first().click();
  await expect(page.getByText("bai-giang-01.webm")).toBeVisible();
  await expect(page.getByText("Tiếng Việt").first()).toBeVisible();
  await expect(page.getByText("Mặc định", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Sẵn sàng", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Dịch bằng AI/ })).toBeVisible();
});

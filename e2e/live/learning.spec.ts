import { expect, test } from "@playwright/test";
import { clearSession, unique } from "../support/live";
import { findLesson, hasAttemptLeft, learnerSession, lessonUrl, type Found } from "./agent2.helpers";

// seeded learners with several open assignments; each run uses one up, so the first with one left is taken
const ASSIGNMENT_LEARNERS = [37, 9, 11, 42, 49, 47, 46, 40, 34, 31, 27, 12];
const QUIZ_LEARNERS = [2, 13, 14, 15, 16, 17, 18, 19, 20, 21];

/** The learning loop: Học tập, the player (video, article, assignment, quiz), notes and Q&A, certificates. */

const data = async (r: { json: () => Promise<any> }) => (await r.json()).data;

test("L-01 Học tập shows the enrolled courses, streak and activity", async ({ page, request }) => {
  const { a } = await learnerSession(page, request, 0, "/my-learning");
  const courses: { title: string; completed: boolean }[] = await data(await a.get("/learning/my-courses"));
  const streak = await data(await a.get("/learning/streaks/me"));
  expect(courses.length).toBeGreaterThan(0);

  await page.goto("/my-learning?view=courses");
  await expect(page.getByRole("tab", { name: `Khoá học · ${courses.length}` })).toBeVisible();
  for (const course of courses) await expect(page.getByText(course.title).first()).toBeVisible();

  await page.getByRole("tab", { name: "Thành tích" }).click();
  await expect(page).toHaveURL(/view=achievements/);
  const done = courses.filter((c) => c.completed).length;
  await expect(page.getByText(new RegExp(`^${streak.currentStreak} ngày\\s*chuỗi học hiện tại$`))).toBeVisible();
  await expect(page.getByText(new RegExp(`^${streak.highestStreak} ngày\\s*chuỗi dài nhất$`))).toBeVisible();
  await expect(page.getByText(new RegExp(`^${done} khoá\\s*đã học xong$`))).toBeVisible();

  await page.getByRole("tab", { name: "Hôm nay" }).click();
  await expect(page.getByRole("tabpanel").getByText(/^T2$/).first()).toBeVisible();
});

test("L-02 video lesson: watching past 80% completes it and the progress is kept after reload", async ({ page, request }) => {
  const { a } = await learnerSession(page, request, 1);
  const lesson = await findLesson(a, "VIDEO");
  await page.goto(lessonUrl(lesson));
  await expect(page.getByRole("heading", { level: 1, name: lesson.title })).toBeVisible();
  await expect(page.getByText("Tự hoàn thành khi xem 80%")).toBeVisible();

  const video = page.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => Number.isFinite(v.duration) && v.duration > 0), { timeout: 30_000 }).toBe(true);
  const tracked = page.waitForResponse((r) => r.url().includes("/video-tracking") && r.request().method() === "POST");
  const slider = page.getByRole("slider", { name: "Tiến độ video" });
  const box = (await slider.boundingBox())!;
  await slider.click({ position: { x: box.width * 0.92, y: box.height / 2 }, force: true });
  expect((await tracked).ok()).toBe(true);

  await expect(page.getByText("Đã hoàn thành", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(page.getByText("Đã hoàn thành", { exact: true }).first()).toBeVisible();
  const items: { itemId: string; isCompleted: boolean }[] = await data(await a.get(`/learning/course-progress/${lesson.courseId}/items`));
  expect(items.find((i) => i.itemId === lesson.lessonId)?.isCompleted).toBe(true);
});

test("L-03 article and assignment lessons open; the assignment submission is kept", async ({ page, request }) => {
  let a!: Awaited<ReturnType<typeof learnerSession>>["a"];
  let assignment!: Found;
  for (const n of ASSIGNMENT_LEARNERS) {
    ({ a } = await learnerSession(page, request, n));
    try { assignment = await findLesson(a, "ASSIGNMENT"); break; } catch { await clearSession(page); }
  }
  expect(assignment, "a seeded learner with an open assignment").toBeTruthy();
  const article = await findLesson(a, "ARTICLE");
  await page.goto(lessonUrl(article));
  await expect(page.getByRole("heading", { level: 1, name: article.title })).toBeVisible();
  await expect(page.locator("iframe")).toBeVisible();
  await page.getByRole("button", { name: "Đánh dấu đã đọc" }).click();
  await expect(page.getByText("Đã đọc", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Đã đọc", { exact: true })).toBeVisible();

  await page.goto(lessonUrl(assignment));
  await expect(page.getByRole("heading", { level: 1, name: assignment.title })).toBeVisible();
  await expect(page.getByText("ĐỀ BÀI")).toBeVisible();
  const work = unique("Bài nộp");
  await page.getByPlaceholder("Mô tả cách làm, link repo nếu có…").fill(work);
  await page.locator('input[type="file"]').setInputFiles({ name: "bai-nop.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n") });
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText("Đang chờ giảng viên chấm")).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.getByText("Đang chờ giảng viên chấm")).toBeVisible();
  await expect(page.getByText(work)).toBeVisible();
  await expect(page.getByText("bai-nop.pdf")).toBeVisible();
});

test("L-04 quiz: a wrong answer shows the score, and the result is kept after reload", async ({ page, request }) => {
  // each quiz allows a few attempts, so the learner is the first in the pool with one left
  let quiz: Found | undefined;
  for (const n of QUIZ_LEARNERS) {
    const { a } = await learnerSession(page, request, n);
    try { quiz = await findLesson(a, "QUIZ", (c, l) => hasAttemptLeft(a, c, l)); break; } catch { await clearSession(page); }
  }
  if (!quiz) throw new Error("no seeded learner in the pool has a quiz attempt left; reseed (scripts/seed/seed.py run)");
  await page.goto(lessonUrl(quiz));
  await expect(page.getByRole("heading", { level: 1, name: quiz.title })).toBeVisible();
  // an attempt left running (a crashed earlier run) resumes by itself, without the intro
  const start = page.getByRole("button", { name: /^Bắt đầu lượt \d/ });
  const question = page.getByText(/^Câu \d+\/\d+$/);
  await expect(start.or(question)).toBeVisible();
  if (await start.isVisible()) await start.click();

  // the first option each time; the correct answers are hidden from the learner
  const total = Number((await question.innerText()).split("/")[1]);
  for (let k = 1; k <= total; k++) {
    const first = page.getByRole("checkbox", { name: /^A / }).or(page.getByRole("radio", { name: /^A / }));
    if (await first.count()) await first.click();
    else await page.getByPlaceholder("Nhập câu trả lời").fill("không biết");
    await expect(page.getByText("Đã lưu")).toBeVisible();
    if (k < total) await page.getByRole("button", { name: "Câu tiếp" }).click();
  }
  await page.getByRole("button", { name: "Nộp bài" }).click();

  await expect(page.getByText("Xem lại bài làm")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: /^(Chưa đạt|Đạt rồi)/ })).toBeVisible();
  const shown = (await page.getByText(/^\d+(\.\d)?\/10$/).first().innerText()).split("/")[0];
  const wrong = Number((await page.getByText(/^\d+\s*sai$/).innerText()).replace(/\D/g, ""));
  expect(wrong, "the first option was right for every question").toBeGreaterThan(0);

  await page.reload();
  await expect(page.getByText("Lượt đã làm")).toBeVisible();
  await expect(page.getByText(/^Lượt \d+ · /).first()).toBeVisible();
  await expect(page.getByText(new RegExp(`^${Number(shown).toFixed(1)}/10 · (Đạt|Chưa đạt)$`))).toBeVisible();
});

test("L-05 notes: a note added in a lesson is listed after reload", async ({ page, request }) => {
  const { a } = await learnerSession(page, request, 5);
  const lesson = await findLesson(a, "ARTICLE");
  await page.goto(lessonUrl(lesson));
  const note = unique("Ghi chú");
  await page.getByLabel("Nội dung ghi chú").fill(note);
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(page.getByText(note)).toBeVisible();
  await page.reload();
  await expect(page.getByText(note)).toBeVisible();
});

test("L-06 Q&A: a question asked in a lesson appears for the course", async ({ page, request }) => {
  const { a } = await learnerSession(page, request, 6);
  const lesson = await findLesson(a, "ARTICLE");
  await page.goto(lessonUrl(lesson));
  await page.getByRole("tab", { name: /^Hỏi đáp/ }).click();
  await page.getByRole("button", { name: /Đăng câu hỏi/ }).click();
  const title = unique("Câu hỏi");
  await page.getByPlaceholder(/Đặt câu hỏi về bài này/).fill(title);
  await page.getByPlaceholder(/Mô tả thêm/).fill("Mình chưa rõ phần này, nhờ mọi người giải thích giúp.");
  await page.getByRole("button", { name: "Đăng câu hỏi" }).click();
  await expect(page.getByText(title)).toBeVisible();

  await page.reload();
  await page.getByRole("tab", { name: /^Hỏi đáp/ }).click();
  await page.getByRole("tab", { name: "Cả khoá" }).click();
  await expect(page.getByText(title)).toBeVisible();
});

test("L-11 the certificate of a completed seeded course shows in Thành tích", async ({ page, request }) => {
  const { a } = await learnerSession(page, request, 0, "/my-learning");
  const courses: { title: string; certificate: { status: string } | null }[] = await data(await a.get("/learning/my-courses"));
  const issued = courses.find((c) => c.certificate?.status === "APPROVED");
  expect(issued, "the seeded learner has an approved certificate").toBeTruthy();
  await page.goto("/my-learning?view=achievements");
  await expect(page.getByRole("heading", { name: "Chứng chỉ", exact: true })).toBeVisible();
  await expect(page.getByText(/\d+ đã cấp/).first()).toBeVisible();
  await expect(page.getByLabel(new RegExp(`^Chứng chỉ hoàn thành ${issued!.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`))).toBeVisible();
});

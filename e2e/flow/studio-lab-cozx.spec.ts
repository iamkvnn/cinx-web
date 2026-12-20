import { expect, test, type Page } from "@playwright/test";
import { ok, problem } from "./support";
import { COURSE_ID, LESSON_ID, openLesson } from "./studio-fixtures";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const LAB_LESSON = { id: LESSON_ID, title: "Bài 1", lessonType: "LAB", orderIndex: 1 };
const RUNTIMES = [{ id: "python-3.12", label: "Python 3.12", language: "python", fileName: "main.py", timeFactor: 1.5, functionMode: true }];
/** An empty CODE lab: the Start panel shows, with CozX's one-sentence prompt. */
const EMPTY_LAB = {
  draft: {
    lessonId: LESSON_ID, kind: "CODE", grading: "IO", mode: "PROGRAM", signature: null, statement: "", estimatedMinutes: 10, passScore: 6,
    timeLimitMs: 2000, memoryLimitMb: 256, comparator: "TOKENS", maxSubmissions: null, languages: [], cases: [], hints: [],
    contentHash: "h0", updatedAt: "2026-12-20T09:00:00Z",
  },
  validation: null,
  releases: [],
};
const PROPOSAL = {
  id: "d-1", status: "PASSED", mode: "PROGRAM", signature: null, statement: "Đọc n số và in tổng của chúng.", runtimeId: "python-3.12",
  solutionCode: "print(sum(map(int, input().split())))", cases: [{ name: "Ví dụ", input: "1 2 3", visible: true }], hints: [],
};

/** Opens the lab's editor; the lesson is a LAB and the draft is empty. */
async function openEmptyLab(page: Page) {
  const api = await openLesson(page, (api) => {
    api.on("GET", `/courses/${COURSE_ID}/draft/curriculum`, ok({ courseId: COURSE_ID, sections: [{ id: "s-1", title: "Chương 1", orderIndex: 1, lessons: [LAB_LESSON] }] }));
    api.on("GET", "/courses/lab-runtimes", ok(RUNTIMES));
    api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab`, ok(EMPTY_LAB));
    api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab/validation`, problem(404, "NOT_FOUND"));
    api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab/releases`, ok([]));
    api.on("POST", "/assistant/lab-drafts", { status: 202, body: { id: "d-1", status: "QUEUED", mode: "PROGRAM", signature: null, statement: "", runtimeId: "python-3.12", solutionCode: "", cases: [], hints: [] } });
    api.on("GET", "/assistant/lab-drafts/d-1", { status: 200, body: PROPOSAL });
  });
  await page.getByRole("button", { name: "Mở trình soạn", exact: true }).click();
  return api;
}

test("TC-LAB-03-01 CozX's draft is shown for review and nothing is written to the lab until the author uses it", async ({ page }) => {
  const api = await openEmptyLab(page);
  await page.getByLabel("Mô tả bài lab trong một câu").fill("Đọc n số và in tổng của chúng");
  await page.getByRole("button", { name: /CozX viết nháp/ }).click();

  await expect(page.getByText("Đọc n số và in tổng của chúng.")).toBeVisible();
  expect(api.to("POST", "/assistant/lab-drafts")[0].body).toMatchObject({ courseId: COURSE_ID, lessonId: LESSON_ID, prompt: "Đọc n số và in tổng của chúng", runtimeId: "python-3.12" });
  expect(api.to("PUT", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab`)).toHaveLength(0);

  await page.getByRole("button", { name: "Dùng bản nháp này", exact: true }).click();
  await expect(page.getByText("Đọc n số và in tổng của chúng.").first()).toBeVisible();
  // applying only fills the editor: the lab is written by the author's save, not by taking the draft
  expect(api.to("PUT", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab`)).toHaveLength(0);
  api.done();
});

test("TC-LAB-03-01.1 dropping CozX's draft leaves the empty lab as it was", async ({ page }) => {
  const api = await openEmptyLab(page);
  await page.getByLabel("Mô tả bài lab trong một câu").fill("Đọc n số và in tổng của chúng");
  await page.getByRole("button", { name: /CozX viết nháp/ }).click();
  await expect(page.getByText("Đọc n số và in tổng của chúng.")).toBeVisible();

  await page.getByRole("button", { name: "Bỏ", exact: true }).click();

  await expect(page.getByRole("button", { name: /CozX viết nháp/ })).toBeVisible();
  await expect(page.getByText("Đọc n số và in tổng của chúng.")).toBeHidden();
  expect(api.to("PUT", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab`)).toHaveLength(0);
  api.done();
});

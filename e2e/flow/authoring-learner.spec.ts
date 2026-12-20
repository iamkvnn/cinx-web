import { expect, test } from "@playwright/test";
import { flow, ok } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (ai-lesson-authoring.md, US-AIC-09). The learner's lesson page
// runs on the real app; the lesson's article carries the AI flag the page reads.

const COURSE = { id: "c1", title: "Khoá thử", hasCertificate: false, images: [] };
const lesson = (id: string, title: string) => ({ id, title, lessonType: "ARTICLE", isPreview: false, orderIndex: 0 });
const CURRICULUM = ok({ courseId: "c1", sections: [{ id: "s1", title: "Chương 1", lessons: [lesson("l1", "Bài một")] }] });

/** The article of l1; `aiAssisted` is what the instructor's approval left on it. */
function article(aiAssisted: boolean) {
  return ok({ id: "l1", title: "Bài một", content: "<p>Nội dung bài đọc.</p>", aiAssisted, files: [] });
}

/** A learner who owns c1 and opens its one article lesson. */
function course(api: Awaited<ReturnType<typeof flow>>, aiAssisted: () => boolean) {
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/courses/c1", ok(COURSE));
  api.on("GET", "/courses/c1/curriculum", CURRICULUM);
  api.on("GET", "/learning/course-progress/c1", ok({ courseId: "c1", totalItems: 1, completedItems: 0, isCompleted: false }));
  api.on("GET", "/learning/course-progress/c1/items", ok([{ itemId: "l1", isCompleted: false, isPassed: false }]));
  api.on("GET", "/learning/course-progress/c1/locks", ok({ locks: {} }));
  api.on("GET", "/courses/c1/lessons/l1/articles", () => article(aiAssisted()));
  // the resume point opens l1, as the course does for a learner who left off there
  api.on("GET", "/learning/activity/last", ok({ courseId: "c1", lessonId: "l1", lastActivityAt: "2026-12-19T10:00:00Z" }));
  api.quietGets();
}

const LABEL = "Có AI hỗ trợ · giảng viên đã duyệt";

test("TC-AIC-09-01 a lesson whose reading came from an approved AI draft shows the AI label to the learner", async ({ page }) => {
  const api = await flow(page, "learner");
  course(api, () => true);
  await page.goto("/learning/c1");

  await expect(page.getByText(LABEL, { exact: true })).toBeVisible();
  expect(api.to("GET", "/courses/c1/lessons/l1/articles")).toHaveLength(1);
  api.done();
});

test("TC-AIC-09-02 once the instructor replaces the AI content with an own file, the learner sees no AI label", async ({ page }) => {
  const api = await flow(page, "learner");
  let aiAssisted = true;
  course(api, () => aiAssisted);
  await page.goto("/learning/c1");
  await expect(page.getByText(LABEL, { exact: true })).toBeVisible();

  // the instructor uploads their own file: the article no longer carries the flag
  aiAssisted = false;
  await page.goto("/learning/c1", { waitUntil: "domcontentloaded" });
  await expect(page.getByText(LABEL, { exact: true })).toHaveCount(0);
  api.done();
});

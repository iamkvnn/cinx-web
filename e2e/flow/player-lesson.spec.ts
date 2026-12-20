import { expect, test, type Page } from "@playwright/test";
import { flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const COURSE = { id: "c1", title: "Khoá thử", hasCertificate: false, images: [] };
const lesson = (id: string, title: string) => ({ id, title, lessonType: "ARTICLE", isPreview: false, orderIndex: 0 });
const CURRICULUM = ok({
  courseId: "c1",
  sections: [{ id: "s1", title: "Chương 1", lessons: [lesson("l1", "Bài một"), lesson("l2", "Bài hai"), lesson("l3", "Bài ba")] }],
});
const item = (itemId: string, isCompleted: boolean) => ({ itemId, isCompleted, isPassed: isCompleted });

/** A course the learner owns, with the given progress; the article lessons carry no file, so no iframe. */
function course(api: Awaited<ReturnType<typeof flow>>, progress: { completed: string[]; isCompleted?: boolean; resume?: string | null }) {
  const total = 3;
  // a 404 here sends the learner to onboarding, so the profile must exist
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/courses/c1", ok(COURSE));
  api.on("GET", "/courses/c1/curriculum", CURRICULUM);
  api.on("GET", "/learning/course-progress/c1", ok({ courseId: "c1", totalItems: total, completedItems: progress.completed.length, isCompleted: progress.isCompleted ?? false }));
  api.on("GET", "/learning/course-progress/c1/items", ok(["l1", "l2", "l3"].map((id) => item(id, progress.completed.includes(id)))));
  api.on("GET", "/learning/course-progress/c1/locks", ok({ locks: {} }));
  api.on("GET", /^\/courses\/c1\/lessons\/[^/]+\/articles$/, ok(null));
  api.on("GET", "/learning/activity/last", progress.resume
    ? ok({ courseId: "c1", lessonId: progress.resume, lastActivityAt: "2026-12-19T10:00:00Z" })
    : problem(404, "NOT_FOUND"));
  api.quietGets();
}

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test("TC-LRN-04-02 a course opened without a lesson shows the resume point, not the first lesson", async ({ page }) => {
  const api = await flow(page, "learner");
  course(api, { completed: ["l1"], resume: "l3" });
  await page.goto("/learning/c1");

  await expect(heading(page, "Bài ba")).toBeVisible();
  expect(api.to("GET", "/learning/activity/last")[0].query.get("courseId")).toBe("c1");
  expect(api.to("GET", "/courses/c1/lessons/l3/articles")).toHaveLength(1);
  api.done();
});

test("TC-LRN-04-02.1 without a resume point the first unfinished lesson opens", async ({ page }) => {
  const api = await flow(page, "learner");
  course(api, { completed: ["l1"], resume: null });
  await page.goto("/learning/c1");

  await expect(heading(page, "Bài hai")).toBeVisible();
  expect(api.to("GET", "/courses/c1/lessons/l2/articles")).toHaveLength(1);
  api.done();
});

test("TC-LRN-04-03 a course the learner may not read sends the learner back to the course page", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/courses/c1", problem(403, "COURSE_NOT_ENROLLED"));
  api.quietGets();
  await page.goto("/learning/c1");

  await page.waitForURL(/\/courses\/c1$/);
  await expect(page.getByRole("navigation", { name: "Hành trình của khoá" })).toHaveCount(0);
  api.done();
});

test("TC-LRN-04-04.1 the course-finished dialog opens once per course and stays closed after a reload", async ({ page }) => {
  const api = await flow(page, "learner");
  course(api, { completed: ["l1", "l2", "l3"], isCompleted: true, resume: "l3" });
  await page.goto("/learning/c1");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cinx:finished-shown:c1"))).toBe("1");

  await page.reload();
  await expect(heading(page, "Bài ba")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  api.done();
});

test("TC-LRN-04-04.2 Esc closes the course-finished dialog", async ({ page }) => {
  const api = await flow(page, "learner");
  course(api, { completed: ["l1", "l2", "l3"], isCompleted: true, resume: "l3" });
  await page.goto("/learning/c1");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  api.done();
});

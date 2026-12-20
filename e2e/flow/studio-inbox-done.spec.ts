import { expect, test, type Page } from "@playwright/test";
import { flow, ok, page as listPage, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

/** The Studio inbox's done log, with the queue and the activity answered by the test. */
async function openDone(page: Page, activity: unknown[]) {
  const api = await flow(page, "instructor");
  api.quietGets(problem(404, "NOT_FOUND"));
  api.on("GET", "/profiles/me", ok({ id: "u-instructor", name: "Nguyễn Thu Hà", email: "thuha@example.com", roles: ["LEARNER", "INSTRUCTOR"] }));
  api.on("GET", "/learning/instructor/inbox", listPage([]));
  api.on("GET", "/learning/instructor/inbox/summary", ok({}));
  api.on("GET", "/learning/instructor/activity", ok(activity));
  await page.goto("/instructor/inbox/done");
  return api;
}

const GRADED = { id: "a-1", kind: "GRADING", action: "GRADED", courseId: "c-1", courseTitle: "Khoá thử", targetId: "s-1", itemCount: 2, summary: "Bài 1 · Khoá thử", createdAt: new Date().toISOString() };

test("TC-STU-07-02 the done log lists what was handled, with its count", async ({ page }) => {
  const api = await openDone(page, [GRADED]);

  await expect(page.getByText("Đã chấm 2 bài")).toBeVisible();
  expect(api.to("GET", "/learning/instructor/activity")[0].query.get("days")).toBe("7");
  api.done();
});

test("TC-STU-07-02.1 with nothing handled in the period the done log says so, and the queue is not shown as work", async ({ page }) => {
  const api = await openDone(page, []);

  await expect(page.getByText("Chưa có việc nào được xử lý trong 7 ngày qua")).toBeVisible();
  expect(api.to("GET", "/learning/instructor/activity")).toHaveLength(1);
  api.done();
});

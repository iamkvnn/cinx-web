import { expect, test } from "@playwright/test";
import { flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (labs). Runs in the phone project only (@phone).

const COURSE = { id: "c1", title: "Khoá thử", hasCertificate: false, images: [] };
const CURRICULUM = ok({
  courseId: "c1",
  sections: [{ id: "s1", title: "Chương 1", lessons: [{ id: "l1", title: "Lab tổng hợp", lessonType: "LAB", isPreview: false, orderIndex: 0 }] }],
});
const LAB_VIEW = {
  lessonId: "l1", releaseId: "r1", statement: "Viết hàm cộng hai số.", mode: "FUNCTION",
  signature: { functionName: "add", params: [{ name: "a", type: "INT" }, { name: "b", type: "INT" }], returnType: "INT" },
  estimatedMinutes: 10, passScore: 8, timeLimitMs: 2000, memoryLimitMb: 256, comparator: "VALUE",
  languages: [{ runtimeId: "python-3.12", label: "Python 3.12", fileName: "solution.py", starterCode: "def add(a, b):\n    pass\n" }],
  visibleCases: [{ id: "v1", name: "Cộng số dương", input: "1\n2", expected: "3" }],
  hiddenCaseCount: 2, hints: [], maxSubmissions: 5, submissionsUsed: 1, bestScore: 7.5, passed: false,
  workspace: {}, lastRuntimeId: null, runsLeftThisMonth: null,
};
const ATTEMPT = { id: "a1", purpose: "SUBMIT", runtimeId: "python-3.12", status: "DONE", score: 7.5, passed: false, passedCases: 3, totalCases: 4, createdAt: "2026-12-19T10:00:00Z" };

test("TC-LAB-07-01 @phone below the wide breakpoint a LAB lesson shows the statement, the best score and the submissions, with no code editor", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/courses/c1", ok(COURSE));
  api.on("GET", "/courses/c1/curriculum", CURRICULUM);
  api.on("GET", "/learning/course-progress/c1", ok({ courseId: "c1", totalItems: 1, completedItems: 0, isCompleted: false }));
  api.on("GET", "/learning/course-progress/c1/items", ok([{ itemId: "l1", isCompleted: false, isPassed: false }]));
  api.on("GET", "/learning/course-progress/c1/locks", ok({ locks: {} }));
  api.on("GET", "/assessments/labs/l1", ok(LAB_VIEW));
  api.on("GET", "/assessments/labs/l1/attempts", ok([ATTEMPT]));
  api.on("GET", "/learning/activity/last", problem(404, "NOT_FOUND"));
  api.quietGets();
  await page.goto("/learning/c1?lessonId=l1");

  await expect(page.getByRole("heading", { level: 1, name: "Lab tổng hợp" })).toBeVisible();
  await expect(page.getByLabel("Điểm của bạn")).toContainText("Điểm cao nhất");
  await expect(page.getByLabel("Điểm của bạn")).toContainText("cần 8/10");
  await expect(page.getByText("Viết hàm cộng hai số.")).toBeVisible();
  // the attempt list is one request away on the history tab; the answer is what the learner sees of it
  expect(api.to("GET", "/assessments/labs/l1/attempts")).toHaveLength(1);
  // a phone reads the lab: the CodeMirror editor (.cm-editor) is not mounted; the notes box is not code
  await expect(page.locator(".cm-editor")).toHaveCount(0);
  await expect(page.locator(".cm-content")).toHaveCount(0);
  api.done();
});

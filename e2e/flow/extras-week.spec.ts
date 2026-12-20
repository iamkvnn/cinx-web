import { expect, test } from "@playwright/test";
import { flow, ok } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (spaced review, US-REV-04 and US-REV-06).
// The review card sits in the aside of the /week plan (TodayPlan); the review visit is the /review page.

const PROFILE = { id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", effectsEnabled: true };
const MY_COURSE = {
  courseId: "c1", title: "Khoá thử", thumbnailUrl: null, category: null, instructor: null,
  grantedAt: "2026-12-01T09:00:00", totalItems: 3, completedItems: 0, completed: false, passed: null, avgScore: null,
  lastActivityAt: null, next: null, hasCertificate: false, certificate: null,
};
const WEEK_FROM = "2026-12-14";
/** Mon–Fri free days of a 30-minute plan: the week has a goal, so the aside shows the plan's cards. */
const studyPlan = () => ({
  source: "COURSES", minutesPerDay: 30, freeDays: [1, 2, 3, 4, 5], today: "2026-12-20", startDate: "2026-12-01", finishDate: "2026-12-21",
  baselineFinishDate: "2026-12-21", lateDays: 0, missedDaysLastWeek: 0, remainingLessons: 1, remainingMinutes: 8, pathTitle: null,
  courses: [{ courseId: "c1", title: "Khoá thử", thumbnailUrl: null, completedItems: 0, totalItems: 3 }],
  week: {
    from: WEEK_FROM, to: "2026-12-20",
    days: Array.from({ length: 7 }, (_, i) => {
      const d = new Date(`${WEEK_FROM}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      return { date: d.toISOString().slice(0, 10), free: i < 5, dayOff: false, capacityMinutes: 30, sessions: [] };
    }),
  },
});

const review = (id: string, courseId: string, questionText: string) => ({
  reviewItemId: id, courseId, courseTitle: courseId === "c1" ? "Khoá thử" : "Khoá hai", lessonId: `l-${id}`, lessonTitle: "Bài một",
  box: 2, questionId: `q-${id}`, questionText, questionType: "SINGLE_CHOICE", scoringMethod: "ALL_OR_NOTHING",
  options: [
    { id: "o1", optionText: "Đáp án A", side: null },
    { id: "o2", optionText: "Đáp án B", side: null },
    { id: "o3", optionText: "Đáp án C", side: null },
  ],
});

test("TC-REV-02-01.1 with questions due the week card shows the count (at most 20), the minutes, the courses and an Ôn ngay link to the review", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok(PROFILE));
  api.on("GET", "/learning/study-plan", ok(studyPlan()));
  api.on("GET", "/learning/my-courses", ok([MY_COURSE]));
  // 25 due, the daily cap of 20 is what the card counts; the two questions come from two courses
  api.on("GET", "/learning/reviews/today", ok({ dueTotal: 25, dailyCap: 20, items: [review("r1", "c1", "Câu hỏi một?"), review("r2", "c2", "Câu hỏi hai?")] }));
  api.quietGets();

  await page.goto("/week");
  await expect(page.getByText("20 câu cần ôn", { exact: true })).toBeVisible();
  await expect(page.getByText("khoảng 10 phút · từ 2 khoá", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ôn ngay" })).toHaveAttribute("href", "/review");

  await page.getByRole("link", { name: "Ôn ngay" }).click();
  await expect(page).toHaveURL(/\/review$/);
  api.done();
});

test("TC-REV-02-04 with no question due the week card is not shown", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok(PROFILE));
  api.on("GET", "/learning/study-plan", ok(studyPlan()));
  api.on("GET", "/learning/my-courses", ok([MY_COURSE]));
  api.on("GET", "/learning/reviews/today", ok({ dueTotal: 0, dailyCap: 20, items: [] }));
  api.quietGets();

  await page.goto("/week");
  // the aside of the plan is on the page, so the absence below is the card's, not a page that did not load
  await expect(page.locator("aside").first()).toBeVisible();
  await expect.poll(() => api.to("GET", "/learning/reviews/today").length).toBeGreaterThanOrEqual(1);
  await expect(page.getByRole("link", { name: "Ôn ngay" })).toHaveCount(0);
  await expect(page.getByText(/câu cần ôn/)).toHaveCount(0);
  api.done();
});

// The tab-change refetch is off in this app (queryClient sets refetchOnWindowFocus: false); the refetch after the last card is the one a visit can see.
test("TC-REV-03-05 the queue refetched after the last card leaves the finished visit's summary as it was", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok(PROFILE));
  const A = review("r1", "c1", "Câu hỏi một?");
  let fetches = 0;
  // the refetch after the last card finds nothing due: a visit that took it would turn into the empty state
  api.on("GET", "/learning/reviews/today", () => {
    fetches += 1;
    return ok(fetches === 1 ? { dueTotal: 1, dailyCap: 20, items: [A] } : { dueTotal: 0, dailyCap: 20, items: [] });
  });
  api.on("POST", /^\/learning\/reviews\/[^/]+\/attempts$/, ok({
    correct: true, score: 1, correctAnswer: JSON.stringify(["o2"]), explanation: null, box: 3, nextDueOn: "2026-12-21", graduated: false,
  }));
  api.quietGets();

  await page.goto("/review");
  await page.getByText("Đáp án B", { exact: true }).click();
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await page.getByRole("button", { name: "Xong buổi ôn" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Xong buổi ôn" })).toBeVisible();
  await expect.poll(() => api.to("GET", "/learning/reviews/today").length).toBe(2);
  await expect(page.getByText("1/1 câu đúng")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hôm nay không có câu nào cần ôn" })).toHaveCount(0);
  api.done();
});

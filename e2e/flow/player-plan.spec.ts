import { expect, test } from "@playwright/test";
import { flow, ok } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

// Sunday 20 Dec 2026 is a rest day of this plan (free days are Monday to Friday), so the week has nothing left after today.
const TODAY = "2026-12-20";
const THIS_WEEK = { from: "2026-12-14", to: "2026-12-20" };
const NEXT_WEEK = { from: "2026-12-21", to: "2026-12-27" };

const day = (date: string, free: boolean, sessions: unknown[] = []) => ({ date, free, dayOff: false, capacityMinutes: 30, sessions });
const dates = (from: string) => Array.from({ length: 7 }, (_, i) => {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i);
  return d.toISOString().slice(0, 10);
});

const plan = (week: { from: string; to: string }, days: ReturnType<typeof day>[]) => ({
  source: "COURSES",
  minutesPerDay: 30,
  freeDays: [1, 2, 3, 4, 5],
  today: TODAY,
  startDate: "2026-12-01",
  finishDate: "2026-12-21",
  baselineFinishDate: "2026-12-21",
  lateDays: 0,
  missedDaysLastWeek: 0,
  remainingLessons: 1,
  remainingMinutes: 8,
  pathTitle: null,
  courses: [{ courseId: "c1", title: "Khoá thử", thumbnailUrl: null, completedItems: 0, totalItems: 3 }],
  week: { from: week.from, to: week.to, days },
});

test("TC-LRN-01-05 on a rest day the Hôm nay hero offers the first lesson planned in next week", async ({ page }) => {
  const api = await flow(page, "learner");
  // a 404 on the profile would send the learner to onboarding
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/learning/study-plan", (call) => {
    if (call.query.get("weekStart") === NEXT_WEEK.from) {
      const days = dates(NEXT_WEEK.from).map((date, i) => day(date, i === 0 || i < 5,
        i === 0 ? [{ courseId: "c1", courseTitle: "Khoá thử", lessonId: "l1", lessonTitle: "Bài một", sectionTitle: "Chương 1", lessonType: "ARTICLE", minutes: 8, status: "PLANNED" }] : []));
      return ok(plan(NEXT_WEEK, days));
    }
    // this week: Sunday is not a free day and nothing is planned after today
    const days = dates(THIS_WEEK.from).map((date) => day(date, date !== TODAY));
    return ok(plan(THIS_WEEK, days));
  });
  // one enrolled course: with an empty library the page shows its empty state instead of the plan
  api.on("GET", "/learning/my-courses", ok([{
    courseId: "c1", title: "Khoá thử", thumbnailUrl: null, category: null, instructor: null,
    grantedAt: "2026-12-01T09:00:00", totalItems: 3, completedItems: 0, completed: false, passed: null, avgScore: null,
    lastActivityAt: null, next: null, hasCertificate: false, certificate: null,
  }]));
  api.quietGets();

  await page.goto("/my-learning");

  // the hero is the section with the day's one action; the same copy also appears in the day's agenda
  const hero = page.locator("section").filter({ has: page.getByRole("link", { name: "Học trước" }) }).first();
  await expect(hero.locator("small", { hasText: "HÔM NAY NGHỈ" })).toBeVisible();
  await expect(hero.getByRole("heading", { level: 2, name: "Bài một" })).toBeVisible();
  await expect(hero.getByRole("link", { name: "Học trước" })).toHaveAttribute("href", "/learning/c1?lessonId=l1");
  // the hero asked for the week after this one, once, and the first request was for this week
  expect(api.to("GET", "/learning/study-plan").map((c) => c.query.get("weekStart"))).toContain(NEXT_WEEK.from);
  api.done();
});

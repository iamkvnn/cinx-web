import { expect, test } from "@playwright/test";
import { created, flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (gamification, US-GAM-04, US-GAM-05, US-GAM-07).
// The flow config sets reduced motion for every test; the tests that play a moment switch it back on.

const PROFILE = (effectsEnabled: boolean) => ({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", effectsEnabled });
const MY_COURSE = {
  courseId: "c1", title: "Khoá thử", thumbnailUrl: null, category: null, instructor: null,
  grantedAt: "2026-12-01T09:00:00", totalItems: 3, completedItems: 0, completed: false, passed: null, avgScore: null,
  lastActivityAt: null, next: null, hasCertificate: false, certificate: null,
};
const COURSE = { id: "c1", title: "Khoá thử", hasCertificate: false, images: [] };
const lesson = (id: string, title: string) => ({ id, title, lessonType: "ARTICLE", isPreview: false, orderIndex: 0 });
const CURRICULUM = ok({
  courseId: "c1",
  sections: [{ id: "s1", title: "Chương 1", lessons: [lesson("l1", "Bài một"), lesson("l2", "Bài hai"), lesson("l3", "Bài ba")] }],
});
const POLICIES = [
  { id: "pol-terms", slug: "dieu-khoan", title: "Điều khoản", policyType: "TERMS", status: "PUBLISHED" },
  { id: "pol-privacy", slug: "bao-mat", title: "Chính sách bảo mật", policyType: "PRIVACY", status: "PUBLISHED" },
];
const CATEGORIES = [{ id: "cat-1", name: "Lập trình", courseCount: 3 }];

// Mon–Fri are free days of a 30-minute plan, so the week has a goal and the week card shows the streak chip.
const TODAY = "2026-12-20";
const WEEK_FROM = "2026-12-14";
const studyPlan = () => ({
  source: "COURSES", minutesPerDay: 30, freeDays: [1, 2, 3, 4, 5], today: TODAY, startDate: "2026-12-01", finishDate: "2026-12-21",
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

type Streak = { currentStreak: number; highestStreak: number; celebratedMilestone: number; lostStreak: number | null };
type Api = Awaited<ReturnType<typeof flow>>;

/** A 7-day streak with milestone 3 celebrated: the 7 moment is pending until PUT .../seen records it. */
function pendingSevenDays(api: Api) {
  const streak: Streak = { currentStreak: 7, highestStreak: 7, celebratedMilestone: 3, lostStreak: null };
  api.on("GET", "/learning/streaks/me", () => ok({ ...streak }));
  api.on("PUT", "/learning/streaks/me/seen", (call) => {
    const body = call.body as { milestone?: number };
    if (body.milestone) streak.celebratedMilestone = body.milestone;
    return ok({ ...streak });
  });
  // the chip and its moment sit in the week card of a plan with a weekly goal (no plan shows a card without them)
  api.on("GET", "/learning/study-plan", ok(studyPlan()));
  api.on("GET", "/learning/my-courses", ok([MY_COURSE]));
  return streak;
}

test.describe("streak moment on My Learning", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("TC-GAM-04-01 a new 7-day milestone plays once and is recorded on the account, not shown again after a reload", async ({ page }) => {
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (document.querySelector(".sm-flame")) (window as unknown as { __flameSeen?: boolean }).__flameSeen = true;
      }).observe(document, { childList: true, subtree: true });
    });
    const api = await flow(page, "learner");
    api.on("GET", "/profiles/me", ok(PROFILE(true)));
    pendingSevenDays(api);
    api.quietGets();

    await page.goto("/my-learning");
    // dev StrictMode runs the record effect twice; the server takes the same milestone each time
    await expect.poll(() => api.to("PUT", "/learning/streaks/me/seen").length, { timeout: 15_000 }).toBeGreaterThan(0);
    for (const put of api.to("PUT", "/learning/streaks/me/seen")) expect(put.body).toEqual({ milestone: 7 });
    const recorded = api.to("PUT", "/learning/streaks/me/seen").length;
    // the big flame is mounted in the portal while the moment plays; the watcher catches it even after the moment ends
    await expect.poll(() => page.evaluate(() => (window as unknown as { __flameSeen?: boolean }).__flameSeen === true), { timeout: 15_000 }).toBe(true);
    await expect(page.getByText("7 ngày liên tiếp", { exact: true }).first()).toBeAttached();

    await page.reload();
    await expect(page.getByText("7 ngày liên tiếp", { exact: true }).first()).toBeAttached();
    await expect(page.getByText("NGÀY LIÊN TIẾP", { exact: true })).toHaveCount(0);
    expect(api.to("PUT", "/learning/streaks/me/seen")).toHaveLength(recorded);
    api.done();
  });

  test("TC-GAM-04-02 with Hiệu ứng trang trí switched off, or the OS asking for less motion, the flame stands still and no moment plays", async ({ page }) => {
    const api = await flow(page, "learner");
    let effects = true;
    api.on("GET", "/profiles/me", () => ok(PROFILE(effects)));
    api.on("PUT", "/profiles/me/effects", (call) => {
      effects = (call.body as { enabled: boolean }).enabled;
      return ok(PROFILE(effects));
    });
    pendingSevenDays(api);
    api.quietGets();

    // first the account's switch
    await page.goto("/user-profile?tab=display");
    await page.getByRole("switch", { name: "Hiệu ứng trang trí" }).click();
    await expect.poll(() => api.to("PUT", "/profiles/me/effects").length).toBe(1);
    expect(api.to("PUT", "/profiles/me/effects")[0].body).toEqual({ enabled: false });
    await page.goto("/my-learning");
    await expect(page.getByText("7 ngày liên tiếp", { exact: true }).first()).toBeAttached();
    await expect(page.locator('img[src="/rive/flame/flame-7.png"]')).toBeVisible();
    // the moment is only recorded as seen, never played
    await expect.poll(() => api.to("PUT", "/learning/streaks/me/seen").length).toBeGreaterThan(0);
    await expect(page.getByText("NGÀY LIÊN TIẾP", { exact: true })).toHaveCount(0);

    // then the OS asking for less motion, with the switch back on
    effects = true;
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/my-learning");
    await expect(page.getByText("7 ngày liên tiếp", { exact: true }).first()).toBeAttached();
    await expect(page.locator('img[src="/rive/flame/flame-7.png"]')).toBeVisible();
    await expect(page.getByText("NGÀY LIÊN TIẾP", { exact: true })).toHaveCount(0);
    api.done();
  });
});

test.describe("course-finished dialog", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("TC-LRN-04-04 finishing the last lesson opens the course-finished dialog once; a double click sends one completion", async ({ page }) => {
    const api = await flow(page, "learner");
    let done = ["l1", "l2"];
    api.on("POST", "/reporting/events", ok({}));
    api.on("GET", "/profiles/me", ok(PROFILE(true)));
    api.on("GET", "/courses/c1", ok(COURSE));
    api.on("GET", "/courses/c1/curriculum", CURRICULUM);
    api.on("GET", "/learning/course-progress/c1", () => ok({ courseId: "c1", totalItems: 3, completedItems: done.length, isCompleted: done.length === 3 }));
    api.on("GET", "/learning/course-progress/c1/items", () => ok(["l1", "l2", "l3"].map((id) => ({ itemId: id, isCompleted: done.includes(id), isPassed: done.includes(id) }))));
    api.on("GET", "/learning/course-progress/c1/locks", ok({ locks: {} }));
    api.on("GET", /^\/courses\/c1\/lessons\/[^/]+\/articles$/, ok(null));
    api.on("GET", "/learning/activity/last", ok({ courseId: "c1", lessonId: "l3", lastActivityAt: "2026-12-19T10:00:00Z" }));
    // the answer comes late, so a second click lands while the first is still in flight
    api.on("POST", "/learning/course-progress/items/l3/complete", () => {
      done = ["l1", "l2", "l3"];
      return { ...ok({}), delay: 600 };
    });
    api.quietGets();

    await page.goto("/learning/c1");
    const markRead = page.getByRole("button", { name: "Đánh dấu đã đọc" });
    await expect(markRead).toBeVisible({ timeout: 15_000 });
    await markRead.dblclick();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    expect(api.to("POST", "/learning/course-progress/items/l3/complete")).toHaveLength(1);
    expect(await page.evaluate(() => localStorage.getItem("cinx:finished-shown:c1"))).toBe("1");

    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Bài ba" })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    api.done();
  });
});

test.describe("welcome scene after onboarding", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("TC-GAM-04-04 saving the profile plays the welcome scene, and with effects off the app opens straight after saving", async ({ page }) => {
    const api = await flow(page, "learner");
    api.quietGets();
    let saved = false;
    api.on("GET", "/profiles/me", () => (saved ? ok(PROFILE(true)) : problem(404, "PROFILE_NOT_FOUND")));
    api.on("GET", "/policies", ok(POLICIES));
    api.on("GET", "/courses/categories", ok(CATEGORIES));
    api.on("POST", "/profiles/me/onboarding", () => {
      saved = true;
      return created(PROFILE(true));
    });
    /** A fresh onboarding page with no profile yet: name, the four goal questions skipped, the topics, finish. */
    async function finishOnboarding() {
      await page.goto("/onboarding?returnUrl=%2Fmy-learning");
      await page.getByRole("textbox", { name: /Họ và tên/ }).fill("Trần Minh Anh");
      await page.getByRole("button", { name: "Tiếp tục", exact: true }).click();
      for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Bỏ qua câu này" }).click();
      await page.getByRole("checkbox").check();
      await page.getByRole("button", { name: "Hoàn tất", exact: true }).click();
    }

    // effects on: the scene plays and its skip ends it
    await finishOnboarding();
    const skip = page.getByRole("button", { name: "Chạm để bỏ qua" });
    await expect(skip).toBeVisible({ timeout: 15_000 });
    await skip.click();
    await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
    expect(api.to("POST", "/profiles/me/onboarding")).toHaveLength(1);

    // the OS asking for less motion: no scene, the app opens at once
    saved = false;
    await page.emulateMedia({ reducedMotion: "reduce" });
    await finishOnboarding();
    await expect(page).toHaveURL(/\/my-learning/, { timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Chạm để bỏ qua" })).toHaveCount(0);
    expect(api.to("POST", "/profiles/me/onboarding")).toHaveLength(2);
    api.done();
  });
});

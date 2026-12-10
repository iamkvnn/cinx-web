import { previewProposal } from "@/shared/config/preview";
import { DAILY_QUIZ, DAY_DONE, TODAY, WEEK, WEEK_ACTIVITY } from "@/dev/gallery/mocks/learner";
import { ok, problem } from "./envelope";
import { ACTIVE_PATH, LAST_ACTIVITY, activityHistory, MY_COURSES, RECOMMENDATIONS, STUDY_PLAN } from "./learner-data";
import type { FixtureContext, FixtureRoute } from "./types";

/** The learner's week (`/week`, and `/` for an onboarded learner). */
// the plan's variants, named in the preview frame (`cinx-preview:learner:default:v3+rest`)
function planVariant() {
  if (previewProposal("noplan") || previewProposal("newbie")) return problem(404, "No study plan");
  let plan = STUDY_PLAN;
  // Tuesday 13/10 is not a free day: today is a rest day, the next sessions are on the 14th
  if (previewProposal("rest")) plan = { ...plan, today: "2026-10-13", lateDays: 0, missedDaysLastWeek: 0 };
  if (previewProposal("done")) plan = { ...plan, lateDays: 0, missedDaysLastWeek: 0, week: { ...plan.week, days: plan.week.days.map((d) => (d.date === TODAY ? DAY_DONE : d)) } };
  if (previewProposal("ontrack")) plan = { ...plan, lateDays: 0, missedDaysLastWeek: 0 };
  return ok(plan);
}

export function weekRoutes(_ctx: FixtureContext): FixtureRoute[] {
  return [
    { method: "GET", path: "/learning/study-plan", reply: () => planVariant() },
    // the finish a changed rhythm would give: each extra 10 min/day or free day pulls it in
    {
      method: "POST",
      path: "/learning/study-plan/preview",
      reply: (req) => {
        const body = req.body as { minutesPerDay: number; freeDays: number[] };
        const gain = (body.minutesPerDay - STUDY_PLAN.minutesPerDay) / 10 * 2 + (body.freeDays.length - STUDY_PLAN.freeDays.length) * 3;
        const finish = new Date(`${STUDY_PLAN.finishDate}T00:00:00`);
        finish.setDate(finish.getDate() - Math.max(0, gain));
        const iso = `${finish.getFullYear()}-${String(finish.getMonth() + 1).padStart(2, "0")}-${String(finish.getDate()).padStart(2, "0")}`;
        return ok({ finishDate: iso, remainingMinutes: 1200, remainingLessons: 40 });
      },
    },
    { method: "GET", path: "/learning/activity/last", reply: () => ok(LAST_ACTIVITY) },
    {
      method: "GET",
      path: "/learning/activity/summary",
      reply: () => ok({ totalSeconds: 43_002, weekStart: WEEK[0].date, days: WEEK_ACTIVITY, history: activityHistory() }),
    },
    { method: "GET", path: "/learning/study-reminder", reply: () => ok({ enabled: true, hour: 19 }) },
    // newbie: a learner just out of onboarding, with no course yet
    { method: "GET", path: "/learning/my-courses", reply: () => ok(previewProposal("newbie") ? [] : MY_COURSES) },
    { method: "GET", path: "/learning/paths/active", reply: () => ok(ACTIVE_PATH) },
    { method: "GET", path: "/assessments/daily-quiz", reply: () => ok(DAILY_QUIZ) },
    // a bare body, like every recommendation endpoint
    { method: "GET", path: "/recommendations/me", reply: () => ({ body: RECOMMENDATIONS }) },
  ];
}

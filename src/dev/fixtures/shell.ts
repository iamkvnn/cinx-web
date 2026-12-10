import { NOTIFICATIONS, USER } from "@/dev/gallery/mocks/learner";
import { notifications as STUDIO_NOTIFICATIONS } from "@/dev/gallery/mocks/studio-data";
import { previewProposal } from "@/shared/config/preview";
import type { LearningProfile, UserDto, UserStreakResponse } from "@/shared/types";
import type { ExperimentAssignment } from "@/shared/types/analytics";
import { CART_ITEMS, ENROLLMENTS, WISHLIST } from "./learner-data";
import { ok, paged } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

const INSTRUCTOR_USER: UserDto = { ...USER, userId: "u-instructor", name: "Nguyễn Thị Hồng Nhung", email: "hongnhung@example.com" };

const PROFILE: LearningProfile = {
  goal: "CAREER_START",
  level: "BEGINNER",
  minutesPerDay: 30,
  contentLanguage: "VI",
  categoryIds: ["cat-web"],
  personalizationConsent: true,
  usageAnalyticsConsent: true,
  status: "COMPLETED",
  updatedAt: "2026-10-01T08:00:00Z",
};

const EXPERIMENTS: ExperimentAssignment[] = [];

/** The streak a preview flag asks for: a milestone just reached, a streak just lost, none, or the usual 3 days. */
function streakFixture(): UserStreakResponse {
  const base = { userId: USER.userId, lastActivityDate: "2026-10-13", celebratedMilestone: 0, lostStreak: null };
  if (previewProposal("streak-7")) return { ...base, currentStreak: 7, highestStreak: 7 };
  if (previewProposal("streak-30")) return { ...base, currentStreak: 30, highestStreak: 30, celebratedMilestone: 7 };
  if (previewProposal("streak-100")) return { ...base, currentStreak: 100, highestStreak: 100, celebratedMilestone: 30 };
  if (previewProposal("streak-lost")) return { ...base, currentStreak: 0, highestStreak: 12, lostStreak: 12, lastActivityDate: "2026-10-10" };
  if (previewProposal("streak-0")) return { ...base, currentStreak: 0, highestStreak: 12, lastActivityDate: "2026-10-10" };
  return { ...base, currentStreak: 3, highestStreak: 7 };
}

/** Calls every signed-in page makes: the profile, navigation badges, the bell, the footer, analytics. */
export function shellRoutes({ persona }: FixtureContext): FixtureRoute[] {
  const instructor = persona === "instructor";
  const bell = instructor ? STUDIO_NOTIFICATIONS : NOTIFICATIONS;
  return [
    { method: "GET", path: "/profiles/me", reply: () => ok(instructor ? INSTRUCTOR_USER : USER) },
    { method: "GET", path: "/profiles/me/learning-profile", reply: () => ok(PROFILE) },
    { method: "PUT", path: "/profiles/me/effects", reply: (req) => ok({ ...(instructor ? INSTRUCTOR_USER : USER), effectsEnabled: (req.body as { enabled?: boolean } | null)?.enabled ?? true }) },
    { method: "GET", path: "/notifications", reply: () => paged(bell, 10) },
    { method: "GET", path: "/notifications/unread-count", reply: () => ok(bell.filter((n) => !n.isRead).length) },
    { method: "GET", path: "/cart", reply: () => ok(CART_ITEMS) },
    { method: "GET", path: "/wishlist", reply: () => ok(WISHLIST) },
    { method: "GET", path: "/enrollments", reply: () => ok(ENROLLMENTS) },
    { method: "GET", path: "/learning/streaks/me", reply: () => ok(streakFixture()) },
    { method: "PUT", path: "/learning/streaks/me/seen", reply: (req) => {
      const body = req.body as { milestone?: number } | null;
      return ok({ ...streakFixture(), ...(body?.milestone ? { celebratedMilestone: body.milestone } : { lostStreak: null }) });
    } },
    { method: "GET", path: "/reporting/experiments/me", reply: () => ok(EXPERIMENTS) },
    // analytics batches and the pagehide keepalive are accepted and dropped
    { method: "POST", path: "/reporting/events", reply: () => ({ status: 204 }) },
  ];
}

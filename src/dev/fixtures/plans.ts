import { previewProposal } from "@/shared/config/preview";
import type { AssistantUsage, PlanFeature, PublishedPlan, SubscriptionResponse } from "@/shared/types";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// flags: "plus" (the learner holds Học viên Plus), "plan-ending" (Plus, cancelled at the period end), "plan-grace"
// (Plus, renewal unpaid), "plan-scheduled" (Max, moving to Plus at the period end), "plan-none" (signed in, no plan in force), "billing-off" (paid plans not for sale)

const on = (key: string): PlanFeature => ({ key, valueType: "BOOLEAN", enabled: true });
const off = (key: string): PlanFeature => ({ key, valueType: "BOOLEAN", enabled: false });
const limit = (key: string, value: number): PlanFeature => ({ key, valueType: "LIMIT", enabled: value > 0, quotaLimit: value });
const quota = (key: string, value: number | null, unit: string, reset = "CALENDAR_MONTH"): PlanFeature => ({ key, valueType: "QUOTA", enabled: value === null || value > 0, quotaLimit: value, quotaUnlimited: value === null, quotaUnit: unit, resetPolicy: reset });
const credits = (key: string, limit: number): PlanFeature => ({ key, valueType: "QUOTA", enabled: true, quotaLimit: limit, quotaUnit: "CREDIT", resetPolicy: "CALENDAR_MONTH" });
const offers = (code: string, month: number | null) =>
  month === null
    ? [{ offerId: `${code}-free`, market: "VN", status: "ACTIVE", amount: null }]
    : [
        { offerId: `${code}-m`, market: "VN", status: "ACTIVE", amount: month, currency: "VND", billingInterval: "MONTH", intervalCount: 1 },
        { offerId: `${code}-y`, market: "VN", status: "ACTIVE", amount: month * 10, currency: "VND", billingInterval: "YEAR", intervalCount: 1 },
      ];

const CATALOG = "learning.subscription-catalog.access";
const ADVANCED = "recommendation.agent.advanced";
const CREDITS = "assistant.credits";

// names and descriptions as the catalog publishes them; credits as the operator set them (flow cozx-credits)
const plan = (code: string, line: "LEARNING" | "CREATOR", name: string, description: string, month: number | null, features: PlanFeature[]): PublishedPlan => ({
  code, productLine: line, version: 1, defaultLocale: "vi-VN", name, description, badge: null, purchasable: true, features, offers: offers(code, month),
});

const LEARNER: PublishedPlan[] = [
  plan("LEARNER_FREE", "LEARNING", "Học viên Miễn phí", "Truy cập nền tảng cơ bản và hạn mức AI dùng thử hằng tháng.", null, [off(CATALOG), off(ADVANCED), credits(CREDITS, 300),
    off("campus.zone.host"),
    limit("campus.zone.capacity", 15),
    off("campus.lecture-hall"),
    off("campus.leaderboard"),
    quota("campus.quiz.sessions", 2, "REQUEST"),
    quota("campus.events.scheduled", 0, "REQUEST"),
    limit("campus.club.create", 0),
    limit("campus.club.capacity", 10),
    off("campus.club.lecture"),
    off("campus.club.private"),
    quota("campus.club.quiz", 5, "REQUEST", "CALENDAR_DAY"),
    quota("learning.lab.runs", 20, "REQUEST")]),
  plan("LEARNER_PLUS", "LEARNING", "Học viên Plus", "Catalog tiêu chuẩn và trợ lý AI nâng cao.", 99000, [on(CATALOG), on(ADVANCED), credits(CREDITS, 2000),
    on("campus.zone.host"),
    limit("campus.zone.capacity", 40),
    on("campus.lecture-hall"),
    on("campus.leaderboard"),
    quota("campus.quiz.sessions", 20, "REQUEST"),
    quota("campus.events.scheduled", 4, "REQUEST"),
    limit("campus.club.create", 3),
    limit("campus.club.capacity", 30),
    on("campus.club.lecture"),
    off("campus.club.private"),
    quota("campus.club.quiz", 100, "REQUEST", "CALENDAR_DAY"),
    quota("learning.lab.runs", 200, "REQUEST")]),
  plan("LEARNER_MAX", "LEARNING", "Học viên Max", "Catalog mở rộng, học offline và hạn mức AI cao hơn.", 199000, [on(CATALOG), on(ADVANCED), on("learning.subscription-catalog.extended"), on("learning.offline-download"), credits(CREDITS, 6000),
    on("campus.zone.host"),
    limit("campus.zone.capacity", 100),
    on("campus.lecture-hall"),
    on("campus.leaderboard"),
    quota("campus.quiz.sessions", null, "REQUEST"),
    quota("campus.events.scheduled", null, "REQUEST"),
    limit("campus.club.create", 10),
    limit("campus.club.capacity", 80),
    on("campus.club.lecture"),
    on("campus.club.private"),
    quota("campus.club.quiz", null, "REQUEST", "CALENDAR_DAY"),
    quota("learning.lab.runs", null, "REQUEST")]),
];

const CREATOR: PublishedPlan[] = [
  plan("INSTRUCTOR_FREE", "CREATOR", "Giảng viên Cơ bản", "Công cụ giảng viên cơ bản với hạn mức AI nhỏ hằng tháng.", null, [off(ADVANCED), credits(CREDITS, 300),
    quota("assistant.instructor.credits", 300, "CREDIT"), quota("learning.instructor.subtitle.minutes", 50, "MINUTE"), limit("learning.instructor.subtitle.max-video-minutes", 15),
    quota("assistant.qna-drafts", 10, "REQUEST"), quota("assistant.grading-suggestions", 0, "REQUEST"), quota("assistant.course-checks", 0, "REQUEST"),
    off("learning.instructor.ai-slides"), limit("learning.instructor.ai-video.max-minutes", 0), off("learning.instructor.bulk-tools"), off("learning.instructor.analytics.advanced")]),
  plan("INSTRUCTOR_PRO", "CREATOR", "Giảng viên Pro", "Analytics, công cụ hàng loạt, phụ đề AI và trợ lý soạn bài nâng cao.", 299000, [on(ADVANCED), credits(CREDITS, 3000),
    quota("assistant.instructor.credits", 3000, "CREDIT"), quota("learning.instructor.subtitle.minutes", 300, "MINUTE"), limit("learning.instructor.subtitle.max-video-minutes", 60),
    quota("assistant.qna-drafts", 200, "REQUEST"), quota("assistant.grading-suggestions", 200, "REQUEST"), quota("assistant.course-checks", 30, "REQUEST"),
    off("learning.instructor.ai-slides"), on("learning.instructor.bulk-tools"), on("learning.instructor.analytics.advanced")]),
  plan("INSTRUCTOR_STUDIO", "CREATOR", "Giảng viên Studio", "Bộ công cụ creator đầy đủ với catalog và hạn mức AI lớn.", 599000, [on(CATALOG), on(ADVANCED), credits(CREDITS, 6000),
    quota("assistant.instructor.credits", 12000, "CREDIT"), quota("learning.instructor.subtitle.minutes", 1000, "MINUTE"), limit("learning.instructor.subtitle.max-video-minutes", 120),
    quota("assistant.qna-drafts", 1000, "REQUEST"), quota("assistant.grading-suggestions", 1000, "REQUEST"), quota("assistant.course-checks", 200, "REQUEST"),
    quota("learning.instructor.ai-video.minutes", 120, "MINUTE"), limit("learning.instructor.ai-video.max-minutes", 20), on("learning.instructor.ai-slides"),
    on("learning.instructor.bulk-tools"), on("learning.instructor.analytics.advanced"), on("studio.lab.environment.root")]),
];

const sub = (planCode: string, patch: Partial<SubscriptionResponse> = {}): SubscriptionResponse => ({
  subscriptionId: `sub-${planCode}`, planCode, billingStatus: "ACTIVE", accessStatus: "ACTIVE", currentPeriodEnd: "2026-11-28T00:00:00+07:00", cancelAtPeriodEnd: false, entitlementVersion: 3, ...patch,
});

/** Which plan the signed-in persona holds, from the flags; every user starts on the free plan. */
function mine(): SubscriptionResponse | null {
  if (previewProposal("plan-none")) return null;
  if (previewProposal("plan-ending")) return sub("LEARNER_PLUS", { billingStatus: "CANCELED", cancelAtPeriodEnd: true });
  if (previewProposal("plan-grace")) return sub("LEARNER_PLUS", { billingStatus: "GRACE", accessStatus: "GRACE" });
  if (previewProposal("plan-scheduled")) {
    return sub("LEARNER_MAX", { scheduledChange: { planCode: "LEARNER_PLUS", offerId: "LEARNER_PLUS-m", effectiveAt: "2027-01-17T00:00:00+07:00" } });
  }
  if (previewProposal("plus")) return sub("LEARNER_PLUS");
  return sub("LEARNER_FREE");
}

/** The instructor line's subscription of an instructor: the free creator plan, or Pro with the "creator-pro" flag. */
function creatorMine(): SubscriptionResponse {
  return previewProposal("creator-pro") ? sub("INSTRUCTOR_PRO", { currentPeriodEnd: "2026-11-12T00:00:00+07:00" }) : sub("INSTRUCTOR_FREE");
}

/** Gói đăng ký: the published plans of both lines, the persona's subscription and, on a paid plan, its credits. */
export function plansRoutes({ persona, state }: FixtureContext): FixtureRoute[] {
  const sale = !previewProposal("billing-off");
  const held = mine();
  const paid = held && held.planCode !== "LEARNER_FREE";
  // one pool: an instructor with the paid creator plan adds its 3000 to the learner plan's credits
  const pool = (paid ? 2000 : 300) + (persona === "instructor" && previewProposal("creator-pro") ? 3000 : 0);
  const usage: AssistantUsage = { limit: pool, used: paid ? 1240 : 212, unlimited: false, unit: "CREDIT", resetsAt: "2026-11-01T00:00:00+07:00" };
  return [
    {
      method: "GET",
      path: "/plans",
      reply: () =>
        state === "empty" ? ok([]) : state === "error" ? problem(500, "Preview error") : state === "loading" ? "never"
          : ok([...LEARNER, ...CREATOR].map((p) => ({ ...p, purchasable: p.offers[0].amount == null || sale }))),
    },
    { method: "GET", path: "/subscriptions/me", reply: () => ok(persona === "guest" ? null : held) },
    { method: "GET", path: "/subscriptions/me/creator", reply: () => ok(persona === "instructor" ? creatorMine() : null) },
    // the free plan's meter stays with the assistant fixture ("aiquota" spends it)
    ...(paid ? [{ method: "GET", path: "/assistant/usage", reply: () => ({ body: usage }) }] : []),
  ];
}

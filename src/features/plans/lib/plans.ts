import type { PlanFeature, PlanOffer, PublishedPlan, SubscriptionResponse } from "@/shared/types";

export type Cycle = "month" | "year";
export type PlanLine = "learner" | "creator";

export const LINE_CODE: Record<PlanLine, string> = { learner: "LEARNING", creator: "CREATOR" };

const INTERVAL: Record<Cycle, string> = { month: "MONTH", year: "YEAR" };

/** The offer of a cycle; a free plan has one offer without a price, which stands for every cycle. */
export function offerFor(plan: PublishedPlan, cycle: Cycle): PlanOffer | undefined {
  return plan.offers.find((o) => o.billingInterval === INTERVAL[cycle] && (o.intervalCount ?? 1) === 1) ?? (isFree(plan) ? plan.offers[0] : undefined);
}

export function isFree(plan: PublishedPlan) {
  return !plan.offers.some((o) => (o.amount ?? 0) > 0);
}

/** Price of a cycle in VND; 0 for a free plan, null when the plan has no offer for that cycle. */
export function priceOf(plan: PublishedPlan, cycle: Cycle): number | null {
  if (isFree(plan)) return 0;
  return offerFor(plan, cycle)?.amount ?? null;
}

/** The yearly price spread over twelve months. */
export function perMonth(plan: PublishedPlan): number | null {
  const year = priceOf(plan, "year");
  return year ? Math.round(year / 12) : null;
}

/** What paying yearly saves against twelve monthly payments (0 when either price is missing). */
export function yearlySaving(plan: PublishedPlan): number {
  const month = priceOf(plan, "month");
  const year = priceOf(plan, "year");
  return month && year ? Math.max(0, month * 12 - year) : 0;
}

/** The largest yearly saving against twelve monthly payments, in whole percent (0 when no plan saves). */
export function savingPercent(plans: PublishedPlan[]): number {
  return Math.max(0, ...plans.map((plan) => {
    const month = priceOf(plan, "month");
    return month ? Math.round((yearlySaving(plan) / (month * 12)) * 100) : 0;
  }));
}

/** True when the plan has an offer for the yearly cycle (the cycle switch is hidden otherwise). */
export function hasYearly(plans: PublishedPlan[]) {
  return plans.some((plan) => offerFor(plan, "year") && !isFree(plan));
}

export type PlanAction =
  | "current"
  | "register"
  | "signin"
  | "pending"
  | "scheduled"
  | "busy"
  | "closed"
  | "choose"
  | "switch"
  | "upgrade"
  | "downgrade"
  | "cancel";

export interface ActionContext {
  signedIn: boolean;
  /** The subscription in force, or null for none, ended or ineligible. */
  current: SubscriptionResponse | null;
  currentPlan?: PublishedPlan;
  /** A payment is being confirmed: every action waits. */
  pending: boolean;
  /** A command is in flight: every action waits. */
  busy: boolean;
}

/** What a plan's button does for this user. Going down to a free plan is a cancellation: the backend has no change-to-free command. */
export function actionFor(plan: PublishedPlan, ctx: ActionContext): PlanAction {
  if (!ctx.signedIn) return isFree(plan) ? "register" : "signin";
  if (ctx.current && ctx.current.planCode === plan.code) return "current";
  if (ctx.current?.scheduledChange?.planCode === plan.code) return "scheduled";
  if (ctx.busy) return "busy";
  if (ctx.pending) return "pending";
  if (!isFree(plan) && !plan.purchasable) return "closed";
  if (!ctx.current) return "choose";
  const now = ctx.currentPlan ? priceOf(ctx.currentPlan, "month") ?? 0 : 0;
  const target = priceOf(plan, "month") ?? 0;
  if (target < now) return isFree(plan) ? "cancel" : "downgrade";
  if (target === now) return "switch";
  return "upgrade";
}

/** The action of a plan in a cycle: a paid plan without an offer for that cycle cannot be bought in it. */
export function actionIn(plan: PublishedPlan, cycle: Cycle, ctx: ActionContext): PlanAction {
  const held = ctx.current?.planCode === plan.code;
  return !isFree(plan) && priceOf(plan, cycle) === null && !held && ctx.signedIn ? "closed" : actionFor(plan, ctx);
}

/** The plan the page puts forward: the one the catalog badges, else the cheapest paid plan. */
export function recommendedOf(plans: PublishedPlan[]): string | undefined {
  return (plans.find((plan) => plan.badge) ?? plans.find((plan) => !isFree(plan)))?.code;
}

/** A plan's finish: frosted glass when free, liquid glass for the featured plan, gold for the priciest paid one. */
export type PlanTier = "glass" | "liquid" | "metal";

export function tiersOf(plans: PublishedPlan[], featured: string | undefined): Record<string, PlanTier> {
  const priciest = plans.filter((plan) => !isFree(plan)).sort((a, b) => (priceOf(b, "month") ?? 0) - (priceOf(a, "month") ?? 0))[0]?.code;
  return Object.fromEntries(plans.map((plan) => [plan.code, plan.code === featured ? "liquid" : plan.code === priciest ? "metal" : "glass"]));
}

/** The monthly CozX credits a plan grants: one pool, spent while learning and in the Studio alike. */
export function creditsOf(plan: PublishedPlan): PlanFeature | undefined {
  return plan.features.find((f) => f.key === "assistant.credits" && f.valueType === "QUOTA" && f.enabled);
}

/** "Học viên Plus" → "Plus": where only the distinguishing words fit, e.g. a phone column head. */
export function shortName(name: string) {
  const words = name.split(" ");
  return words.length > 2 ? words.slice(2).join(" ") : words[words.length - 1];
}

/** Subscription states in which the user holds no usable plan: the page shows "Chưa có gói". */
export function holdsPlan(subscription: SubscriptionResponse | null | undefined): subscription is SubscriptionResponse {
  return Boolean(subscription) && subscription!.billingStatus !== "ENDED" && subscription!.billingStatus !== "INELIGIBLE";
}

const FEATURE_ORDER = [
  "learning.subscription-catalog.access",
  "learning.subscription-catalog.extended",
  "learning.offline-download",
  "learning.lab.runs",
  "learning.lab.environment-minutes",
  "recommendation.agent.advanced",
  "assistant.credits",
  "recommendation.agent.requests",
  "campus.zone.host",
  "campus.zone.capacity",
  "campus.lecture-hall",
  "campus.leaderboard",
  "campus.quiz.sessions",
  "campus.events.scheduled",
  "campus.club.create",
  "campus.club.capacity",
  "campus.club.lecture",
  "campus.club.private",
  "campus.club.quiz",
  "assistant.instructor.credits",
  "recommendation.instructor.authoring.requests",
  "learning.instructor.ai-slides",
  "learning.instructor.ai-video.minutes",
  "learning.instructor.ai-video.max-minutes",
  "learning.instructor.subtitle.minutes",
  "learning.instructor.subtitle.max-video-minutes",
  "assistant.qna-drafts",
  "assistant.grading-suggestions",
  "assistant.course-checks",
  "learning.instructor.bulk-tools",
  "learning.instructor.analytics.advanced",
  "studio.lab.environment.root",
  "studio.lab.test-machine-minutes",
];

/** The few features a plan card lists; the comparison table lists every labelled one. */
export const CARD_FEATURES: ReadonlySet<string> = new Set([
  "learning.subscription-catalog.access",
  "recommendation.agent.advanced",
  "assistant.credits",
  "learning.instructor.ai-video.minutes",
  "learning.instructor.ai-video.max-minutes",
  "learning.instructor.ai-slides",
]);

/** i18n key (under `plans:features.`) of the features the catalog is known to list; others are not shown. */
export const FEATURE_LABEL: Record<string, string> = {
  "learning.subscription-catalog.access": "catalogAccess",
  "learning.subscription-catalog.extended": "catalogExtended",
  "learning.offline-download": "offlineDownload",
  "learning.lab.runs": "labRuns",
  "learning.lab.environment-minutes": "labEnvMinutes",
  "recommendation.agent.advanced": "advancedAgent",
  "assistant.credits": "agentRequests",
  "recommendation.agent.requests": "agentAsks",
  "campus.zone.host": "campusZoneHost",
  "campus.zone.capacity": "campusZoneCapacity",
  "campus.lecture-hall": "campusLectureHall",
  "campus.leaderboard": "campusLeaderboard",
  "campus.quiz.sessions": "campusQuizSessions",
  "campus.events.scheduled": "campusEvents",
  "campus.club.create": "clubCreate",
  "campus.club.capacity": "clubCapacity",
  "campus.club.lecture": "clubLecture",
  "campus.club.private": "clubPrivate",
  "campus.club.quiz": "clubQuiz",
  "assistant.instructor.credits": "instructorCredits",
  "recommendation.instructor.authoring.requests": "authoringAsks",
  "learning.instructor.ai-slides": "aiSlides",
  "learning.instructor.ai-video.minutes": "aiVideoMinutes",
  "learning.instructor.ai-video.max-minutes": "aiVideoMax",
  "learning.instructor.subtitle.minutes": "subtitleMinutes",
  "learning.instructor.subtitle.max-video-minutes": "subtitleMax",
  "assistant.qna-drafts": "qnaDrafts",
  "assistant.grading-suggestions": "gradingSuggestions",
  "assistant.course-checks": "courseChecks",
  "learning.instructor.bulk-tools": "bulkTools",
  "learning.instructor.analytics.advanced": "advancedAnalytics",
  "studio.lab.environment.root": "labRoot",
  "studio.lab.test-machine-minutes": "testMachineMinutes",
};

/** The labelled feature keys across the plans, in their usual order; a key without a label would show raw, so it is left out. */
export function featureKeys(plans: PublishedPlan[]): string[] {
  const keys = [...new Set(plans.flatMap((plan) => plan.features.map((f) => f.key)))].filter((key) => key in FEATURE_LABEL);
  return keys.sort((a, b) => FEATURE_ORDER.indexOf(a) - FEATURE_ORDER.indexOf(b));
}

export function featureOf(plan: PublishedPlan, key: string): PlanFeature | undefined {
  return plan.features.find((f) => f.key === key);
}

const RETURN_KEY = "cinx.plans.checkout";

/** Remembered across the redirect to the payment page: the plan the user had, and the one they were buying. */
export function rememberCheckout(before: string | null, target: string) {
  try {
    sessionStorage.setItem(RETURN_KEY, JSON.stringify({ before, target, at: Date.now() }));
  } catch {
    // storage blocked: the page then waits for any plan change instead of a specific one
  }
}

export function readCheckout(): { before: string | null; target: string; at: number } | null {
  try {
    const raw = sessionStorage.getItem(RETURN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearCheckout() {
  try {
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    // nothing to clear
  }
}

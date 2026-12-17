import { previewProposal } from "@/shared/config/preview";
import type { AssistantUsage, PlanFeature, PublishedPlan, SubscriptionResponse } from "@/shared/types";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// flags: "plus" (the learner holds Học viên Plus), "plan-ending" (Plus, cancelled at the period end), "plan-grace"
// (Plus, renewal unpaid), "plan-scheduled" (Max, moving to Plus at the period end), "plan-none" (signed in, no plan in force), "billing-off" (paid plans not for sale)

const on = (key: string): PlanFeature => ({ key, valueType: "BOOLEAN", enabled: true });
const off = (key: string): PlanFeature => ({ key, valueType: "BOOLEAN", enabled: false });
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
  plan("LEARNER_FREE", "LEARNING", "Học viên Miễn phí", "Truy cập nền tảng cơ bản và hạn mức AI dùng thử hằng tháng.", null, [off(CATALOG), off(ADVANCED), credits(CREDITS, 300)]),
  plan("LEARNER_PLUS", "LEARNING", "Học viên Plus", "Catalog tiêu chuẩn và trợ lý AI nâng cao.", 99000, [on(CATALOG), on(ADVANCED), credits(CREDITS, 2000)]),
  plan("LEARNER_MAX", "LEARNING", "Học viên Max", "Catalog mở rộng, học offline và hạn mức AI cao hơn.", 199000, [on(CATALOG), on(ADVANCED), credits(CREDITS, 6000)]),
];

const CREATOR: PublishedPlan[] = [
  plan("INSTRUCTOR_FREE", "CREATOR", "Giảng viên Cơ bản", "Công cụ giảng viên cơ bản với hạn mức AI nhỏ hằng tháng.", null, [off(ADVANCED), credits(CREDITS, 300)]),
  plan("INSTRUCTOR_PRO", "CREATOR", "Giảng viên Pro", "Analytics, công cụ hàng loạt, phụ đề AI và trợ lý soạn bài nâng cao.", 299000, [on(ADVANCED), credits(CREDITS, 4000)]),
  plan("INSTRUCTOR_STUDIO", "CREATOR", "Giảng viên Studio", "Bộ công cụ creator đầy đủ với catalog và hạn mức AI lớn.", 599000, [on(CATALOG), on(ADVANCED), credits(CREDITS, 12000)]),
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

/** Gói đăng ký: the published plans of both lines, the persona's subscription and, on a paid plan, its credits. */
export function plansRoutes({ persona, state }: FixtureContext): FixtureRoute[] {
  const sale = !previewProposal("billing-off");
  const held = mine();
  const paid = held && held.planCode !== "LEARNER_FREE";
  const usage: AssistantUsage = { limit: paid ? 2000 : 300, used: paid ? 1240 : 212, unlimited: false, unit: "CREDIT", resetsAt: "2026-11-01T00:00:00+07:00" };
  return [
    {
      method: "GET",
      path: "/plans",
      reply: () =>
        state === "empty" ? ok([]) : state === "error" ? problem(500, "Preview error") : state === "loading" ? "never"
          : ok([...LEARNER, ...CREATOR].map((p) => ({ ...p, purchasable: p.offers[0].amount == null || sale }))),
    },
    { method: "GET", path: "/subscriptions/me", reply: () => ok(persona === "guest" ? null : held) },
    // the free plan's meter stays with the assistant fixture ("aiquota" spends it)
    ...(paid ? [{ method: "GET", path: "/assistant/usage", reply: () => ({ body: usage }) }] : []),
  ];
}

import { describe, expect, it } from "vitest";
import { actionFor } from "./plans";
import type { ActionContext } from "./plans";
import type { PublishedPlan, SubscriptionResponse } from "@/shared/types";

const plan = (code: string, amount: number, purchasable = true) =>
  ({ code, purchasable, offers: amount > 0 ? [{ billingInterval: "MONTH", intervalCount: 1, amount }] : [] }) as unknown as PublishedPlan;
const sub = (planCode: string, scheduled?: string) => ({ planCode, ...(scheduled ? { scheduledChange: { planCode: scheduled } } : {}) }) as unknown as SubscriptionResponse;
const ctx = (over: Partial<ActionContext>): ActionContext => ({ signedIn: true, current: null, pending: false, busy: false, ...over });

const FREE = plan("free", 0);
const PRO = plan("pro", 100_000);
const MAX = plan("max", 300_000);

describe("actionFor (TC-PLAN-01-02)", () => {
  it("TC-PLAN-01-02 a guest sees register on the free plan and sign in on a paid one", () => {
    expect(actionFor(FREE, ctx({ signedIn: false }))).toBe("register");
    expect(actionFor(PRO, ctx({ signedIn: false }))).toBe("signin");
  });
  it("TC-PLAN-01-02.1 the plan in force is current; the scheduled one is scheduled", () => {
    expect(actionFor(PRO, ctx({ current: sub("pro"), currentPlan: PRO }))).toBe("current");
    expect(actionFor(FREE, ctx({ current: sub("pro", "free"), currentPlan: PRO }))).toBe("scheduled");
  });
  it("TC-PLAN-01-02.2 a command in flight or a payment being confirmed makes every other action wait", () => {
    expect(actionFor(MAX, ctx({ current: sub("pro"), currentPlan: PRO, busy: true }))).toBe("busy");
    expect(actionFor(MAX, ctx({ current: sub("pro"), currentPlan: PRO, pending: true }))).toBe("pending");
  });
  it("TC-PLAN-01-02.3 a paid plan that cannot be bought is closed", () => {
    expect(actionFor(plan("old", 50_000, false), ctx({}))).toBe("closed");
  });
  it("TC-PLAN-01-02.4 going up is an upgrade, going down is a downgrade, and down to free is a cancellation", () => {
    expect(actionFor(MAX, ctx({ current: sub("pro"), currentPlan: PRO }))).toBe("upgrade");
    expect(actionFor(PRO, ctx({ current: sub("max"), currentPlan: MAX }))).toBe("downgrade");
    expect(actionFor(FREE, ctx({ current: sub("pro"), currentPlan: PRO }))).toBe("cancel");
  });
  it("TC-PLAN-07-01.1 a plan at the same monthly price is a switch, a dearer one an upgrade, a cheaper one a downgrade", () => {
    const SAME_PRICE = plan("pro-b", 100_000);
    expect(actionFor(SAME_PRICE, ctx({ current: sub("pro"), currentPlan: PRO }))).toBe("switch");
    expect(actionFor(MAX, ctx({ current: sub("pro"), currentPlan: PRO }))).toBe("upgrade");
    expect(actionFor(PRO, ctx({ current: sub("max"), currentPlan: MAX }))).toBe("downgrade");
  });
  it("TC-PLAN-01-02.5 with no subscription the user chooses", () => {
    expect(actionFor(PRO, ctx({}))).toBe("choose");
  });
});

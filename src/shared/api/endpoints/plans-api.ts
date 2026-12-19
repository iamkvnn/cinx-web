import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders } from "@/shared/api/idempotency";
import type { ApiResponse, CheckoutSessionResponse, PublishedPlan, SubscriptionResponse } from "@/shared/types";

export const PlanApi = {
  /** The published plans of a market in a locale; public. */
  list(locale: string, market = "VN"): Promise<ApiResponse<PublishedPlan[]>> {
    return apiClient.get("/api/v1/plans", { auth: false, params: { market, locale } });
  },
};

/** The two subscriptions an account can hold at once: `BASE` for the learner line, `CREATOR` for the instructor line. */
export type SubscriptionSlot = "BASE" | "CREATOR";

const slotQuery = (slot: SubscriptionSlot) => (slot === "CREATOR" ? "?slot=CREATOR" : "");

/** Each command takes the caller's own Idempotency-Key: one key per intent, the same key for a retry of it. */
export const SubscriptionApi = {
  /** `data` is null when the user has no subscription. */
  me(): Promise<ApiResponse<SubscriptionResponse | null>> {
    return apiClient.get("/api/v1/subscriptions/me");
  },
  /** The instructor line's subscription; `data` is null for an account without one. */
  creator(): Promise<ApiResponse<SubscriptionResponse | null>> {
    return apiClient.get("/api/v1/subscriptions/me/creator");
  },
  checkout(offerId: string, returnPath: string, key: string): Promise<ApiResponse<CheckoutSessionResponse>> {
    return apiClient.post("/api/v1/subscriptions/checkout-sessions", { offerId, returnPath }, { headers: idempotencyHeaders(key) });
  },
  /** `resumeIfCancelling` lets a change go through on a subscription that is set to end: the backend first un-cancels it. */
  change(offerId: string, key: string, resumeIfCancelling = false): Promise<ApiResponse<SubscriptionResponse>> {
    return apiClient.post("/api/v1/subscriptions/me/change", resumeIfCancelling ? { offerId, resumeIfCancelling } : { offerId }, { headers: idempotencyHeaders(key) });
  },
  cancel(key: string, slot: SubscriptionSlot = "BASE"): Promise<ApiResponse<null>> {
    return apiClient.post(`/api/v1/subscriptions/me/cancel${slotQuery(slot)}`, undefined, { headers: idempotencyHeaders(key) });
  },
  /** Drops the plan change that waits for the period end; the plan in force stays. */
  cancelScheduledChange(key: string, slot: SubscriptionSlot = "BASE"): Promise<ApiResponse<null>> {
    return apiClient.delete(`/api/v1/subscriptions/me/scheduled-change${slotQuery(slot)}`, { headers: idempotencyHeaders(key) });
  },
  resume(key: string, slot: SubscriptionSlot = "BASE"): Promise<ApiResponse<null>> {
    return apiClient.post(`/api/v1/subscriptions/me/resume${slotQuery(slot)}`, undefined, { headers: idempotencyHeaders(key) });
  },
};

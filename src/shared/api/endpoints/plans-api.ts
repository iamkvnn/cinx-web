import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders } from "@/shared/api/idempotency";
import type { ApiResponse, CheckoutSessionResponse, PublishedPlan, SubscriptionResponse } from "@/shared/types";

export const PlanApi = {
  /** The published plans of a market in a locale; public. */
  list(locale: string, market = "VN"): Promise<ApiResponse<PublishedPlan[]>> {
    return apiClient.get("/api/v1/plans", { auth: false, params: { market, locale } });
  },
};

/** Each command takes the caller's own Idempotency-Key: one key per intent, the same key for a retry of it. */
export const SubscriptionApi = {
  /** `data` is null when the user has no subscription. */
  me(): Promise<ApiResponse<SubscriptionResponse | null>> {
    return apiClient.get("/api/v1/subscriptions/me");
  },
  checkout(offerId: string, returnPath: string, key: string): Promise<ApiResponse<CheckoutSessionResponse>> {
    return apiClient.post("/api/v1/subscriptions/checkout-sessions", { offerId, returnPath }, { headers: idempotencyHeaders(key) });
  },
  /** `resumeIfCancelling` lets a change go through on a subscription that is set to end: the backend first un-cancels it. */
  change(offerId: string, key: string, resumeIfCancelling = false): Promise<ApiResponse<SubscriptionResponse>> {
    return apiClient.post("/api/v1/subscriptions/me/change", resumeIfCancelling ? { offerId, resumeIfCancelling } : { offerId }, { headers: idempotencyHeaders(key) });
  },
  cancel(key: string): Promise<ApiResponse<null>> {
    return apiClient.post("/api/v1/subscriptions/me/cancel", undefined, { headers: idempotencyHeaders(key) });
  },
  /** Drops the plan change that waits for the period end; the plan in force stays. */
  cancelScheduledChange(key: string): Promise<ApiResponse<null>> {
    return apiClient.delete("/api/v1/subscriptions/me/scheduled-change", { headers: idempotencyHeaders(key) });
  },
  resume(key: string): Promise<ApiResponse<null>> {
    return apiClient.post("/api/v1/subscriptions/me/resume", undefined, { headers: idempotencyHeaders(key) });
  },
};

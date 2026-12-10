import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders } from "@/shared/api/idempotency";
import type { ApiResponse } from "@/shared/types";
import type { ReviewAnswer, ReviewToday } from "@/shared/types/review";

/** Spaced review of the learner's own missed quiz questions; it never changes an official score. */
export const ReviewApi = {
  async today(options?: { signal?: AbortSignal }): Promise<ApiResponse<ReviewToday>> {
    return apiClient.get("/api/v1/learning/reviews/today", { signal: options?.signal });
  },

  /** `key` stays the same for a retry of the same answer, so a lost response is not counted twice. */
  async answer(reviewItemId: string, body: { userAnswer: string; elapsedSeconds: number }, key: string): Promise<ApiResponse<ReviewAnswer>> {
    return apiClient.post(`/api/v1/learning/reviews/${reviewItemId}/attempts`, body, { headers: idempotencyHeaders(key) });
  },
};

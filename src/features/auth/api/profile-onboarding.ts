import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders } from "@/shared/api/idempotency";
import type { ApiResponse, LearningProfileAnswers, UserDto } from "@/shared/types";

export type OnboardProfileRequest = {
  name: string;
  gender?: "MALE" | "FEMALE";
  phoneNumber?: string;
  bio?: string;
  cvFileKey?: string;
  /** Topics picked; sent on to recommendation as the preference event. */
  preferredCategoryIds?: string[];
  /** The published TERMS and PRIVACY policies the learner agreed to. */
  acceptedPolicyIds?: string[];
  /** The "Mục tiêu học" step; empty when skipped (P1-06). */
  learningProfile?: LearningProfileAnswers;
};

/** POST /api/v1/profiles/me/onboarding — creates the profile; the same token then reaches the rest of the API. */
export function onboardProfile(body: OnboardProfileRequest, idempotencyKey: string) {
  return apiClient.post<ApiResponse<UserDto>>("/api/v1/profiles/me/onboarding", body, {
    headers: idempotencyHeaders(idempotencyKey),
  });
}

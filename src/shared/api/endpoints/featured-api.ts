import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { DailyQuiz, FeaturedCourse, FeaturedPath, FeaturedPathDetail, FeaturedReview, PublicStats } from "@/shared/types/featured";

/** Public, unauthenticated content for the guest home (H4) and the catalog header (K3). */
export const FeaturedApi = {
  async getFeaturedPaths(): Promise<ApiResponse<FeaturedPath[]>> {
    return apiClient.get("/api/v1/learning/featured-paths", { auth: false });
  },

  /** 404 when the path is missing, inactive or has no published course. */
  async getFeaturedPath(id: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<FeaturedPathDetail>> {
    return apiClient.get(`/api/v1/learning/featured-paths/${encodeURIComponent(id)}`, { auth: false, signal: options?.signal });
  },

  async getFeaturedCourses(): Promise<ApiResponse<FeaturedCourse[]>> {
    return apiClient.get("/api/v1/courses/featured", { auth: false });
  },

  async getFeaturedReviews(): Promise<ApiResponse<FeaturedReview[]>> {
    return apiClient.get("/api/v1/community/reviews/featured", { auth: false });
  },

  async getPublicStats(): Promise<ApiResponse<PublicStats>> {
    return apiClient.get("/api/v1/courses/stats/public", { auth: false });
  },

  /** 404 when no question is configured; the hero then shows its built-in question. */
  async getDailyQuiz(): Promise<ApiResponse<DailyQuiz>> {
    return apiClient.get("/api/v1/assessments/daily-quiz", { auth: false });
  },
};

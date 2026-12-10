import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders } from "@/shared/api/idempotency";
import { CourseApi } from "./course-api";
import type { CourseResponse } from "@/shared/types";
import type {
  CourseSearchParams,
  CourseSearchResponse,
  MyRecommendations,
  RecommendationInteraction,
} from "@/shared/types/course-recommendation";

export const RecommendationApi = {
  /** The caller's slate. Every call stores a new slate server-side, so callers cache it for long. */
  getMine(topK: number, signal?: AbortSignal): Promise<MyRecommendations> {
    return apiClient.get("/api/v1/recommendations/me", { params: { top_k: topK }, auth: "optional", signal });
  },

  /** Hybrid course search; guests too. The token is sent when there is one, for the learner's own flags. */
  search(params: CourseSearchParams, signal?: AbortSignal): Promise<CourseSearchResponse> {
    return apiClient.get("/api/v1/recommendations/search", { params: { ...params }, auth: "optional", signal });
  },

  /** One signal about a recommended course; `key` is the Idempotency-Key, fresh per logical command. */
  recordInteraction(body: RecommendationInteraction, key?: string): Promise<unknown> {
    return apiClient.post("/api/v1/recommendations/interactions", body, { headers: idempotencyHeaders(key), auth: "optional" });
  },

  /** Recommended course ids for the caller (the user comes from the token). */
  getRecommendedCourseIds(params?: { top_k?: number }): Promise<{ userId: string; recommendations: { courseId: string }[] }> {
    return apiClient.get("/api/v1/recommendations/me", { params: params ?? { top_k: 10 } });
  },

  /** Recommended ids, then their full course records. Empty on any failure: recommendations are optional UI. */
  async getRecommendedCourses(topK: number = 10): Promise<CourseResponse[]> {
    try {
      const res = await RecommendationApi.getRecommendedCourseIds({ top_k: topK });
      const ids = (res.recommendations ?? []).map((item) => item.courseId).filter(Boolean);
      if (!ids.length) return [];
      const coursesRes = await CourseApi.getCoursesByIds(ids.join(","));
      return coursesRes.data ?? [];
    } catch (error) {
      console.error("Failed to fetch recommended courses:", error);
      return [];
    }
  },
};

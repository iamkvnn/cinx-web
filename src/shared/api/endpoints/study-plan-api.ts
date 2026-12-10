import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { ActivitySummary } from "@/shared/types/my-learning";
import type { DayOffResult, LastActivity, StudyPlan, StudyPlanPreview, StudyReminder, UpsertStudyPlan } from "@/shared/types/study-plan";

/** The learner's own study plan ("Tuần của tôi"); every call is for the signed-in user. */
export const StudyPlanApi = {
  /** 404 when the learner has no plan yet. `weekStart` is any day of the wanted week (ISO date). */
  async get(weekStart?: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<StudyPlan>> {
    return apiClient.get("/api/v1/learning/study-plan", { params: { weekStart }, signal: options?.signal });
  },

  async save(body: UpsertStudyPlan): Promise<ApiResponse<StudyPlan>> {
    return apiClient.put("/api/v1/learning/study-plan", body);
  },

  async preview(body: UpsertStudyPlan, options?: { signal?: AbortSignal }): Promise<ApiResponse<StudyPlanPreview>> {
    return apiClient.post("/api/v1/learning/study-plan/preview", body, { signal: options?.signal });
  },

  async addDayOff(date: string): Promise<ApiResponse<DayOffResult>> {
    return apiClient.post("/api/v1/learning/study-plan/days-off", { date });
  },

  async removeDayOff(date: string): Promise<ApiResponse<StudyPlan>> {
    return apiClient.delete(`/api/v1/learning/study-plan/days-off/${date}`);
  },

  /** "Học tiếp": 404 before the first lesson heartbeat. With `courseId`, only activity in that course counts. */
  async lastActivity(courseId?: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<LastActivity>> {
    return apiClient.get("/api/v1/learning/activity/last", { params: { courseId }, signal: options?.signal });
  },

  /** The daily study reminder: on at 19:00 until the learner switches it off; the hour is 8 to 20, Vietnam time. */
  async reminder(options?: { signal?: AbortSignal }): Promise<ApiResponse<StudyReminder>> {
    return apiClient.get("/api/v1/learning/study-reminder", { signal: options?.signal });
  },

  async saveReminder(body: StudyReminder): Promise<ApiResponse<StudyReminder>> {
    return apiClient.put("/api/v1/learning/study-reminder", body);
  },

  /** The learner's own study time: total, and each day of the current week. */
  async activitySummary(options?: { signal?: AbortSignal }): Promise<ApiResponse<ActivitySummary>> {
    return apiClient.get("/api/v1/learning/activity/summary", { signal: options?.signal });
  },
};

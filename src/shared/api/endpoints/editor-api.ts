import { apiClient } from "@/shared/api/client";
import type {
  ApiResponse,
  CourseImageResponse,
  CourseReadiness,
  CourseResponse,
  DraftChanges,
  ImageOrderRequest,
  PromoVideoRequest,
} from "@/shared/types";

// The instructor course editor's new endpoints (api-contract-editor.md). Hand-written, like the other studio clients.

type Signal = { signal?: AbortSignal };

export const CourseEditorApi = {
  /** § 1: UPD + EDITOR or above. The list the right rail shows and POST …/submit checks. */
  readiness(courseId: string, options?: Signal): Promise<ApiResponse<CourseReadiness>> {
    return apiClient.get(`/api/v1/courses/${courseId}/readiness`, { signal: options?.signal });
  },

  /** § 4: the draft against the published course, by stable id. Empty lists when there is no draft or no live version. */
  draftChanges(courseId: string, options?: Signal): Promise<ApiResponse<DraftChanges>> {
    return apiClient.get(`/api/v1/courses/${courseId}/draft/changes`, { signal: options?.signal });
  },

  /** § 2: replaces any existing intro video; live at once. */
  putPromoVideo(courseId: string, body: PromoVideoRequest): Promise<ApiResponse<CourseResponse>> {
    return apiClient.put(`/api/v1/courses/${courseId}/promo-video`, body);
  },

  removePromoVideo(courseId: string): Promise<ApiResponse<CourseResponse>> {
    return apiClient.delete(`/api/v1/courses/${courseId}/promo-video`);
  },

  /** § 3: `imageIds` must be exactly the course's image ids (400 BAD_REQUEST otherwise); the first is the cover. */
  orderImages(courseId: string, body: ImageOrderRequest): Promise<ApiResponse<CourseImageResponse[]>> {
    return apiClient.put(`/api/v1/courses/${courseId}/images/order`, body);
  },
};

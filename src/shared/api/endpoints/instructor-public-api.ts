import { apiClient } from "@/shared/api/client";
import type { ApiResponse, InstructorPublicResponse } from "@/shared/types";

/** The public page of a verified instructor. 404 for an unknown, unverified or terminated one. */
export const InstructorPublicApi = {
  getInstructor(instructorId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<InstructorPublicResponse>> {
    return apiClient.get(`/api/v1/instructors/${instructorId}`, { auth: false, signal: options?.signal });
  },
};

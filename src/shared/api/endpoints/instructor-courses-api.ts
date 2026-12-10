import { apiClient } from "@/shared/api/client";
import type {
  ApiResponse,
  CollaboratorResponse,
  CourseInvitation,
  CourseLearnerPage,
  CourseLearnerParams,
  CourseResponse,
  CourseRole,
  InstructorCourseListParams,
  InstructorCourseRow,
  InstructorLookup,
  InviteCollaboratorRequest,
  LessonReachResponse,
  PaginatedApiResponse,
  QuizSummary,
} from "@/shared/types";

// The instructor's Khoá học reads and the team endpoints (api-contract-courses.md). Hand-written, like the other
// studio clients.

type Signal = { signal?: AbortSignal };

export const InstructorCoursesApi = {
  /** §1: every course the caller owns or is an ACTIVE member of, any role. */
  list(params: InstructorCourseListParams, options?: Signal): Promise<PaginatedApiResponse<InstructorCourseRow>> {
    return apiClient.get("/api/v1/learning/instructor/courses", { params: { ...params }, signal: options?.signal });
  },

  /** §1b: 404 RESOURCE_NOT_FOUND when the course is missing or the caller is not a member. */
  get(courseId: string, options?: Signal): Promise<ApiResponse<InstructorCourseRow>> {
    return apiClient.get(`/api/v1/learning/instructor/courses/${courseId}`, { signal: options?.signal });
  },

  /** §3: MANAGER+. */
  learners(courseId: string, params: CourseLearnerParams, options?: Signal): Promise<ApiResponse<CourseLearnerPage>> {
    return apiClient.get(`/api/v1/learning/instructor/courses/${courseId}/learners`, { params: { ...params }, signal: options?.signal });
  },

  /** §4: MANAGER+. */
  lessonReach(courseId: string, options?: Signal): Promise<ApiResponse<LessonReachResponse>> {
    return apiClient.get(`/api/v1/learning/instructor/courses/${courseId}/lesson-reach`, { signal: options?.signal });
  },

  /** §5: MANAGER+. */
  quizzes(courseId: string, options?: Signal): Promise<ApiResponse<QuizSummary[]>> {
    return apiClient.get(`/api/v1/learning/instructor/courses/${courseId}/quizzes`, { signal: options?.signal });
  },
};

export const CourseLifecycleApi = {
  /** §7: MANAGER+, only a course in WAITING_APPROVAL (else 400 COURSE_NOT_IN_REVIEW). */
  withdraw(courseId: string): Promise<ApiResponse<CourseResponse>> {
    return apiClient.post(`/api/v1/courses/${courseId}/withdraw`);
  },

  /** §8: OWNER, a deletable draft only (else 409 COURSE_NOT_DELETABLE, detail HAS_LEARNERS | WAS_PUBLISHED | IN_REVIEW). 204. */
  async remove(courseId: string): Promise<void> {
    await apiClient.delete(`/api/v1/courses/${courseId}`);
  },
};

export const CourseCollaboratorApi = {
  /** Every membership row of the course (every status), oldest first. */
  list(courseId: string, options?: Signal): Promise<ApiResponse<CollaboratorResponse[]>> {
    return apiClient.get(`/api/v1/courses/${courseId}/collaborators`, { signal: options?.signal });
  },

  /** §6: OWNER; the email is trimmed and lower-cased on the server. 404 INSTRUCTOR_NOT_FOUND otherwise. */
  lookup(courseId: string, email: string, options?: Signal): Promise<ApiResponse<InstructorLookup>> {
    return apiClient.get(`/api/v1/courses/${courseId}/collaborators/lookup`, { params: { email }, signal: options?.signal });
  },

  invite(courseId: string, body: InviteCollaboratorRequest): Promise<ApiResponse<CollaboratorResponse>> {
    return apiClient.post(`/api/v1/courses/${courseId}/collaborators`, body);
  },

  updateRole(courseId: string, instructorId: string, role: Exclude<CourseRole, "OWNER">): Promise<ApiResponse<CollaboratorResponse>> {
    return apiClient.patch(`/api/v1/courses/${courseId}/collaborators/${instructorId}`, { role });
  },

  /** Removes an active member or cancels a pending invitation. */
  revoke(courseId: string, instructorId: string): Promise<ApiResponse<void>> {
    return apiClient.delete(`/api/v1/courses/${courseId}/collaborators/${instructorId}`);
  },

  transferOwnership(courseId: string, instructorId: string): Promise<ApiResponse<void>> {
    return apiClient.post(`/api/v1/courses/${courseId}/collaborators/${instructorId}/transfer-ownership`);
  },

  /** §2: the caller's PENDING invitations, newest first. */
  myInvitations(options?: Signal): Promise<ApiResponse<CourseInvitation[]>> {
    return apiClient.get("/api/v1/courses/collaborators/invitations", { signal: options?.signal });
  },

  accept(courseId: string): Promise<ApiResponse<CollaboratorResponse>> {
    return apiClient.post(`/api/v1/courses/${courseId}/collaborators/me/accept`);
  },

  decline(courseId: string): Promise<ApiResponse<CollaboratorResponse>> {
    return apiClient.post(`/api/v1/courses/${courseId}/collaborators/me/decline`);
  },
};

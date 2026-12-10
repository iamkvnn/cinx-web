import { apiClient } from "@/shared/api/client";
import type { ApiResponse, CheckEnrollmentStatus, CourseResponse, EnrolledCourse, EnrollmentResponse } from "@/shared/types";
import { CourseApi } from "./course-api";

/** Fetch course records for a list of ids, keyed by id. Missing or failed lookups are simply absent. */
export async function fetchCoursesById(courseIds: string[]): Promise<Map<string, CourseResponse>> {
  const ids = [...new Set(courseIds.filter(Boolean))];
  if (!ids.length) return new Map();
  const res = await CourseApi.getCoursesByIds(ids.join(","));
  return new Map((res.data ?? []).filter((c) => c.id).map((c) => [c.id as string, c]));
}

export const EnrollmentApi = {
  /** The caller's entitlements, newest first. No course data. */
  getEnrollments(): Promise<ApiResponse<EnrollmentResponse[]>> {
    return apiClient.get("/api/v1/enrollments");
  },

  /**
   * Enrollments joined with their courses — what the old paginated endpoint returned.
   * The backend list is not paginated, so `limit` only trims it client-side.
   */
  async getEnrolledCourses(limit?: number): Promise<EnrolledCourse[]> {
    const enrollments = (await EnrollmentApi.getEnrollments()).data ?? [];
    const sliced = limit ? enrollments.slice(0, limit) : enrollments;
    const courses = await fetchCoursesById(sliced.map((e) => e.courseId));
    return sliced.flatMap((e) => {
      const course = courses.get(e.courseId);
      return course ? [{ course, enrolledAt: e.grantedAt, enrollmentId: e.id }] : [];
    });
  },

  /**
   * One page of enrolled courses with the old endpoint's search and sort. The backend list
   * is unpaginated, so paging, the title search and the enrolledAt sort happen here.
   */
  async getEnrolledCoursesPage(params: { page: number; size: number; query?: string; sort?: string }) {
    const all = await EnrollmentApi.getEnrolledCourses();
    const q = params.query?.trim().toLowerCase();
    const filtered = q ? all.filter((e) => e.course.title?.toLowerCase().includes(q)) : all;
    const ascending = params.sort?.includes('"ASC"');
    const sorted = [...filtered].sort((a, b) =>
      ascending ? a.enrolledAt.localeCompare(b.enrolledAt) : b.enrolledAt.localeCompare(a.enrolledAt),
    );
    const start = (params.page - 1) * params.size;
    return { data: sorted.slice(start, start + params.size), total: sorted.length };
  },

  /** Replaces the removed POST /enrollments/check, answered from the caller's enrollment list. */
  async checkEnrollmentStatus(courseIds: string[]): Promise<CheckEnrollmentStatus[]> {
    const enrolled = new Set(((await EnrollmentApi.getEnrollments()).data ?? []).map((e) => e.courseId));
    return courseIds.map((courseId) => ({ courseId, isEnrolled: enrolled.has(courseId) }));
  },
};

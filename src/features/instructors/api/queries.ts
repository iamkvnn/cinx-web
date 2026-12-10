import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { InstructorPublicApi } from "@/shared/api/endpoints/instructor-public-api";
import { toApiError } from "@/shared/api/errors";
import { instructorCourseParams, type InstructorPageState } from "../lib/instructorUrl";

export const instructorKeys = {
  profile: (id: string) => ["instructors", id] as const,
  courses: (id: string, state: Pick<InstructorPageState, "page" | "sort" | "categoryId">) =>
    ["instructors", id, "courses", state.page, state.sort, state.categoryId ?? ""] as const,
};

/** Identity, figures and categories. A 404 is an answer (shown as "not found"), so it is not retried. */
export function useInstructorProfile(instructorId: string) {
  return useQuery({
    queryKey: instructorKeys.profile(instructorId),
    queryFn: async ({ signal }) => (await InstructorPublicApi.getInstructor(instructorId, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    staleTime: 5 * 60_000,
    enabled: Boolean(instructorId),
  });
}

/** The instructor's published courses; the previous page stays on screen while the next one loads. */
export function useInstructorCourses(instructorId: string, state: InstructorPageState, enabled: boolean) {
  return useQuery({
    queryKey: instructorKeys.courses(instructorId, state),
    queryFn: async ({ signal }) => CourseApi.getAllCourses(instructorCourseParams(instructorId, state), { signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    enabled: enabled && Boolean(instructorId),
  });
}

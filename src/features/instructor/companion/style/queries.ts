import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LessonStyleApi, type SaveLessonStyle } from "@/shared/api/endpoints/lesson-style-api";
import type { CourseRole } from "@/shared/types";

export const lessonStyleKey = (courseId: string) => ["lesson-style", courseId] as const;

/** Only the owner and a manager choose how the course looks (BR-AIS-04); an editor reads it. */
export const canChangeStyle = (role: CourseRole | undefined) => role === "OWNER" || role === "MANAGER";

/** The course's style with the object-key → URL map for its images: what every preview of the draft draws in. */
export function useCourseStyle(courseId: string, enabled = true) {
  return useQuery({
    queryKey: lessonStyleKey(courseId),
    queryFn: async ({ signal }) => (await LessonStyleApi.get(courseId, { signal })).data ?? null,
    staleTime: 30_000,
    retry: false,
    enabled: enabled && Boolean(courseId),
  });
}

/** Saves the course style; the answer is the new state, so every preview redraws at once. */
export function useSaveCourseStyle(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SaveLessonStyle) => (await LessonStyleApi.put(courseId, body)).data ?? null,
    onSuccess: (data) => {
      if (data) queryClient.setQueryData(lessonStyleKey(courseId), data);
      else void queryClient.invalidateQueries({ queryKey: lessonStyleKey(courseId) });
    },
  });
}

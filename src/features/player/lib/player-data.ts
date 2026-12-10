import { useQuery, useQueryClient } from "@tanstack/react-query";
import { chaptersOf, type JourneyChapter, type JourneyLesson } from "@/features/catalog/components/course/course-model";
import {
  ArticleLessonApi,
  AssignmentLessonApi,
  CourseApi,
  QuizLessonApi,
  VideoLessonApi,
} from "@/shared/api/endpoints/course-api";
import { AssignmentApi, CertificateApi, LearningProgressApi, VideoTrackingApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import { fetchLabView } from "./lab-data";
import type {
  ArticleLessonResponse,
  AssignmentLessonResponse,
  AssignmentSubmissionResponse,
  LearningItemProgressResponse,
  QuizLessonResponse,
  VideoLessonResponse,
} from "@/shared/types";

/** Query keys of the player; completions invalidate these only (not every query, as the old useRefresh did). */
export const playerKeys = {
  all: (courseId: string) => ["player", courseId] as const,
  progress: (courseId: string) => ["player", courseId, "progress"] as const,
  locks: (courseId: string) => ["player", courseId, "locks"] as const,
  lesson: (courseId: string, lessonId: string) => ["player", courseId, "lesson", lessonId] as const,
  notes: (courseId: string) => ["player", courseId, "notes"] as const,
};

async function orNullOn404<T>(load: () => Promise<{ data?: T }>) {
  try {
    return (await load()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

/** The course frame: course, published outline, my progress, locks and certificate. */
export function usePlayerCourse(courseId: string) {
  const course = useQuery({
    queryKey: ["player", courseId, "course"],
    queryFn: async ({ signal }) => (await CourseApi.getReadableCourseById(courseId, { signal })).data ?? null,
    retry: (count, error) => ![403, 404].includes(toApiError(error)?.status ?? 0) && count < 2,
  });
  const curriculum = useQuery({
    queryKey: ["player", courseId, "curriculum"],
    queryFn: async () => (await CourseApi.getReadableCurriculum(courseId)).data ?? null,
    enabled: course.isSuccess,
  });
  const progress = useQuery({
    queryKey: playerKeys.progress(courseId),
    queryFn: async () => {
      const [summary, items] = await Promise.all([
        orNullOn404(() => LearningProgressApi.getMyCourseProgress(courseId)),
        LearningProgressApi.getLearningItemProgressByCourseId(courseId).then((r) => r.data ?? []).catch(() => [] as LearningItemProgressResponse[]),
      ]);
      return { summary, items: new Map(items.filter((i) => i.itemId).map((i) => [i.itemId!, i])) };
    },
    enabled: course.isSuccess,
  });
  const locks = useQuery({
    queryKey: playerKeys.locks(courseId),
    queryFn: async ({ signal }) => (await LearningProgressApi.getLocks(courseId, { signal })).data?.locks ?? {},
    enabled: course.isSuccess,
    retry: false,
  });
  const certificate = useQuery({
    queryKey: ["player", courseId, "certificate"],
    queryFn: () => orNullOn404(() => CertificateApi.getMyCertificate(courseId)),
    enabled: Boolean(course.data?.hasCertificate),
    retry: false,
  });
  return { course, curriculum, progress, locks, certificate };
}

export interface PlayerOutline {
  chapters: JourneyChapter[];
  lessons: JourneyLesson[];
  completed: Set<string>;
  items: Map<string, LearningItemProgressResponse>;
  /** lesson id → prerequisite ids still missing */
  locks: Map<string, string[]>;
}

export function outlineOf(
  curriculum: Parameters<typeof chaptersOf>[0],
  items: Map<string, LearningItemProgressResponse> | undefined,
  locks: Record<string, string[]> | undefined,
): PlayerOutline {
  const chapters = chaptersOf(curriculum);
  const all = items ?? new Map();
  return {
    chapters,
    lessons: chapters.flatMap((c) => c.lessons),
    completed: new Set([...all.values()].filter((i) => i.isCompleted && i.itemId).map((i) => i.itemId!)),
    items: all,
    locks: new Map(Object.entries(locks ?? {})),
  };
}

export type LessonContent =
  | { kind: "VIDEO"; video: VideoLessonResponse | null; resumeSeconds: number | null }
  | { kind: "ARTICLE"; article: ArticleLessonResponse | null }
  | { kind: "QUIZ"; quiz: QuizLessonResponse | null }
  | { kind: "ASSIGNMENT"; assignment: AssignmentLessonResponse | null; submission: AssignmentSubmissionResponse | null }
  /** The lab screen loads its own view; this only asks once so a lock answer (403) becomes LOCKED. */
  | { kind: "LAB" }
  | { kind: "LOCKED"; missing: string[] };

/** 403 LESSON_LOCKED carries the prerequisites still missing (backend PrerequisiteService). */
export function lockedBy(error: unknown): string[] | null {
  const apiError = toApiError(error);
  if (apiError?.status !== 403 || apiError.code !== "LESSON_LOCKED") return null;
  const ids = (apiError.body as { missingPrerequisiteIds?: unknown }).missingPrerequisiteIds;
  return Array.isArray(ids) ? ids.map(String) : [];
}

/** One lesson's content by type; a lock answer becomes the LOCKED variant, not an error. */
export function useLessonContent(courseId: string, lesson: JourneyLesson | undefined) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: playerKeys.lesson(courseId, lesson?.id ?? ""),
    enabled: Boolean(lesson),
    queryFn: async (): Promise<LessonContent> => {
      const target = lesson!;
      try {
        if (target.kind === "ARTICLE") {
          return { kind: "ARTICLE", article: (await ArticleLessonApi.getArticleByLessonId(courseId, target.id)).data ?? null };
        }
        if (target.kind === "QUIZ") {
          return { kind: "QUIZ", quiz: (await QuizLessonApi.getQuizByLessonId(courseId, target.id)).data ?? null };
        }
        if (target.kind === "LAB") {
          await fetchLabView(qc, target.id);
          return { kind: "LAB" };
        }
        if (target.kind === "ASSIGNMENT") {
          const assignment = (await AssignmentLessonApi.getAssigmentByLessonId(courseId, target.id)).data ?? null;
          const submission = await orNullOn404(() => AssignmentApi.getAssignmentSubmission({ assignmentId: target.id }));
          return { kind: "ASSIGNMENT", assignment, submission };
        }
        const video = (await VideoLessonApi.getVideoByLessonId(courseId, target.id)).data ?? null;
        const history = await orNullOn404(() => VideoTrackingApi.getVideoLessonTrackingHistory(courseId, target.id)).catch(() => null);
        return { kind: "VIDEO", video, resumeSeconds: history?.currentPosition ?? null };
      } catch (error) {
        const missing = lockedBy(error);
        if (missing) return { kind: "LOCKED", missing };
        throw error;
      }
    },
    retry: (count, error) => !lockedBy(error) && count < 1,
  });
}

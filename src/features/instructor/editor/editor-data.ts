import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { CourseApi, VideoLessonApi, VideoQuestionApi } from "@/shared/api/endpoints/course-api";
import { CourseEditorApi } from "@/shared/api/endpoints/editor-api";
import { toApiError } from "@/shared/api/errors";
import type { CourseResponse, InstructorCourseRow, VideoLessonResponse } from "@/shared/types";
import { studioKeys } from "../lib/studio-keys";
import type { FlatLesson } from "./editor-model";

/** A 404 on a lesson's content read means "nothing uploaded yet", not an error. */
export async function orNull404<T>(load: () => Promise<{ data?: T }>): Promise<T | null> {
  try {
    return (await load()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

export interface EditorDraft {
  course: CourseResponse;
  /** true: the course is live with no draft yet, so this is the published copy shown as read data until the first edit */
  published: boolean;
}

/** The draft course; only a live course with no draft yet (404) falls back to the published copy, for reading. */
export function useEditorDraft(courseId: string, row: InstructorCourseRow | undefined) {
  return useQuery({
    queryKey: studioKeys.editorDraft(courseId),
    queryFn: async (): Promise<EditorDraft> => {
      try {
        const res = await CourseApi.getEditableCourseDraft(courseId);
        if (!res.data) throw new Error("Empty draft response");
        return { course: res.data, published: false };
      } catch (error) {
        if (toApiError(error)?.status === 404 && row?.lifecycle === "LIVE") {
          const res = await CourseApi.getReadableCourseById(courseId);
          if (res.data) return { course: res.data, published: true };
        }
        throw error;
      }
    },
    staleTime: 30_000,
    retry: false,
    enabled: Boolean(row),
  });
}

export function curriculumOptions(courseId: string, published: boolean) {
  return {
    queryKey: studioKeys.editorCurriculum(courseId, published),
    queryFn: async () => ((published ? await CourseApi.getReadableCurriculum(courseId) : await CourseApi.getEditableDraftCurriculum(courseId)).data ?? { courseId, sections: [] }),
  };
}

/** The draft's sections and lessons (or the published ones while there is no draft). */
export function useEditorCurriculum(courseId: string, published: boolean | undefined) {
  return useQuery({
    ...curriculumOptions(courseId, Boolean(published)),
    enabled: published !== undefined,
    // the first edit of a live course makes a draft and switches the key: keep the tree on screen meanwhile
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  });
}

/** The server's list of what blocks a submit; refetched after every save. */
export function useReadiness(courseId: string) {
  return useQuery({
    queryKey: studioKeys.editorReadiness(courseId),
    queryFn: async ({ signal }) => (await CourseEditorApi.readiness(courseId, { signal })).data ?? null,
    staleTime: 10_000,
    retry: false,
    enabled: Boolean(courseId),
  });
}

/** "Xem thay đổi": loaded when the dialog opens, never cached for long. */
export function useDraftChanges(courseId: string, enabled: boolean) {
  return useQuery({
    queryKey: studioKeys.editorChanges(courseId),
    queryFn: async ({ signal }) => (await CourseEditorApi.draftChanges(courseId, { signal })).data ?? null,
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

/** One video lesson's content (null while none is uploaded); the editor and the duration share this key. */
export function videoOptions(courseId: string, lessonId: string) {
  return {
    queryKey: studioKeys.editorVideo(courseId, lessonId),
    queryFn: ({ signal }: { signal: AbortSignal }): Promise<VideoLessonResponse | null> => orNull404(() => VideoLessonApi.getVideoByLessonId(courseId, lessonId, { signal })),
    staleTime: 5 * 60_000,
    retry: false,
  };
}

/** A video lesson's in-video questions: the list below the player and the markers on it share this query. */
export function useVideoQuestions(courseId: string, lessonId: string, enabled: boolean) {
  return useQuery({
    queryKey: studioKeys.editorVideoQuestions(courseId, lessonId),
    queryFn: async () => (await VideoQuestionApi.getQuestionsByLessonId(courseId, lessonId)).data ?? [],
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export interface VideoSeconds {
  seconds: Map<string, number>;
  /** videos that have a file */
  withFile: number;
  /** every video lesson has answered without error: the computed duration can be trusted and saved */
  ok: boolean;
}

/**
 * Video lengths for the computed duration. They come with the curriculum; a video whose own query is in the cache
 * (the lesson open in the editor) answers with that fresher length. Nothing is fetched here.
 */
export function useVideoSeconds(courseId: string, lessons: FlatLesson[]): VideoSeconds {
  const videos = lessons.filter((l) => l.type === "VIDEO");
  return useQueries({
    queries: videos.map((l) => ({ ...videoOptions(courseId, l.id), enabled: false })),
    combine: (results) => {
      const seconds = new Map<string, number>();
      let withFile = 0;
      results.forEach((r, i) => {
        const length = r.data ? r.data.duration : videos[i].videoSeconds;
        if (length) seconds.set(videos[i].id, length);
        if (r.data || videos[i].videoSeconds != null) withFile += 1;
      });
      return { seconds, withFile, ok: true };
    },
  });
}

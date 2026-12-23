import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { serverTime } from "@/shared/lib/server-date";
import type { CourseCurriculumResponse, InstructorCourseRow } from "@/shared/types";
import { useReviewNotesWhen } from "../courses/courses-data";
import { studioKeys } from "../lib/studio-keys";
import { EditorContext, type EditorContextValue } from "./editor-context";
import { useReadiness, curriculumOptions, type EditorDraft } from "./editor-data";
import { flattenLessons, parseSelection, type EditorPageKey } from "./editor-model";
import { EditorShell } from "./EditorShell";
import { useSaveTracker } from "./lib/save-tracker";
import { ToastStore } from "./lib/toast-store";
import { UploadStore } from "./lib/upload-store";

interface EditorWorkspaceProps {
  row: InstructorCourseRow;
  draft: EditorDraft;
  curriculum: CourseCurriculumResponse;
}

/** Builds the shared editor context: stores that live while the editor is open, readiness, notes and the URL selection. */
export function EditorWorkspace({ row, draft, curriculum }: EditorWorkspaceProps) {
  const courseId = row.id;
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [uploads] = useState(() => new UploadStore());
  const [toasts] = useState(() => new ToastStore());
  const readinessTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const timer = readinessTimer;
    return () => {
      window.clearTimeout(timer.current);
      uploads.dispose();
    };
  }, [uploads]);

  // each successful save asks the server for the list again, once the saves of the moment have settled
  const refreshReadiness = useCallback(() => {
    window.clearTimeout(readinessTimer.current);
    readinessTimer.current = window.setTimeout(() => void qc.invalidateQueries({ queryKey: studioKeys.editorReadiness(courseId) }), 300);
  }, [qc, courseId]);
  const tracker = useSaveTracker(draft.course.updatedAt ? serverTime(draft.course.updatedAt) : null, refreshReadiness);

  const readiness = useReadiness(courseId);
  const notes = useReviewNotesWhen(courseId, row.lifecycle === "NEEDS_FIX");
  const lessons = useMemo(() => flattenLessons(curriculum), [curriculum]);
  const selection = parseSelection(params);

  const go = useCallback(
    (patch: Record<string, string | null>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const key of ["page", "lesson", "t"]) next.delete(key);
          for (const [key, value] of Object.entries(patch)) if (value) next.set(key, value);
          return next;
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  );
  const openPage = useCallback((page: EditorPageKey) => go({ page }), [go]);
  const openLesson = useCallback((lessonId: string, second: number | null = null) => go({ lesson: lessonId, t: second === null ? null : String(second) }), [go]);
  const clearSelection = useCallback(() => go({}), [go]);

  const refreshCourse = useCallback(
    async () => void (await Promise.all([qc.invalidateQueries({ queryKey: studioKeys.editorDraft(courseId) }), qc.invalidateQueries({ queryKey: studioKeys.course(courseId) })])),
    [qc, courseId],
  );

  const refreshCurriculum = useCallback(async () => {
    // the first edit of a live course makes its draft: read that before the tree, or the published names come back
    if (draft.published) {
      await refreshCourse();
      if (qc.getQueryData<EditorDraft>(studioKeys.editorDraft(courseId))?.published === false) {
        // fetched, not only invalidated: a caller reads the new tree right after, and the list shows the new draft
        await Promise.all([qc.fetchQuery({ ...curriculumOptions(courseId, false), staleTime: 0 }), qc.invalidateQueries({ queryKey: studioKeys.coursesAll })]);
        return;
      }
    }
    await qc.invalidateQueries({ queryKey: [...studioKeys.editor(courseId), "curriculum"] });
  }, [qc, courseId, draft.published, refreshCourse]);

  const value = useMemo<EditorContextValue>(
    () => ({
      courseId,
      row,
      course: draft.course,
      published: draft.published,
      curriculum,
      lessons,
      locked: row.lifecycle === "IN_REVIEW" || row.lifecycle === "ARCHIVED",
      canSubmit: row.myRole === "OWNER" || row.myRole === "MANAGER",
      readiness: readiness.data,
      readinessError: readiness.isError,
      notes: (notes.data?.notes ?? []).filter((n) => n.status !== "DRAFT"),
      tracker,
      uploads,
      toasts,
      selection,
      openPage,
      openLesson,
      clearSelection,
      refreshCurriculum: async () => void (await refreshCurriculum()),
      refreshCourse,
      refreshReadiness,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `selection` is a new object each render; `params` stands in
    [courseId, row, draft, curriculum, lessons, readiness.data, readiness.isError, notes.data, tracker, uploads, toasts, params, openPage, openLesson, clearSelection, refreshCurriculum, refreshCourse, refreshReadiness],
  );

  return (
    <EditorContext value={value}>
      <EditorShell readinessLoading={readiness.isPending} onRetryReadiness={() => void readiness.refetch()} reason={notes.data?.reason ?? null} />
    </EditorContext>
  );
}

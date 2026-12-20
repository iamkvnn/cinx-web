import { useCallback, useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useToastStore } from "@/shared/stores/toast-store";
import { useInstructorCourse } from "../courses/courses-data";
import { useEditorCurriculum, useEditorDraft, useReadiness } from "../editor/editor-data";
import { editorPath, flattenLessons, parseSelection } from "../editor/editor-model";
import { studioKeys } from "../lib/studio-keys";

/**
 * What CozX's cards need to know about a course, read from queries by id so they work on every course page and not only
 * inside the editor: its lessons and readiness, the lesson open in the editor, and the way to open one.
 */
export function useCompanionCourse(courseId: string) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const row = useInstructorCourse(courseId).data ?? undefined;
  const draft = useEditorDraft(courseId, row);
  const curriculum = useEditorCurriculum(courseId, draft.data?.published);
  const readiness = useReadiness(courseId).data;
  const lessons = useMemo(() => flattenLessons(curriculum.data), [curriculum.data]);
  const inEditor = pathname.endsWith("/edit");
  const selection = inEditor ? parseSelection(params) : null;

  const openLesson = useCallback(
    (lessonId: string, second: number | null = null) =>
      void navigate(editorPath(courseId, { kind: "lesson", lessonId, second }), inEditor ? { replace: true, preventScrollReset: true } : undefined),
    [navigate, courseId, inEditor],
  );
  const toast = useCallback((text: string, tone: "info" | "error" = "info") => void useToastStore.getState().addToast(text, tone === "error" ? "error" : "info"), []);
  const refreshCurriculum = useCallback(() => qc.invalidateQueries({ queryKey: [...studioKeys.editor(courseId), "curriculum"] }), [qc, courseId]);
  const refreshReadiness = useCallback(() => void qc.invalidateQueries({ queryKey: studioKeys.editorReadiness(courseId) }), [qc, courseId]);

  return { lessons, readiness, row, selection, openLesson, toast, refreshCurriculum, refreshReadiness };
}

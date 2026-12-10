import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { CourseLifecycleApi } from "@/shared/api/endpoints/instructor-courses-api";
import { toApiError } from "@/shared/api/errors";
import { useCoursesRefresh } from "../../courses/courses-data";
import { studioKeys } from "../../lib/studio-keys";
import { errorText } from "../editor-context";
import type { ToastStore } from "./toast-store";

/** Submit, withdraw and unarchive, each followed by a refresh of the row, draft, readiness and notes. */
export function useLifecycleActions(courseId: string, toasts: ToastStore) {
  const { t } = useTranslation("studio");
  const qc = useQueryClient();
  const refreshRow = useCoursesRefresh();

  const refreshAll = useCallback(
    () =>
      Promise.all([
        refreshRow(courseId),
        qc.invalidateQueries({ queryKey: studioKeys.editor(courseId) }),
        qc.invalidateQueries({ queryKey: studioKeys.reviewNotes(courseId) }),
      ]),
    [refreshRow, qc, courseId],
  );

  const submit = useCallback(async () => {
    try {
      await CourseApi.submitCourse(courseId);
      await refreshAll();
    } catch (error) {
      const e = toApiError(error);
      // 400 COURSE_NOT_READY: the rail shows the problems, the toast says why the dialog closed
      const problems = e?.code === "COURSE_NOT_READY" ? (e.body.errors ?? []).map((x) => x.message).filter(Boolean).slice(0, 3).join(" · ") : "";
      toasts.push({ text: problems ? `${errorText(error, t)} · ${problems}` : errorText(error, t), tone: "error", duration: 8000 });
      await qc.invalidateQueries({ queryKey: studioKeys.editorReadiness(courseId) });
    }
  }, [courseId, refreshAll, toasts, t, qc]);

  const withdraw = useCallback(async () => {
    try {
      await CourseLifecycleApi.withdraw(courseId);
      await refreshAll();
    } catch (error) {
      toasts.push({ text: errorText(error, t), tone: "error" });
    }
  }, [courseId, refreshAll, toasts, t]);

  const unarchive = useCallback(async () => {
    try {
      await CourseApi.unarchiveCourse(courseId);
      await refreshAll();
    } catch (error) {
      toasts.push({ text: errorText(error, t), tone: "error" });
    }
  }, [courseId, refreshAll, toasts, t]);

  return { submit, withdraw, unarchive, refreshAll };
}

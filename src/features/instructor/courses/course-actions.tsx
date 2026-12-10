import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { CourseLifecycleApi } from "@/shared/api/endpoints/instructor-courses-api";
import type { InstructorCourseRow } from "@/shared/types";
import { useToastStore } from "@/shared/stores/toast-store";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { useCoursesRefresh } from "./courses-data";
import { DeleteCourseDialog } from "./DeleteCourseDialog";

/** The lifecycle actions of the ⋯ menu, the status card and Cài đặt. */
export type LifecycleAction = "submit" | "withdraw" | "archive" | "unarchive" | "delete";

type Confirming = { action: Exclude<LifecycleAction, "submit">; course: InstructorCourseRow };

/**
 * Runs a lifecycle action with its confirmation (ui-spec § Interaction flows): submit at once, withdraw / archive /
 * restore behind a StudioDialog, delete behind the delete-forever dialog. Render `dialogs` once in the page.
 */
export function useCourseActions(options: { onDeleted?: (course: InstructorCourseRow) => void } = {}) {
  const { t } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const refresh = useCoursesRefresh();
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);

  /** 403 → no permission (archive says owner only); a 400 with a server reason → that reason; else the generic line. */
  function fail(error: unknown, action: LifecycleAction) {
    const e = toApiError(error);
    if (e?.status === 403) addToast(t(action === "archive" || action === "unarchive" ? "courses.actions.ownerOnlyArchive" : "courses.actions.forbidden"), "error");
    else if (e?.status === 400 && e.body.detail) addToast(e.body.detail, "error");
    else addToast(t("courses.actions.failed"), "error");
  }

  async function submit(course: InstructorCourseRow) {
    if (submitting) return;
    setSubmitting(course.id);
    try {
      await CourseApi.submitCourse(course.id);
      addToast(t("courses.actions.submitted"), "success");
    } catch (error) {
      fail(error, "submit");
    } finally {
      setSubmitting(null);
      void refresh(course.id);
    }
  }

  async function withdraw(course: InstructorCourseRow) {
    try {
      await CourseLifecycleApi.withdraw(course.id);
      addToast(t("courses.actions.withdrawn"), "success");
    } catch (error) {
      const e = toApiError(error);
      if (e?.status === 400 && e.code === "COURSE_NOT_IN_REVIEW") addToast(t("courses.actions.notInReview"), "info");
      else {
        fail(error, "withdraw");
        throw error;
      }
    } finally {
      void refresh(course.id);
    }
  }

  async function archive(course: InstructorCourseRow, restore: boolean) {
    try {
      if (restore) await CourseApi.unarchiveCourse(course.id);
      else await CourseApi.archiveCourse(course.id);
      addToast(restore ? t("courses.actions.unarchived") : t("courses.bulk.archived", { n: 1, count: 1 }), "success");
    } catch (error) {
      fail(error, restore ? "unarchive" : "archive");
      throw error;
    } finally {
      void refresh(course.id);
    }
  }

  function start(action: LifecycleAction, course: InstructorCourseRow) {
    if (action === "submit") void submit(course);
    else setConfirming({ action, course });
  }

  const close = () => setConfirming(null);
  let dialogs = null;
  if (confirming?.action === "delete") {
    dialogs = (
      <DeleteCourseDialog
        course={confirming.course}
        onClose={close}
        onDeleted={(course) => {
          void refresh();
          options.onDeleted?.(course);
        }}
      />
    );
  } else if (confirming?.action === "withdraw") {
    dialogs = (
      <ConfirmDialog title={t("courses.actions.withdrawTitle")} confirmLabel={t("courses.actions.withdrawConfirm")} onConfirm={() => withdraw(confirming.course)} onClose={close}>
        <p className="m-0">{t("courses.actions.withdrawText")}</p>
      </ConfirmDialog>
    );
  } else if (confirming?.action === "archive" || confirming?.action === "unarchive") {
    const restore = confirming.action === "unarchive";
    dialogs = (
      <ConfirmDialog
        title={t(restore ? "courses.actions.unarchiveTitle" : "courses.actions.archiveTitle", { title: confirming.course.title })}
        confirmLabel={t(restore ? "courses.actions.unarchiveConfirm" : "courses.actions.archiveConfirm")}
        onConfirm={() => archive(confirming.course, restore)}
        onClose={close}
      >
        <p className="m-0">{t(restore ? "course.settings.unarchiveText" : "course.settings.archiveText")}</p>
      </ConfirmDialog>
    );
  }

  return { start, dialogs, submitting };
}

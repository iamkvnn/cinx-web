import { useId, useState } from "react";
import { BookOpen, LoaderCircle, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { CourseLifecycleApi } from "@/shared/api/endpoints/instructor-courses-api";
import type { InstructorCourseRow } from "@/shared/types";
import { useToastStore } from "@/shared/stores/toast-store";
import { agoLabel } from "../lib/studio-format";
import { useNow } from "../lib/use-now";
import { btn } from "../ui/classes";
import { StudioDialog } from "../ui/StudioDialog";
import { lessonsLabel } from "./course-format";

interface DeleteCourseDialogProps {
  course: InstructorCourseRow;
  onClose: () => void;
  /** after the 204 */
  onDeleted: (course: InstructorCourseRow) => void;
}

const REFUSED = ["HAS_LEARNERS", "IN_REVIEW", "WAS_PUBLISHED"] as const;

/**
 * "Xoá vĩnh viễn" (ky-courses ?del): names the course, says what goes, and needs the tick before the danger button
 * works. 409 COURSE_NOT_DELETABLE keeps the dialog open with the mapped reason; other failures toast.
 */
export function DeleteCourseDialog({ course, onClose, onDeleted }: DeleteCourseDialogProps) {
  const { t } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const now = useNow();
  const tickId = useId();
  const [ticked, setTicked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  async function remove() {
    if (!ticked || deleting) return;
    setDeleting(true);
    setRefused(null);
    try {
      await CourseLifecycleApi.remove(course.id);
      addToast(t("courses.del.done", { title: course.title }), "success");
      onDeleted(course);
      onClose();
    } catch (error) {
      setDeleting(false);
      const e = toApiError(error);
      const detail = e?.body.detail;
      if (e?.status === 409 && e.code === "COURSE_NOT_DELETABLE") {
        const reason = REFUSED.find((r) => r === detail) ?? "WAS_PUBLISHED";
        setRefused(t(`courses.del.refused.${reason}`));
      } else if (e?.status === 403) {
        addToast(t("courses.actions.forbidden"), "error");
      } else {
        addToast(t("courses.del.failed"), "error");
      }
    }
  }

  return (
    <StudioDialog
      title={t("courses.del.title")}
      closeLabel={t("common.close")}
      onClose={() => (deleting ? undefined : onClose())}
      className="w-[520px]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={deleting} className={btn("ghost")}>{t("common.cancel")}</button>
          <button
            type="button"
            onClick={() => void remove()}
            aria-disabled={!ticked || deleting}
            disabled={deleting}
            aria-busy={deleting}
            className={btn("badSolid", "md", !ticked ? "cursor-not-allowed opacity-45" : undefined)}
          >
            {deleting ? <LoaderCircle aria-hidden className="animate-spin" /> : <Trash2 aria-hidden />}
            {deleting ? t("courses.del.deleting") : t("courses.del.confirm")}
          </button>
        </>
      }
    >
      <div className="grid gap-3 px-5 py-4 text-[13.5px] font-medium leading-relaxed text-fg-muted">
        <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 rounded-[10px] bg-canvas p-2.5">
          {course.thumbnailUrl ? (
            <img src={course.thumbnailUrl} alt="" className="h-[54px] w-24 rounded-md object-cover" />
          ) : (
            <span aria-hidden className="grid h-[54px] w-24 place-items-center rounded-md bg-soft text-fg-subtle [&_svg]:size-5"><BookOpen /></span>
          )}
          <span className="min-w-0">
            <b className="block truncate font-bold text-fg">{course.title}</b>
            <small className="text-xs text-fg-subtle">
              {t("courses.del.meta", { status: t(`courses.lifecycle.${course.lifecycle}`), lessons: lessonsLabel(course, t), when: agoLabel(course.updatedAt, now, t) })}
            </small>
          </span>
        </div>
        <p className="m-0">{t("courses.del.text")}</p>
        {refused ? <p role="alert" className="m-0 text-[13px] font-bold text-bad">{refused}</p> : null}
        <label htmlFor={tickId} className="flex cursor-pointer items-start gap-2.5 text-fg">
          <input
            id={tickId}
            type="checkbox"
            checked={ticked}
            onChange={(e) => setTicked(e.target.checked)}
            disabled={deleting}
            className="mt-0.5 size-4 rounded border-line-strong text-brand focus:ring-brand/30"
          />
          {t("courses.del.tick")}
        </label>
      </div>
    </StudioDialog>
  );
}

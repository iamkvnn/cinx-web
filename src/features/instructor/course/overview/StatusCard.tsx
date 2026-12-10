import { Link } from "react-router";
import { ArrowRight, ListTree, LoaderCircle, Pencil, Play, RefreshCw, Send, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow, ReviewNote } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { agoLabel, mmss } from "../../lib/studio-format";
import { btn } from "../../ui/classes";
import type { LifecycleAction } from "../../courses/course-actions";
import { fullDate, useReviewNotesWhen } from "../../courses/courses-data";
import { LifecycleGlyph } from "../../courses/CourseStatusGlyph";

interface StatusCardProps {
  course: InstructorCourseRow;
  now: number;
  onAction: (action: LifecycleAction, course: InstructorCourseRow) => void;
  /** the course id being submitted, for the button's spinner */
  submitting: string | null;
}

/** The editor's step for a note, as Hộp việc's LinkOutTool opens it (CourseCreateClient ?step=; 4 is the lesson content). */
function editorHref(courseId: string, note: ReviewNote) {
  const base = `/instructor/courses/edit/${courseId}`;
  if (note.target === "LESSON" && note.lessonId) {
    return `${base}?step=4&lesson=${encodeURIComponent(note.lessonId)}${note.videoSecond !== null ? `&t=${note.videoSecond}` : ""}`;
  }
  const step = note.target === "COVER" ? 2 : note.target === "OTHER" ? 5 : 1;
  return `${base}?step=${step}`;
}

const box = "rounded-xl p-4 shadow-[inset_0_0_0_1px_var(--color-line)]";
const title = "m-0 mb-1 flex items-center gap-2 text-[15px] font-semibold leading-snug";
const sub = "m-0 mb-2.5 text-[12.5px] font-normal leading-normal text-fg-subtle";
const wide = "mt-3 w-full";

/**
 * The status card of Tổng quan, by lifecycle (kz-course): an update waiting to be submitted, a sent-back update with
 * its located notes, a request in review, or the draft's progress. A live course with nothing pending has no card.
 */
export function StatusCard({ course, now, onAction, submitting }: StatusCardProps) {
  const { t } = useTranslation("studio");
  const notes = useReviewNotesWhen(course.id, course.lifecycle === "NEEDS_FIX");
  const busy = submitting === course.id;
  const sendIcon = busy ? <LoaderCircle aria-hidden className="animate-spin" /> : <Send aria-hidden />;
  const edit = `/instructor/courses/edit/${course.id}`;

  if (course.lifecycle === "LIVE" && course.hasPendingChanges) {
    return (
      <section className={box}>
        <h3 className={title}><LifecycleGlyph lifecycle="IN_REVIEW" />{t("course.status.liveTitle")}</h3>
        <p className={sub}>{t("course.status.liveText")}</p>
        <button type="button" disabled={busy} onClick={() => onAction("submit", course)} className={btn("primary", "md", wide)}>{sendIcon}{t("course.status.liveSubmit")}</button>
        <Link to={edit} className={btn("plain", "md", "mt-2 w-full")}>{t("course.status.liveDiff")}</Link>
      </section>
    );
  }

  if (course.lifecycle === "NEEDS_FIX") {
    const list = notes.data?.notes ?? [];
    const sentAt = list.find((n) => n.sentAt)?.sentAt;
    const where = (note: ReviewNote) => {
      if (note.target === "LESSON") {
        const place = [note.sectionTitle, note.lessonTitle].filter(Boolean).join(" · ") || t("linkOut.target.LESSON");
        return note.videoSecond !== null ? `${place} · ${mmss(note.videoSecond)}` : place;
      }
      return t(`linkOut.target.${note.target}`);
    };
    return (
      <section className={cn(box, "shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-bad)_30%,transparent)]")}>
        <h3 className={cn(title, "text-bad")}><LifecycleGlyph lifecycle="NEEDS_FIX" />{t("course.status.backTitle")}</h3>
        <p className={sub}>{t("course.status.backText", { when: sentAt ? agoLabel(sentAt, now, t) : "—" })}</p>
        {notes.isPending ? (
          <div className="grid gap-2">{[0, 1].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : notes.isError ? (
          <p role="alert" className="m-0 flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-bad">
            {t("linkOut.notesError")}
            <button type="button" onClick={() => void notes.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
          </p>
        ) : (
          <>
            {notes.data?.reason ? <p className="m-0 border-t border-line py-2.5 text-[13px] leading-normal">{notes.data.reason}</p> : null}
            {list.map((note) => (
              <div key={note.id} className="border-t border-line py-2.5 text-[13px] font-normal leading-normal">
                <small className="mb-1 flex items-center gap-1.5 text-xs font-medium text-fg-muted [&_svg]:size-3.5">
                  {note.videoSecond !== null ? <Play aria-hidden /> : <ListTree aria-hidden />}
                  {where(note)}
                </small>
                <span className="whitespace-pre-wrap">{note.content}</span>
                <Link to={editorHref(course.id, note)} className="mt-1.5 flex min-h-6 w-fit items-center gap-1 text-[12.5px] font-semibold text-brand hover:underline [&_svg]:size-3">
                  {t("course.status.openHere")}
                  <ArrowRight aria-hidden />
                </Link>
              </div>
            ))}
          </>
        )}
        <button type="button" disabled={busy} onClick={() => onAction("submit", course)} className={btn("primary", "md", wide)}>{sendIcon}{t("course.status.resubmit")}</button>
      </section>
    );
  }

  if (course.lifecycle === "IN_REVIEW") {
    return (
      <section className={box}>
        <h3 className={title}><LifecycleGlyph lifecycle="IN_REVIEW" />{t("course.status.waitTitle")}</h3>
        <p className={sub}>{t("course.status.waitText", { date: fullDate(course.submittedAt) ?? "—" })}</p>
        <button type="button" onClick={() => onAction("withdraw", course)} className={btn("ghost", "md", wide)}><Undo2 aria-hidden />{t("course.status.withdraw")}</button>
      </section>
    );
  }

  if (course.lifecycle === "DRAFT") {
    const share = course.lessonCount ? course.readyLessonCount / course.lessonCount : 0;
    return (
      <section className={box}>
        <h3 className={title}><LifecycleGlyph lifecycle="DRAFT" />{t("course.status.draftTitle")}</h3>
        <p className={sub}>{t("course.status.draftText", { ready: course.readyLessonCount, total: course.lessonCount, when: agoLabel(course.updatedAt, now, t) })}</p>
        <span className="grid grid-cols-[1fr_40px] items-center gap-2.5 text-[13px] tabular-nums">
          <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-soft">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round(share * 100)}%` }} />
          </span>
          <span className="text-right">{Math.round(share * 100)}%</span>
        </span>
        <Link to={edit} className={btn("primary", "md", wide)}><Pencil aria-hidden />{t("course.status.continue")}</Link>
        <button type="button" disabled={busy} onClick={() => onAction("submit", course)} className={btn("ghost", "md", "mt-2 w-full")}>{sendIcon}{t("course.status.submit")}</button>
      </section>
    );
  }

  return null;
}

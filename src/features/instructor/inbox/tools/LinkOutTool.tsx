import { Link } from "react-router";
import { ArrowRight, ExternalLink, Flag, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReviewNote } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { dayMonth, mmss } from "../../lib/studio-format";
import { btn } from "../../ui/classes";
import { useReviewNotes } from "../inbox-data";
import { groupTitle } from "../use-count-label";
import { ToolHeader } from "./ToolHeader";
import type { ToolProps } from "./tool-props";
import { serverDate } from "@/shared/lib/server-date";

/** The course editor's step for each note target (CourseCreateClient ?step=; 4 is the lesson content). */
function editorHref(courseId: string, note: ReviewNote) {
  const base = `/instructor/courses/edit/${courseId}`;
  if (note.target === "LESSON" && note.lessonId) {
    return `${base}?step=4&lesson=${encodeURIComponent(note.lessonId)}${note.videoSecond !== null ? `&t=${note.videoSecond}` : ""}`;
  }
  const step = note.target === "COVER" ? 2 : note.target === "OTHER" ? 5 : 1;
  return `${base}?step=${step}`;
}

const frame = "grid max-w-[720px] gap-3.5 rounded-[14px] bg-surface p-[18px] shadow-[inset_0_0_0_1px_var(--color-line)]";
const rows = "grid overflow-hidden rounded-xl shadow-[inset_0_0_0_1px_var(--color-line)]";
const rowCls = "grid min-h-[52px] grid-cols-[30px_minmax(0,180px)_minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-2 text-[13px] font-bold [&+&]:border-t [&+&]:border-line max-sm:grid-cols-[30px_minmax(0,1fr)]";

/**
 * A rejected course opens its own screen, the editor; the inbox only says what waits there (sg-studio ?back), with
 * each located note opening the step it concerns. Quiz essays are graded in place by QuizEssayTool.
 */
export function LinkOutTool({ group }: ToolProps) {
  return <RejectedCourse group={group} />;
}

function RejectedCourse({ group }: Pick<ToolProps, "group">) {
  const { t } = useTranslation("studio");
  const notes = useReviewNotes(group.courseId);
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
    <section className="flex min-h-0 flex-1 flex-col">
      <ToolHeader
        kind="COURSE_REJECTED"
        title={groupTitle(group, t)}
        focusKey={group.key}
        subtitle={
          sentAt
            ? t("linkOut.backSub", { date: dayMonth(serverDate(sentAt)), n: list.length })
            : group.courseTitle
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px] py-[18px]">
        <div className={frame}>
          <p className="m-0 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("linkOut.backLead")}</p>
          {notes.isPending ? (
            <div className="grid gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[52px] rounded-lg" />)}</div>
          ) : notes.isError ? (
            <p role="alert" className="m-0 flex flex-wrap items-center gap-2 text-[13px] font-bold text-bad">
              {t("linkOut.notesError")}
              <button type="button" onClick={() => void notes.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
            </p>
          ) : (
            <div className={rows}>
              {notes.data?.reason ? (
                <div className={rowCls}>
                  <span aria-hidden className="grid size-[30px] place-items-center rounded-lg bg-bad-subtle text-bad [&_svg]:size-3.5"><Flag /></span>
                  <b>{t("linkOut.reason")}</b>
                  <small className="whitespace-pre-wrap text-[12.5px] font-medium text-fg-muted max-sm:col-span-2">{notes.data.reason}</small>
                </div>
              ) : null}
              {list.map((note) => (
                <div key={note.id} className={rowCls}>
                  <span aria-hidden className="grid size-[30px] place-items-center rounded-lg bg-bad-subtle text-bad [&_svg]:size-3.5"><Flag /></span>
                  <b className="truncate">{where(note)}</b>
                  <small className="whitespace-pre-wrap text-[12.5px] font-medium text-fg-muted max-sm:col-span-2">{note.content}</small>
                  <Link to={editorHref(group.courseId, note)} className="inline-flex min-h-6 items-center gap-1 whitespace-nowrap text-xs font-bold text-brand hover:underline max-sm:col-span-2 [&_svg]:size-[13px]">
                    {t("linkOut.openHere")}
                    <ArrowRight aria-hidden />
                  </Link>
                </div>
              ))}
              {!list.length && !notes.data?.reason ? <p className="m-0 p-3.5 text-[13px] font-medium text-fg-muted">{t("linkOut.noNotes")}</p> : null}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to={`/instructor/courses/edit/${group.courseId}`} className={btn("primary")}>
              {t("linkOut.openEditor")}
              <ExternalLink aria-hidden />
            </Link>
            <span className="min-w-0 flex-1 basis-60 text-xs font-medium text-fg-subtle">{t("linkOut.backNote")}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

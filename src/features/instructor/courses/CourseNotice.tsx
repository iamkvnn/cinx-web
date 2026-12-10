import { useRef, useState } from "react";
import { Link } from "react-router";
import { CircleAlert, Clock3, Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/Popover";
import { agoLabel } from "../lib/studio-format";
import { btn } from "../ui/classes";
import { useReviewNotesWhen } from "./courses-data";

const text = "inline-flex min-h-6 items-center gap-[7px] text-left text-[12.5px] font-medium leading-snug [&_svg]:size-4 [&_svg]:shrink-0";

/**
 * The Thông báo cell (YouTube's Notices): only what needs attention, one icon whose colour is the severity, "—" when
 * nothing. A sent-back course opens a card on hover or focus with the cause and one action; overdue work links to the
 * course's Việc; a course in review is information only.
 */
export function CourseNotice({ course, now }: { course: InstructorCourseRow; now: number }) {
  const { t } = useTranslation("studio");
  if (course.lifecycle === "NEEDS_FIX") return <ReturnedNotice course={course} now={now} />;
  if (course.overdue) {
    return (
      <Link to={`/instructor/courses/${course.id}/work`} className={`${text} text-fg hover:underline [&_svg]:text-warn`}>
        <Clock3 aria-hidden />
        {t("courses.notice.overdue", { n: course.overdue, count: course.overdue })}
      </Link>
    );
  }
  if (course.lifecycle === "IN_REVIEW") {
    return (
      <span className={`${text} text-fg-muted [&_svg]:text-fg-subtle`}>
        <Info aria-hidden />
        {t("courses.notice.review")}
      </span>
    );
  }
  return <span className="text-fg-subtle">—</span>;
}

function ReturnedNotice({ course, now }: { course: InstructorCourseRow; now: number }) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const notes = useReviewNotesWhen(course.id, open);
  const sentAt = notes.data?.notes.find((n) => n.sentAt)?.sentAt;
  const n = course.reviewNoteCount;

  const show = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hide = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button
          type="button"
          aria-expanded={open}
          onMouseEnter={show}
          onMouseLeave={hide}
          onFocus={show}
          onBlur={hide}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          className={`${text} rounded text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 [&_svg]:text-bad`}
        >
          <CircleAlert aria-hidden />
          {t("courses.notice.notes", { n, count: n })}
        </button>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onMouseEnter={show}
        onMouseLeave={hide}
        className="w-[300px] rounded-xl border-line p-3.5 font-learn text-[12.5px] font-medium leading-normal text-fg-muted shadow-[0_12px_28px_rgba(20,19,43,.16)]"
      >
        <b className="mb-1 block text-[13px] font-bold text-fg">
          {sentAt ? t("courses.notice.returnedTitle", { when: agoLabel(sentAt, now, t) }) : t("courses.notice.returnedTitleBare")}
        </b>
        <p className="m-0">{t("courses.notice.returnedText", { n, count: n })}</p>
        <span className="mt-2.5 flex justify-end gap-1.5">
          <button type="button" onClick={() => setOpen(false)} className={btn("plain", "sm")}>{t("courses.notice.later")}</button>
          <Link to={`/instructor/courses/${course.id}`} className={btn("primary", "sm")}>{t("courses.notice.seeNotes")}</Link>
        </span>
      </PopoverContent>
    </Popover>
  );
}

import type { MouseEvent } from "react";
import { Link, useNavigate } from "react-router";
import { BookOpen, ChartNoAxesColumn, ExternalLink, MessageSquare, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { compactVnd, integer } from "../lib/studio-format";
import { checkHit } from "../ui/classes";
import type { LifecycleAction } from "./course-actions";
import { lifecycleDateText, ownerLine, thumbLabel } from "./course-format";
import { CourseNotice } from "./CourseNotice";
import { CourseRowMenu } from "./CourseRowMenu";
import { CourseStatusGlyph } from "./CourseStatusGlyph";

/** The list's columns (ky-courses .th/.tr): tick · course · status · notices · date · learners · waiting · revenue. */
export const COURSE_COLS =
  "grid grid-cols-[24px_minmax(260px,1fr)_140px_190px_110px_84px_84px_110px] items-center gap-[18px] px-2 md:[&>*:nth-child(n+6)]:justify-self-end md:[&>*:nth-child(n+6)]:text-right max-md:grid-cols-[24px_minmax(0,1fr)] max-md:items-start max-md:gap-x-3 max-md:gap-y-2 max-md:[&>*:nth-child(n+3)]:col-start-2";

interface CourseRowProps {
  course: InstructorCourseRow;
  /** from the revenue API byCourse; null = not the owner; undefined = still loading */
  revenue?: { gross: number } | null;
  selected: boolean;
  onSelect: (id: string, on: boolean) => void;
  onAction: (action: LifecycleAction, course: InstructorCourseRow) => void;
  now: number;
}

const icon = "grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 [&_svg]:size-[17px]";

/**
 * One course (88px): thumbnail with its length, title and two lines of description that give way to the action icons
 * on hover or keyboard focus. A click anywhere outside the tick, the links and the buttons opens the course.
 */
export function CourseRow({ course, revenue, selected, onSelect, onAction, now }: CourseRowProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const navigate = useNavigate();
  const href = `/instructor/courses/${course.id}`;
  const editor = course.myRole === "EDITOR";
  const owner = ownerLine(course, t);
  const date = lifecycleDateText(course, now, t);
  const dash = <span className="text-fg-subtle">—</span>;

  function open(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    // the menus and the notice card render in portals: their clicks bubble here through React but are not ours
    if (!event.currentTarget.contains(target) || target.closest("a, button, input, label, [role=menu]")) return;
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank", "noopener");
    else void navigate(href);
  }

  let money;
  if (revenue === undefined) money = <span className="text-fg-subtle">…</span>;
  else if (revenue === null) money = <span className="text-fg-subtle" title={t("courses.revenueOwnerOnly")}>—<span className="sr-only">{t("courses.revenueOwnerOnly")}</span></span>;
  else if (revenue.gross > 0) money = `${compactVnd(revenue.gross, t, lang)} ₫`;
  else money = dash;

  return (
    <div
      role="row"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          void navigate(href);
        }
      }}
      onClick={open}
      className={cn(
        COURSE_COLS,
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand group relative min-h-[88px] cursor-pointer border-b border-line py-2.5 text-[13px] font-medium tabular-nums",
        selected ? "bg-brand-subtle/45" : "hover:bg-canvas/70 focus-within:bg-canvas/70",
      )}
    >
      <span role="cell" className="flex">
        <label className={checkHit}>
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onSelect(course.id, e.target.checked)}
            aria-label={t("courses.select.row", { title: course.title })}
            className="size-4 cursor-pointer rounded border-line-strong text-brand focus:ring-brand/30"
          />
        </label>
      </span>
      <span role="cell" className="grid min-w-0 grid-cols-[120px_minmax(0,1fr)] items-start gap-3.5 max-md:grid-cols-[88px_minmax(0,1fr)] max-md:gap-3">
        <span className="relative">
          {course.thumbnailUrl ? (
            <img src={course.thumbnailUrl} alt="" className="block h-[68px] w-[120px] rounded-lg object-cover max-md:h-[50px] max-md:w-[88px]" />
          ) : (
            <span aria-hidden className="grid h-[68px] w-[120px] place-items-center rounded-lg bg-soft max-md:h-[50px] max-md:w-[88px] text-fg-subtle [&_svg]:size-6"><BookOpen /></span>
          )}
          <span className="absolute bottom-1 right-1 rounded bg-black/70 px-[5px] py-0.5 text-[11px] font-semibold leading-none text-white">{thumbLabel(course, t)}</span>
        </span>
        <span className="min-w-0">
          <Link to={href} className="-my-[2.5px] block truncate text-sm font-semibold leading-6 text-fg hover:underline focus-visible:underline focus-visible:outline-none">
            {course.title}
          </Link>
          <p className="m-0 mt-1 line-clamp-2 text-[12.5px] font-normal leading-normal text-fg-subtle group-focus-within:hidden group-hover:hidden group-has-[[aria-expanded=true]]:hidden">{course.description}</p>
          <span className="-ml-2 mt-0.5 hidden items-center gap-0.5 group-focus-within:flex group-hover:flex group-has-[[aria-expanded=true]]:flex">
            <Link to={`/instructor/courses/edit/${course.id}`} aria-label={t(editor ? "courses.hover.editContent" : "courses.hover.edit")} title={t(editor ? "courses.hover.editContent" : "courses.hover.edit")} className={icon}>
              <Pencil aria-hidden />
            </Link>
            {editor ? null : (
              <>
                <Link to={href} aria-label={t("courses.hover.stats")} title={t("courses.hover.stats")} className={icon}><ChartNoAxesColumn aria-hidden /></Link>
                <Link to={`${href}/work`} aria-label={t("courses.hover.work")} title={t("courses.hover.work")} className={icon}><MessageSquare aria-hidden /></Link>
              </>
            )}
            <a href={`/courses/${course.id}`} target="_blank" rel="noreferrer" aria-label={t("courses.hover.preview")} title={t("courses.hover.preview")} className={icon}>
              <ExternalLink aria-hidden />
            </a>
            {editor ? null : <CourseRowMenu course={course} onAction={onAction} />}
          </span>
        </span>
      </span>
      <span role="cell" className="min-w-0">
        <CourseStatusGlyph lifecycle={course.lifecycle} withLabel />
        {course.lifecycle === "LIVE" && course.hasPendingChanges ? (
          <small className="mt-1 block whitespace-nowrap pl-5 text-xs font-semibold leading-tight text-warn-strong">{t("courses.draftPending")}</small>
        ) : null}
        {owner ? <small className="mt-[5px] block pl-[21px] text-xs font-normal leading-tight text-fg-subtle">{owner}</small> : null}
      </span>
      <span role="cell" className="min-w-0">
        <CourseNotice course={course} now={now} />
      </span>
      <span role="cell" className="min-w-0 max-md:hidden">
        {date ? (
          <>
            <b className="block text-[13px] font-medium leading-snug">{date}</b>
            <small className="text-xs font-normal text-fg-subtle">{t(`courses.dateLabel.${course.lifecycle}`)}</small>
          </>
        ) : dash}
      </span>
      <span role="cell" className="max-md:hidden">{course.learners ? integer(course.learners, lang) : dash}</span>
      <span role="cell" className="max-md:hidden">{course.waiting ? integer(course.waiting, lang) : dash}</span>
      <span role="cell" className="max-md:hidden">{money}</span>
      <span role="cell" className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-normal text-fg-muted md:hidden">
        <span>{t("courses.col.learners")} <b className="font-semibold text-fg">{course.learners ? integer(course.learners, lang) : "—"}</b></span>
        <span>{t("courses.col.waiting")} <b className="font-semibold text-fg">{course.waiting ? integer(course.waiting, lang) : "—"}</b></span>
        <span>{t("courses.col.revenue")} <b className="font-semibold text-fg">{money}</b></span>
      </span>
    </div>
  );
}

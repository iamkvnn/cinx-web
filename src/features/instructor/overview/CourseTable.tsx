import { Link } from "react-router";
import { ArrowRight, BookOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorOverviewCourse, InstructorRevenueReport } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { compactVnd, integer, score } from "../lib/studio-format";
import { courseStatus, type CourseStatus } from "./overview-data";

const DOT: Record<CourseStatus, string> = {
  live: "text-ok-strong",
  back: "text-bad",
  wait: "text-brand",
  draft: "text-warn-strong",
  archived: "text-fg-subtle",
};

const COLS = "grid grid-cols-[minmax(220px,3fr)_repeat(4,minmax(84px,1fr))_80px] items-center gap-3.5 px-4";

interface CourseTableProps {
  courses: InstructorOverviewCourse[];
  /** null while loading or failed: the revenue column then reads "—". */
  revenue: InstructorRevenueReport | null;
}

/** "Hiệu quả theo khoá": one row per course, linking to its detail page. */
export function CourseTable({ courses, revenue }: CourseTableProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const money = new Map((revenue?.byCourse ?? []).map((c) => [c.courseId, c]));
  const dash = <span className="text-fg-subtle">—</span>;

  return (
    <section className="mt-4 min-w-0 rounded-xl bg-surface shadow-[0_0_0_1px_var(--color-line)]">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-line px-4 py-3.5">
        <h2 className="m-0 text-sm font-extrabold">{t("overview.table.title")}</h2>
        <small className="text-xs font-medium text-fg-subtle">{t("overview.table.count", { n: courses.length })}</small>
        <span className="flex-1" />
        <Link to="/instructor/courses" className="inline-flex min-h-6 shrink-0 items-center gap-1 whitespace-nowrap text-[12.5px] font-bold text-brand hover:underline [&_svg]:size-3.5">
          {t("overview.table.manage")}
          <ArrowRight aria-hidden />
        </Link>
      </div>
      <div className="overflow-x-auto">
        <div role="table" aria-label={t("overview.table.title")} className="min-w-[760px]">
          <div role="row" className={cn(COLS, "h-[38px] border-b border-line text-[12.5px] font-semibold text-fg-muted")}>
            <span role="columnheader">{t("overview.table.course")}</span>
            <span role="columnheader" className="text-right">{t("overview.table.learners")}</span>
            <span role="columnheader" className="text-right">{t("overview.table.revenue")}</span>
            <span role="columnheader" className="text-right">{t("overview.table.completion")}</span>
            <span role="columnheader" className="text-right">{t("overview.table.rating")}</span>
            <span role="columnheader" className="text-right">{t("overview.table.waiting")}</span>
          </div>
          {courses.length === 0 ? <p className="m-0 px-4 py-6 text-[13px] font-medium text-fg-muted">{t("overview.table.empty")}</p> : null}
          {courses.map((c) => {
            const status = courseStatus(c.status, c.publishStatus);
            const m = money.get(c.courseId);
            return (
              <Link
                key={c.courseId}
                to={`/instructor/courses/${c.courseId}`}
                role="row"
                className={cn(COLS, "min-h-[60px] border-b border-line py-2 text-[13px] font-semibold tabular-nums last:border-b-0 hover:bg-[#fafafe]")}
              >
                <span role="cell" className="flex min-w-0 items-center gap-3">
                  {c.thumbnailUrl ? (
                    <img src={c.thumbnailUrl} alt="" className="h-[34px] w-14 shrink-0 rounded-md object-cover" />
                  ) : (
                    <span aria-hidden className="grid h-[34px] w-14 shrink-0 place-items-center rounded-md bg-soft text-fg-subtle [&_svg]:size-4"><BookOpen /></span>
                  )}
                  <span className="min-w-0">
                    <b className="block truncate text-[13.5px] font-bold">{c.title}</b>
                    <small className={cn("mt-0.5 inline-flex items-center gap-1.5 text-xs font-bold before:size-[7px] before:rounded-full before:bg-current", DOT[status])}>
                      {t(`overview.status.${status}`)}
                    </small>
                  </span>
                </span>
                <span role="cell" className="text-right">
                  {c.learners ? (
                    <>
                      {integer(c.learners, lang)}
                      {c.newLearners ? <small className="block text-[11px] font-medium text-fg-subtle">{t("overview.table.newLearners", { n: integer(c.newLearners, lang) })}</small> : null}
                    </>
                  ) : dash}
                </span>
                <span role="cell" className="text-right">
                  {m && m.gross > 0 ? (
                    <>
                      {compactVnd(m.net, t, lang)}
                      <small className="block text-[11px] font-medium text-fg-subtle">{t("overview.table.gross", { value: compactVnd(m.gross, t, lang) })}</small>
                    </>
                  ) : dash}
                </span>
                <span role="cell" className="text-right">{c.completionPercent !== null && c.learners ? `${integer(c.completionPercent, lang)}%` : dash}</span>
                <span role="cell" className="text-right">{c.rating !== null ? `${score(c.rating, lang)} ★` : dash}</span>
                <span role="cell" className="flex justify-end">
                  {c.waiting ? (
                    <span className="h-[22px] min-w-6 rounded-md bg-warn-subtle px-[7px] text-center text-[11.5px] font-extrabold leading-[22px] text-warn-strong">{c.waiting}</span>
                  ) : dash}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

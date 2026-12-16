import { useEffect, useRef, type ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow, InstructorCourseSort, SortDir } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { checkHit } from "../ui/classes";
import type { LifecycleAction } from "./course-actions";
import { COURSE_COLS, CourseRow } from "./CourseRow";

interface CourseTableProps {
  rows: InstructorCourseRow[];
  /** loading draws five skeleton rows; otherwise `children` (error, no match) replaces the rows when given */
  loading: boolean;
  children?: ReactNode;
  revenueFor: (row: InstructorCourseRow) => { gross: number } | null | undefined;
  selected: Set<string>;
  onSelect: (id: string, on: boolean) => void;
  onSelectAll: (on: boolean) => void;
  sort: InstructorCourseSort;
  dir: SortDir;
  onSort: (sort: InstructorCourseSort) => void;
  onAction: (action: LifecycleAction, course: InstructorCourseRow) => void;
  now: number;
}

/** The Content table of Nội dung khoá học (ky-courses): the header stays in every state. */
export function CourseTable({ rows, loading, children, revenueFor, selected, onSelect, onSelectAll, sort, dir, onSort, onAction, now }: CourseTableProps) {
  const { t } = useTranslation("studio");
  const allRef = useRef<HTMLInputElement>(null);
  const picked = rows.filter((r) => selected.has(r.id)).length;
  const all = rows.length > 0 && picked === rows.length;

  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = picked > 0 && !all;
  }, [picked, all]);

  const sortable = (key: InstructorCourseSort, label: string) => {
    const on = sort === key;
    const Arrow = dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <span role="columnheader" aria-sort={on ? (dir === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" onClick={() => onSort(key)} className={cn("inline-flex min-h-6 items-center gap-1 rounded hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 [&_svg]:size-3", on && "text-fg")}>
          {label}
          {on ? <Arrow aria-hidden /> : null}
        </button>
      </span>
    );
  };

  return (
    <div className="overflow-x-auto">
      <div role="table" aria-label={t("courses.title")} aria-busy={loading || undefined} className="min-w-[1180px] max-md:min-w-0">
        <div role="row" className={cn(COURSE_COLS, "h-11 border-b border-line text-[12.5px] font-semibold text-fg-muted max-md:flex max-md:h-auto max-md:min-h-11 max-md:flex-wrap max-md:items-center max-md:gap-x-4 max-md:gap-y-1 max-md:py-1")}>
          <span role="columnheader" className="flex">
            <label className={checkHit}>
              <input
                ref={allRef}
                type="checkbox"
                checked={all}
                disabled={!rows.length || loading}
                onChange={(e) => onSelectAll(e.target.checked)}
                aria-label={t("courses.select.all")}
                className="size-4 cursor-pointer rounded border-line-strong text-brand focus:ring-brand/30 disabled:cursor-default disabled:opacity-50"
              />
            </label>
          </span>
          <span role="columnheader" className="max-md:sr-only">{t("courses.col.course")}</span>
          <span role="columnheader" className="max-md:hidden">{t("courses.col.status")}</span>
          <span role="columnheader" className="max-md:hidden">{t("courses.col.notice")}</span>
          {sortable("date", t("courses.col.date"))}
          {sortable("learners", t("courses.col.learners"))}
          {sortable("waiting", t("courses.col.waiting"))}
          <span role="columnheader" className="max-md:hidden">{t("courses.col.revenue")}</span>
        </div>
        {loading
          ? [0, 1, 2, 3, 4].map((i) => (
              <div key={i} role="row" className={cn(COURSE_COLS, "min-h-[88px] border-b border-line py-2.5 max-md:[&>*:nth-child(n+4)]:hidden")}>
                <span />
                <span className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3.5 max-md:grid-cols-[88px_minmax(0,1fr)]">
                  <Skeleton className="h-[68px] w-[120px] max-md:h-[50px] max-md:w-[88px]" />
                  <span className="grid gap-2"><Skeleton className="h-3.5 w-[70%]" /><Skeleton className="h-2.5 w-[90%]" /></span>
                </span>
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-3.5 w-[120px]" />
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-3.5 w-10" />
                <Skeleton className="h-3.5 w-8" />
                <Skeleton className="h-3.5 w-14" />
              </div>
            ))
          : children ??
            rows.map((row) => (
              <CourseRow
                key={row.id}
                course={row}
                revenue={revenueFor(row)}
                selected={selected.has(row.id)}
                onSelect={onSelect}
                onAction={onAction}
                now={now}
              />
            ))}
      </div>
    </div>
  );
}

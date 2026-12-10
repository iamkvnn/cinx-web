import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseLearnerRow, SortDir } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { agoLabel, dayMonth, integer, score } from "../../lib/studio-format";
import { Avatar } from "../../ui/StudioBits";
import { LifecycleGlyph } from "../../courses/CourseStatusGlyph";
import { isInactive, shownScore } from "./learners-data";
import { serverDate } from "@/shared/lib/server-date";

export const LEARNER_COLS = "grid grid-cols-[minmax(0,1.6fr)_110px_minmax(120px,1fr)_90px_140px_150px_32px] items-center gap-[18px] px-2";

interface LearnerTableProps {
  rows: CourseLearnerRow[];
  loading: boolean;
  /** replaces the rows (error, empty, no match) */
  children?: ReactNode;
  current: string | null;
  dir: SortDir;
  /** "Vào khoá" is the sortable column (default newest first) */
  sorted: boolean;
  onSortJoined: () => void;
  onOpen: (userId: string) => void;
  now: number;
}

/** The learners of one course (kz-course ?lrn): no email anywhere (operator: "Chỉ tên, không email"). */
export function LearnerTable({ rows, loading, children, current, dir, sorted, onSortJoined, onOpen, now }: LearnerTableProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const Arrow = dir === "asc" ? ArrowUp : ArrowDown;

  return (
    <div className="overflow-x-auto">
      <div role="table" aria-label={t("course.learners.title")} aria-busy={loading || undefined} className="min-w-[860px]">
        <div role="row" className={cn(LEARNER_COLS, "h-[42px] border-b border-line text-[12.5px] font-semibold text-fg-muted")}>
          <span role="columnheader">{t("course.learners.col.learner")}</span>
          <span role="columnheader" aria-sort={sorted ? (dir === "asc" ? "ascending" : "descending") : "none"}>
            <button type="button" onClick={onSortJoined} className={cn("inline-flex min-h-6 items-center gap-1 rounded hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 [&_svg]:size-3", sorted && "text-fg")}>
              {t("course.learners.col.joined")}
              {sorted ? <Arrow aria-hidden /> : null}
            </button>
          </span>
          <span role="columnheader">{t("course.learners.col.progress")}</span>
          <span role="columnheader" className="text-right">{t("course.learners.col.score")}</span>
          <span role="columnheader">{t("course.learners.col.last")}</span>
          <span role="columnheader">{t("course.learners.col.certificate")}</span>
          <span role="columnheader" />
        </div>
        {loading
          ? Array.from({ length: 8 }, (_, i) => (
              <div key={i} role="row" className={cn(LEARNER_COLS, "min-h-14 border-b border-line")}>
                <span className="flex items-center gap-2.5"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-3.5 w-2/5" /></span>
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-1.5" />
                <Skeleton className="h-3 w-8 justify-self-end" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-24" />
                <span />
              </div>
            ))
          : children ??
            rows.map((row) => {
              const name = row.name || t("course.learners.anonymous");
              const avg = shownScore(row);
              return (
                <div
                  key={row.userId}
                  role="row"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onOpen(row.userId);
                    }
                  }}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("button")) return;
                    onOpen(row.userId);
                  }}
                  className={cn(LEARNER_COLS, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand min-h-14 cursor-pointer border-b border-line text-[13px] font-normal", current === row.userId ? "bg-brand-subtle/45" : "hover:bg-canvas/70")}
                >
                  <span role="cell" className="flex min-w-0 items-center gap-2.5">
                    <Avatar src={row.avatarUrl} name={row.name ?? ""} size={32} />
                    <b className="truncate text-[13.5px] font-medium">{name}</b>
                  </span>
                  <span role="cell" className="tabular-nums">{dayMonth(serverDate(row.joinedAt))}</span>
                  <span role="cell" className="grid grid-cols-[1fr_40px] items-center gap-2.5">
                    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-soft">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.max(0, row.progressPercent))}%` }} />
                    </span>
                    <span className="text-right tabular-nums">{integer(row.progressPercent, lang)}%</span>
                  </span>
                  <span role="cell" className="text-right tabular-nums">{avg !== null ? score(avg, lang) : <span className="text-fg-subtle">—</span>}</span>
                  <span role="cell" className={row.lastActivityAt ? (isInactive(row, now) ? "text-bad" : undefined) : "text-fg-subtle"}>
                    {row.lastActivityAt ? agoLabel(row.lastActivityAt, now, t) : t("course.learners.notStarted")}
                  </span>
                  <span role="cell" className="flex items-center gap-1.5">
                    {row.certificate === "ISSUED" ? (
                      <><LifecycleGlyph lifecycle="LIVE" />{t("course.learners.cert.ISSUED")}</>
                    ) : row.certificate === "PENDING" ? (
                      <><LifecycleGlyph lifecycle="IN_REVIEW" />{t("course.learners.cert.PENDING")}</>
                    ) : (
                      <span className="text-fg-subtle">{t(`course.learners.cert.${row.certificate}`)}</span>
                    )}
                  </span>
                  <span role="cell">
                    <button
                      type="button"
                      onClick={() => onOpen(row.userId)}
                      aria-label={t("course.learners.open", { name })}
                      className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 [&_svg]:size-4"
                    >
                      <ChevronRight aria-hidden />
                    </button>
                  </span>
                </div>
              );
            })}
      </div>
    </div>
  );
}

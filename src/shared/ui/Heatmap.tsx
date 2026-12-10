import { useLayoutEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

export interface HeatmapDay {
  /** Local date, YYYY-MM-DD. */
  date: string;
  seconds: number;
}

interface HeatmapProps {
  days: HeatmapDay[];
  /** Columns shown, the last one holding `end`. */
  weeks?: number;
  /** The last day shown; today by default. */
  end?: Date;
  /** Names the grid for screen readers. */
  "aria-label"?: string;
  className?: string;
}

const LEVELS = ["bg-soft", "bg-brand/20", "bg-brand/40", "bg-brand/70", "bg-brand"] as const;
const DAY = 24 * 60 * 60 * 1000;

function key(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function level(seconds: number) {
  if (seconds <= 0) return 0;
  if (seconds < 10 * 60) return 1;
  if (seconds < 30 * 60) return 2;
  if (seconds < 60 * 60) return 3;
  return 4;
}

/**
 * A GitHub-style study calendar: a column per week (Monday on top), five levels of brand. Scrolls sideways when
 * the container is narrower than the grid and opens on the latest week.
 */
export function Heatmap({ days, weeks = 53, end, className, ...rest }: HeatmapProps) {
  const { t, i18n } = useTranslation("common");
  const scroller = useRef<HTMLDivElement>(null);

  // a string, so a caller passing a fresh Date every render does not rebuild the grid or reset the scroll
  const endKey = key(end ?? new Date());

  const columns = useMemo(() => {
    const seconds = new Map(days.map((d) => [d.date, d.seconds]));
    const [y, m, d] = endKey.split("-").map(Number);
    const last = new Date(y, m - 1, d, 12);
    const mondayOffset = (last.getDay() + 6) % 7;
    const firstMonday = new Date(last.getTime() - (mondayOffset + (weeks - 1) * 7) * DAY);
    return Array.from({ length: weeks }, (_, week) =>
      Array.from({ length: 7 }, (_, row) => {
        const date = new Date(firstMonday.getTime() + (week * 7 + row) * DAY);
        // 12:00 keeps a daylight-saving jump from moving the date
        return { date, future: date.getTime() > last.getTime(), seconds: seconds.get(key(date)) ?? 0 };
      }),
    );
  }, [days, weeks, endKey]);

  const months = useMemo(() => {
    const names = new Intl.DateTimeFormat(i18n.language, { month: "short" });
    const found: { week: number; name: string }[] = [];
    let previous = -1;
    columns.forEach((column, week) => {
      const month = column[0].date.getMonth();
      if (month !== previous) found.push({ week, name: names.format(column[0].date) });
      previous = month;
    });
    // a label needs about four columns ("Tháng 10"): drop one that would touch the label before it
    const kept: typeof found = [];
    for (const m of found) {
      const last = kept[kept.length - 1];
      if (last && m.week - last.week < 4) {
        if (kept.length === 1 && last.week === 0) kept.pop();
        else continue;
      }
      kept.push(m);
    }
    return kept;
  }, [columns, i18n.language]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [columns]);

  const longDate = useMemo(() => new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short", year: "numeric" }), [i18n.language]);

  return (
    <div className={cn("grid gap-2", className)}>
      <div ref={scroller} className="overflow-x-auto scrollbar-thin pb-1">
        <div role="group" aria-label={rest["aria-label"]} className="flex w-full min-w-max gap-1">
          {columns.map((column, week) => (
            <div key={week} className="relative grid min-w-3 max-w-5 flex-1 basis-3 gap-1 pt-5">
              {months.some((m) => m.week === week) ? (
                <span aria-hidden className="absolute left-0 top-0 whitespace-nowrap text-xs font-medium text-fg-subtle">
                  {months.find((m) => m.week === week)?.name}
                </span>
              ) : null}
              {column.map((cell) => {
                if (cell.future) return <span key={cell.date.getTime()} className="aspect-square w-full" />;
                const date = longDate.format(cell.date);
                const title = cell.seconds > 0 ? t("ux.heatmap.day", { date, minutes: Math.max(1, Math.round(cell.seconds / 60)) }) : t("ux.heatmap.none", { date });
                return <span key={cell.date.getTime()} title={title} className={cn("aspect-square w-full rounded-xs", LEVELS[level(cell.seconds)])} />;
              })}
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="flex items-center justify-end gap-1.5 text-xs text-fg-subtle">
        {t("ux.heatmap.less")}
        {LEVELS.map((tone) => (
          <span key={tone} className={cn("size-3 rounded-xs", tone)} />
        ))}
        {t("ux.heatmap.more")}
      </div>
    </div>
  );
}

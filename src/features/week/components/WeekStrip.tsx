import { useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { PlanDay } from "@/shared/types/study-plan";
import { cn } from "@/shared/lib/utils";
import { dayMonth, weekdayIndex } from "../lib/dates";

interface WeekStripProps {
  days: PlanDay[];
  today: string;
  selected: string;
  /** "+n dời" badges right after a busy action, by date. */
  moved?: Record<string, number>;
  /** Minutes actually studied, by date (activity summary); without it past days fall back to finished plan lessons. */
  studied?: Record<string, number>;
  onSelect: (date: string) => void;
}

/** Seven day tiles; past days show minutes studied, the others minutes planned against the daily budget. */
export function WeekStrip({ days, today, selected, moved = {}, studied, onSelect }: WeekStripProps) {
  const { t } = useTranslation("week");
  const short = t("week.days", { returnObjects: true }) as string[];
  const long = t("week.weekdays", { returnObjects: true }) as string[];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = Math.min(days.length - 1, Math.max(0, index + step));
    onSelect(days[next].date);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={t("title")} className="grid grid-cols-7 gap-2.5 max-sm:gap-1">
      {days.map((day, index) => {
        const w = weekdayIndex(day.date);
        const past = day.date < today;
        const rest = !day.free || day.dayOff;
        const done = day.sessions.filter((s) => s.status === "DONE").reduce((sum, s) => sum + s.minutes, 0);
        const planned = day.sessions.reduce((sum, s) => sum + s.minutes, 0);
        // a past day with study time but no finished lesson used to read "0 phút"
        const real = past ? studied?.[day.date] : undefined;
        const shown = past ? (real ?? done) : planned;
        const filled = past ? shown : day.date === today ? Math.max(done, studied?.[day.date] ?? 0) : 0;
        const width = (m: number) => `${Math.min(100, Math.round((m / Math.max(1, day.capacityMinutes)) * 100))}%`;
        const isSelected = day.date === selected;
        const caption = real !== undefined && real > 0 ? t("week.studied", { m: real })
          : past && shown > 0 ? t("week.done", { m: done })
          : rest && planned === 0 ? (day.dayOff ? t("week.busy") : t("week.rest"))
          : real === 0 ? t("week.missed")
          : t("week.planned", { m: planned });
        const shortCaption = past && shown > 0 ? t("week.short", { m: shown })
          : rest && planned === 0 ? (day.dayOff ? t("week.busy") : t("week.restShort"))
          : real === 0 ? "–"
          : t("week.short", { m: planned });
        return (
          <button
            key={day.date}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={t("week.tile", { day: `${long[w]} ${dayMonth(day.date)}`, m: shown })}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(day.date)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              "relative flex min-w-0 flex-col gap-2 rounded-[18px] px-3 pb-2.5 pt-3 text-left transition max-sm:items-center max-sm:gap-1.5 max-sm:rounded-[14px] max-sm:px-1 max-sm:pb-2 max-sm:pt-2 max-sm:text-center",
              isSelected ? "bg-brand shadow-[0_5px_0_var(--color-brand-depth)]"
                : rest && planned === 0 ? "bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_8px,var(--color-soft)_8px_10px)] shadow-[0_0_0_1px_var(--color-line)]"
                : "bg-surface shadow-[0_0_0_1px_var(--color-line)] hover:shadow-[0_0_0_1.5px_var(--color-brand)]",
            )}
          >
            {moved[day.date] ? (
              <span className="absolute -top-2.5 right-2 h-5 whitespace-nowrap rounded-full bg-pop px-[7px] text-[11px] font-extrabold leading-5 text-on-pop max-sm:left-1/2 max-sm:right-auto max-sm:-translate-x-1/2 max-sm:px-1.5">
                <span className="max-sm:sr-only">{t("week.moved", { n: moved[day.date] })}</span>
                <span aria-hidden className="hidden max-sm:inline">+{moved[day.date]}</span>
              </span>
            ) : null}
            <span className={cn("flex items-baseline justify-between text-xs font-bold max-sm:flex-col max-sm:items-center max-sm:gap-1 max-sm:text-[11px]", isSelected ? "text-white/75" : "text-fg-subtle")}>
              {short[w]}
              <b className={cn("text-xl font-extrabold leading-none max-sm:text-lg", isSelected ? "text-white" : day.date === today ? "text-brand" : "text-fg")}>
                {dayMonth(day.date).slice(0, 2)}
              </b>
            </span>
            <span className={cn("relative block h-2 overflow-hidden rounded-full max-sm:h-1.5 max-sm:self-stretch", isSelected ? "bg-white/20" : "bg-soft")}>
              {past ? null : <i className={cn("absolute inset-y-0 left-0 rounded-full", day.date === today ? (isSelected ? "bg-white/40" : "bg-brand/25") : isSelected ? "bg-white/30" : "bg-brand-subtle")} style={{ width: width(planned) }} />}
              <i className="relative block h-full rounded-full bg-pop" style={{ width: width(filled) }} />
            </span>
            <small className={cn("text-[11.5px] font-bold leading-none max-sm:hidden", isSelected ? "text-white/75" : "text-fg-subtle")}>{caption}</small>
            <small aria-hidden className={cn("whitespace-nowrap text-[11px] font-bold leading-none sm:hidden", isSelected ? "text-white/75" : "text-fg-subtle")}>{shortCaption}</small>
          </button>
        );
      })}
    </div>
  );
}

import { Link } from "react-router";
import { ArrowRight, Flame, Target } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ProgressRing } from "@/features/my-learning/components/ProgressRing";
import { cn } from "@/shared/lib/utils";
import { RollingNumber } from "@/shared/ui/RollingNumber";

/** The week in two lines: minutes against the plan's goal, and the streak. Figures sit in sentences, not tiles. */
export function WeekGoalCard({ days, today, weekSeconds, goalMinutes, streak }: { days: { date: string; seconds: number }[]; today?: string; weekSeconds: number | null; goalMinutes: number | null; streak: number | null }) {
  const { t, i18n } = useTranslation("learnerHome");
  const peak = Math.max(1, ...days.map((d) => d.seconds));
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: "short" });
  const minutes = Math.round((weekSeconds ?? 0) / 60);
  const pct = goalMinutes ? Math.min(100, Math.round((minutes / goalMinutes) * 100)) : 0;
  const left = goalMinutes ? Math.max(0, goalMinutes - minutes) : 0;
  const duration = (value: number) => {
    const h = Math.floor(value / 60), m = Math.round(value % 60);
    return h === 0 ? t("time.m", { m }) : m === 0 ? t("time.h", { h }) : t("time.hm", { h, m });
  };
  return (
    <section className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-sm">
      <h2 className="m-0 text-lg font-extrabold text-fg">{t("week.title")}</h2>
      <div className="flex items-center gap-4">
        <ProgressRing value={pct} size={76} label={`${pct}%`} className="shrink-0" textClassName="text-base font-extrabold" />
        <ul className="m-0 grid list-none gap-2 p-0 text-sm font-medium text-fg-muted">
          <li className="flex items-start gap-2">
            <Target aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              <b className="font-extrabold text-fg"><RollingNumber value={minutes} format={duration} /></b>{goalMinutes ? null : <>{" "}{t("week.studiedSuffix")}</>}
              {goalMinutes ? <span className="block"><b className="font-extrabold text-fg">{t("week.goalLabel")}</b> {duration(goalMinutes)}</span> : null}
              {goalMinutes ? <span className="block text-xs">{left > 0 ? t("week.left", { left: duration(left) }) : t("week.reached")}</span> : null}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Flame aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" />
            <span>{streak ? <><b className="font-extrabold text-fg"><RollingNumber value={streak} format={(n) => t("week.streakValue", { n })} /></b> {t("week.streakSuffix")}</> : t("week.streakNone")}</span>
          </li>
        </ul>
      </div>
      {days.length ? (
        <ol className="m-0 flex list-none items-end gap-2 p-0">
          {days.map((d) => {
            const name = weekday.format(new Date(`${d.date}T00:00:00`));
            return (
              <li key={d.date} title={t("week.day", { day: name, minutes: Math.round(d.seconds / 60) })} className="grid flex-1 justify-items-center gap-1">
                <span className="flex h-12 w-full items-end overflow-hidden rounded-sm bg-soft">
                  <span className={cn("block w-full rounded-sm", d.date === today ? "bg-brand" : "bg-pop")} style={{ height: `${(d.seconds / peak) * 100}%` }} />
                </span>
                <span className={cn("text-xs font-bold", d.date === today ? "text-brand" : "text-fg-subtle")}>{name}</span>
                <span className="sr-only">{t("week.day", { day: name, minutes: Math.round(d.seconds / 60) })}</span>
              </li>
            );
          })}
        </ol>
      ) : null}
      <Link to="/my-learning?view=achievements" className="mt-auto inline-flex min-h-6 items-center gap-1 text-sm font-bold text-brand hover:underline">{t("week.achievements")}<ArrowRight aria-hidden className="size-4" /></Link>
    </section>
  );
}

import { lazy, Suspense, useRef } from "react";
import { Link } from "react-router";
import { Target } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { RollingNumber } from "@/shared/ui/RollingNumber";
import { StreakFlame } from "@/shared/ui/learn/StreakFlame";
import { useStreakMoment } from "./streak-moment/use-streak-moment";

// the overflow layer loads only when a moment is pending
const StreakMomentLayer = lazy(() => import("./streak-moment/StreakMomentLayer").then((m) => ({ default: m.StreakMomentLayer })));

interface WeekCardProps {
  /** studied this week; null when unavailable */
  weekSeconds: number | null;
  /** the plan's minutes for this week; null means no plan */
  goalMinutes: number | null;
  /** Mon–Sun of this week */
  days: { date: string; seconds: number }[];
  /** ISO date of today, to outline it */
  today: string;
  streak: number | null;
}

/** This week: time against the plan (a ring) or, with no plan, the time and one way to set a goal; streak and 7 days. */
export function WeekCard({ weekSeconds, goalMinutes, days, today, streak }: WeekCardProps) {
  const { t } = useTranslation("myLearning");
  const labels = t("week.days", { returnObjects: true }) as string[];
  const minutes = weekSeconds == null ? null : Math.round(weekSeconds / 60);
  const time = minutes == null ? t("week.unknown") : duration(minutes, t);
  const hasPlan = goalMinutes != null && goalMinutes > 0;
  const pct = hasPlan && minutes != null ? Math.min(100, (minutes / goalMinutes) * 100) : 0;
  const reached = hasPlan && minutes != null && minutes >= goalMinutes;
  // a milestone or a lost streak plays once over the page from the chip; the chip shows the count before it meanwhile
  const chipRef = useRef<HTMLSpanElement>(null);
  const { moment, setPhase, chipDays, flameOut } = useStreakMoment(streak);

  return (
    <section className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[18px] rounded-[28px] bg-surface p-[22px] shadow-[0_0_0_1px_var(--color-line)]">
      {hasPlan ? (
        <span
          role="img"
          aria-label={t("week.ringLabel", { time })}
          className="relative grid size-[132px] place-items-center rounded-full"
          style={{ background: `conic-gradient(var(--color-brand) ${pct}%, var(--color-soft) 0)` }}
        >
          <span aria-hidden className="absolute inset-3 rounded-full bg-surface" />
          <span aria-hidden className="relative text-center text-[11.5px] font-semibold leading-snug text-fg-subtle">
            <b className="block text-[26px] font-extrabold leading-none text-fg">{minutes == null ? time : <RollingNumber value={minutes} format={(n) => duration(n, t)} />}</b>
            {t("week.ringOf", { goal: duration(goalMinutes, t) })}
          </span>
        </span>
      ) : (
        <span className="grid size-[132px] place-content-center rounded-full bg-soft text-center text-[11.5px] font-semibold leading-snug text-fg-subtle shadow-[inset_0_0_0_2px_var(--color-line)]">
          <b className="block text-[26px] font-extrabold leading-none text-fg">{time}</b>
          {t("week.noPlanRing")}
        </span>
      )}
      <div className="min-w-0">
        {hasPlan ? (
          <>
            <h2 className="m-0 text-[17px] font-extrabold leading-tight text-fg">{reached ? t("week.reached") : minutes == null ? t("week.goalTitle") : minutes === 0 ? t("week.notStarted") : t("week.steady")}</h2>
            <p className="m-0 mb-2.5 mt-1 text-[13px] font-semibold leading-snug text-fg-muted">
              {reached ? t("week.reachedText") : minutes == null ? "" : t("week.left", { left: duration(goalMinutes - minutes, t, true) })}
            </p>
            {chipDays != null ? (
              <span ref={chipRef} className={cn("inline-flex h-[38px] max-w-full items-center gap-1 rounded-xl pl-1.5 pr-3 text-sm font-extrabold", streakTone(chipDays))}>
                <StreakFlame days={chipDays} className={cn("-mt-4 h-12 w-10", flameOut && "invisible")} />{chipDays > 0 ? <RollingNumber value={chipDays} format={(n) => t("week.streak", { n })} /> : t("week.relight")}
              </span>
            ) : null}
            {moment && chipDays != null ? <Suspense fallback={null}><StreakMomentLayer moment={moment} chipRef={chipRef} onPhase={setPhase} /></Suspense> : null}
          </>
        ) : (
          <>
            <h2 className="m-0 text-[17px] font-extrabold leading-tight text-fg">{t("week.noPlan")}</h2>
            <p className="m-0 mb-2.5 mt-1 text-[13px] font-semibold leading-snug text-fg-muted">{t("week.noPlanText")}</p>
            <Link to="/week" className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-[13.5px] font-extrabold text-on-brand hover:bg-brand-hover">
              <Target aria-hidden className="size-4" />{t("week.setPlan")}
            </Link>
          </>
        )}
        <div className="mt-3 flex gap-1.5">
          {days.map((day, i) => (
            <i
              key={day.date}
              className={cn(
                "h-[34px] flex-1 rounded-[9px] text-center text-[10.5px] font-extrabold not-italic leading-[34px]",
                day.seconds > 0 ? "bg-pop text-on-pop" : "bg-soft text-fg-subtle",
                day.date === today && "shadow-[0_0_0_2px_var(--color-brand)]",
              )}
            >
              {labels[i]}
            </i>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The chip follows the flame: grey while the streak is out, brand from 30 days, gold from 100. */
function streakTone(days: number) {
  if (days <= 0) return "bg-soft text-fg-muted";
  if (days >= 100) return "bg-warn-subtle text-warn-strong";
  if (days >= 30) return "bg-brand-subtle text-brand";
  return "bg-[#fff7ed] text-[#c2410c]";
}

/** `long` spells the units out; the ring's big figure keeps the short "1h57". */
function duration(minutes: number, t: TFunction<"myLearning">, long = false) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return t("time.m", { m: rest });
  if (rest === 0) return t("time.h", { h });
  return t(long ? "time.hmLong" : "time.hm", { h, m: rest });
}

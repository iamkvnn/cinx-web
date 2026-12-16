import type { ReactNode } from "react";
import { Link } from "react-router";
import { CalendarX, Check, CircleCheck, Coffee, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LastActivity, PlanDay, PlanSession } from "@/shared/types/study-plan";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { dayMonth, secondsToClock, weekdayIndex } from "../lib/dates";
import { lessonHref } from "../lib/plan";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";


interface DayAgendaProps {
  day: PlanDay;
  isToday: boolean;
  /** The next session after today, for the rest and done variants. */
  next?: { date: string; session: PlanSession };
  last?: LastActivity | null;
  /** Right after "Hôm nay tôi bận". */
  busyMoved?: number;
  streak?: number;
  busyPending?: boolean;
  onBusy: () => void;
  /** The page's hero already carries "Học tiếp": the next row is marked, not a second primary button. */
  heroPrimary?: boolean;
}

/** The selected day's sessions; today's next one carries the page's primary action. */
export function DayAgenda({ day, isToday, next, last, busyMoved, streak, busyPending, onBusy, heroPrimary = false }: DayAgendaProps) {
  const { t } = useTranslation("week");
  const long = t("week.weekdays", { returnObjects: true }) as string[];
  const heading = isToday
    ? t("agenda.today", { weekday: long[weekdayIndex(day.date)], date: dayMonth(day.date) })
    : t("agenda.other", { weekday: long[weekdayIndex(day.date)], date: dayMonth(day.date) });
  const minutes = day.sessions.reduce((sum, s) => sum + s.minutes, 0);
  const courses = [...new Set(day.sessions.map((s) => s.courseTitle).filter(Boolean))];
  const primary = isToday ? day.sessions.find((s) => s.status === "PLANNED") : undefined;
  const restToday = isToday && busyMoved === undefined && (day.dayOff || !day.free) && day.sessions.length === 0;
  const doneToday = isToday && day.sessions.length > 0 && !primary;
  const showBusyButton = isToday && !restToday && !doneToday && busyMoved === undefined && Boolean(primary);
  const long2 = (date: string) => `${long[weekdayIndex(date)]}`;

  const row = (session: PlanSession) => {
    const Icon = session.status === "DONE" ? Check : LESSON_KIND_ICON[session.lessonType ?? "VIDEO"];
    const isPrimary = session === primary;
    const resume = isPrimary && last && last.lessonId === session.lessonId ? last : undefined;
    const left = resume?.remainingMinutes ?? session.minutes;
    return (
      <li
        key={`${session.lessonId}-${session.status}`}
        className={cn("grid grid-cols-[44px_1fr_auto] items-center gap-3.5 border-b border-line px-5 py-3.5 last:border-b-0", isPrimary && "bg-[color-mix(in_srgb,var(--color-brand-subtle)_45%,var(--color-surface))]")}
      >
        <span className={cn(
          "grid size-11 place-items-center rounded-[14px]",
          session.status === "DONE" ? "bg-pop text-on-pop"
            : session.lessonType === "QUIZ" ? "bg-pop-subtle text-on-pop"
            : session.lessonType === "ARTICLE" ? "bg-soft text-fg-muted"
            : "bg-brand-subtle text-brand",
        )}>
          <Icon aria-hidden className="size-5" />
        </span>
        <span className="min-w-0">
          <b className={cn("block truncate text-[15.5px] font-extrabold leading-snug", session.status === "DONE" ? "text-fg-subtle line-through" : "text-fg")}>{session.lessonTitle}</b>
          <small className="mt-1 block truncate text-[12.5px] font-semibold text-fg-subtle">
            {[t(`agenda.types.${session.lessonType ?? "VIDEO"}`), session.sectionTitle, resume?.positionSeconds ? t("agenda.resumeAt", { t: secondsToClock(resume.positionSeconds) }) : null].filter(Boolean).join(" · ")}
          </small>
        </span>
        {isPrimary && heroPrimary ? (
          <Badge tone="brand">{t("agenda.upNext", { m: left })}</Badge>
        ) : isPrimary ? (
          <Link to={lessonHref(session)} className="tactile inline-flex h-[46px] items-center gap-2 whitespace-nowrap rounded-[14px] bg-pop px-[18px] text-sm font-extrabold text-on-pop [--depth:var(--color-pop-depth)]">
            <Play aria-hidden className="size-4" />{t("agenda.continue", { m: left })}
          </Link>
        ) : (
          <span className="whitespace-nowrap text-[13px] font-bold text-fg-muted">{t("agenda.minutes", { m: session.minutes })}</span>
        )}
      </li>
    );
  };

  const variant = (icon: ReactNode, title: string, text: string, action?: ReactNode, ok?: boolean) => (
    <li className="flex items-center gap-4 border-b border-line px-5 py-6 last:border-b-0 max-sm:flex-wrap max-sm:gap-y-3">
      <span className={cn("grid size-[52px] shrink-0 place-items-center rounded-2xl", ok ? "bg-pop text-on-pop" : "bg-soft text-fg-muted")}>{icon}</span>
      <span className="min-w-0 flex-1 max-sm:basis-[calc(100%-68px)]">
        <b className="block text-[17px] font-extrabold leading-snug text-fg">{title}</b>
        <small className="mt-1 block text-[13px] font-semibold text-fg-subtle">{text}</small>
      </span>
      {action}
    </li>
  );
  const nextLink = next && !heroPrimary ? (
    <Link to={lessonHref(next.session)} className="inline-flex h-11 items-center whitespace-nowrap rounded-[14px] bg-surface px-4 max-sm:ml-[68px] text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
      {restToday ? t("rest.doNow") : t("done.more")}
    </Link>
  ) : undefined;

  return (
    <section className="mt-5 overflow-hidden rounded-[22px] bg-surface font-learn shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="m-0 text-lg font-extrabold leading-tight text-fg">{heading}</h2>
          {day.sessions.length > 0 ? (
            <small className="text-[13px] font-semibold text-fg-subtle">
              {courses.length === 1 ? t("agenda.subCourse", { n: day.sessions.length, m: minutes, course: courses[0] }) : t("agenda.sub", { n: day.sessions.length, m: minutes })}
            </small>
          ) : null}
        </div>
        <span className="flex-1" />
        {showBusyButton && heroPrimary ? (
          <Tooltip content={t("agenda.busyHint")}>
            <Button variant="soft" size="sm" disabled={busyPending} onClick={onBusy} aria-label={t("agenda.busyShort")} className="max-sm:w-9 max-sm:px-0"><CalendarX aria-hidden /><span className="max-sm:sr-only">{t("agenda.busyShort")}</span></Button>
          </Tooltip>
        ) : showBusyButton ? (
          <button type="button" disabled={busyPending} onClick={onBusy} className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-soft px-3 text-[12.5px] font-bold text-fg-muted hover:text-fg disabled:opacity-60">
            <CalendarX aria-hidden className="size-[15px]" />{t("agenda.busyButton")}
          </button>
        ) : null}
      </div>
      <ul className="m-0 list-none p-0">
        {restToday ? variant(<Coffee aria-hidden className="size-6" />, t("rest.title"),
          next ? t("rest.next", { day: long2(next.date), title: next.session.lessonTitle, m: next.session.minutes }) : "", nextLink) : null}
        {isToday && busyMoved !== undefined ? variant(<CalendarX aria-hidden className="size-6" />, t("busy.title", { n: busyMoved }), t("busy.text")) : null}
        {doneToday ? variant(<CircleCheck aria-hidden className="size-6" />, t("done.title", { m: minutes }),
          streak ? t("done.streak", { n: streak }) : "", nextLink, true) : null}
        {!restToday && busyMoved === undefined ? day.sessions.map(row) : null}
        {!restToday && busyMoved === undefined && day.sessions.length === 0 ? (
          <li className="px-5 py-8 text-center text-sm font-semibold text-fg-subtle">{t("agenda.empty")}</li>
        ) : null}
      </ul>
    </section>
  );
}

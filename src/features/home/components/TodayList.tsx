import { Link } from "react-router";
import { ArrowRight, CalendarPlus, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { StudyPlan } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/Badge";
import { ActivityRings, type ActivityRing } from "@/shared/ui/ActivityRings";
import { Button } from "@/shared/ui/Button";
import { RollingNumber } from "@/shared/ui/RollingNumber";
import { todayOf } from "../lib/home-data";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";


/** Today's sessions from the study plan: what is done, what is next, each one click from the player. */
export function TodayList({ plan, layout = "list", studiedMinutes = null }: { plan: StudyPlan | null; layout?: "list" | "row"; /** minutes studied today, from the activity summary; null while unknown */ studiedMinutes?: number | null }) {
  const { t } = useTranslation("learnerHome");
  const day = todayOf(plan);
  const sessions = day?.sessions ?? [];
  const done = sessions.filter((s) => s.status === "DONE").length;
  const left = sessions.filter((s) => s.status !== "DONE").reduce((sum, s) => sum + s.minutes, 0);
  const nextId = sessions.find((s) => s.status !== "DONE")?.lessonId;
  const goalMinutes = day?.capacityMinutes || plan?.minutesPerDay || 0;
  // no ring for review cards: the queue only counts what is still due, not what was done today
  const rings: (ActivityRing & { id: string })[] = [
    ...(studiedMinutes != null && goalMinutes > 0 ? [{ id: "minutes", value: studiedMinutes, goal: goalMinutes, tone: "brand" as const, label: t("today.rings.minutes") }] : []),
    { id: "lessons", value: done, goal: sessions.length, tone: "ok", label: t("today.rings.lessons") },
  ];

  const head = (
    <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 className="m-0 whitespace-nowrap text-lg font-extrabold text-fg">{t("today.title")}</h2>
      {sessions.length ? <span className="text-sm font-semibold text-fg-muted">{done === sessions.length ? t("today.allDone", { total: sessions.length }) : t("today.meta", { done, total: sessions.length, left })}</span> : null}
      <Link to="/my-learning" className="ml-auto inline-flex min-h-6 items-center gap-1 whitespace-nowrap text-sm font-bold text-brand hover:underline">{t("today.open")}<ArrowRight aria-hidden className="size-4" /></Link>
    </header>
  );

  if (!plan || !sessions.length) {
    return (
      <section className="flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-sm">
        {head}
        <p className="m-0 text-sm font-medium text-fg-muted">{plan ? t("today.rest") : t("today.noPlan")}</p>
        <Button asChild variant="soft" className="self-start">
          <Link to={plan ? "/courses" : "/my-learning"}>{plan ? null : <CalendarPlus aria-hidden />}{plan ? t("today.restCta") : t("today.noPlanCta")}</Link>
        </Button>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-sm">
      {head}
      <div className="flex items-center gap-4 rounded-lg bg-canvas px-4 py-3">
        <ActivityRings rings={rings} size={80} stroke={9} />
        <ul aria-label={t("today.rings.label")} className="m-0 grid min-w-0 list-none gap-1.5 p-0 text-sm font-medium text-fg-muted">
          {rings.map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <span aria-hidden className={cn("size-2 shrink-0 rounded-full", r.tone === "brand" ? "bg-brand" : "bg-ok")} />
              <span className="truncate">{r.label}</span>
              <b className="font-extrabold text-fg"><RollingNumber value={r.value} />/{r.goal}</b>
            </li>
          ))}
        </ul>
      </div>
      <ul className={cn("m-0 grid list-none gap-2 p-0", layout === "row" && "md:grid-cols-3")}>
        {sessions.map((s) => {
          const Icon = LESSON_KIND_ICON[s.lessonType ?? "VIDEO"];
          const isDone = s.status === "DONE";
          return (
            <li key={s.lessonId}>
              <Link
                to={`/learning/${s.courseId}?lessonId=${encodeURIComponent(s.lessonId)}`}
                className={cn("flex h-full items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-soft", s.lessonId === nextId ? "bg-brand-subtle" : "bg-canvas")}
              >
                <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-md", isDone ? "bg-pop text-on-pop" : "bg-surface text-brand shadow-xs")}>
                  {isDone ? <Check className="size-5" /> : <Icon className="size-5" />}
                </span>
                <span className="grid min-w-0 flex-1">
                  <b className={cn("truncate text-sm font-bold", isDone ? "text-fg-muted line-through" : "text-fg")}>{s.lessonTitle}</b>
                  <span className="truncate text-xs font-medium text-fg-muted">{t(`today.kind.${s.lessonType ?? "VIDEO"}`)} · {s.sectionTitle ?? s.courseTitle}</span>
                </span>
                {isDone ? <span className="sr-only">{t("today.done")}</span> : s.lessonId === nextId ? <Badge tone="brand">{t("today.next")}</Badge> : null}
                <span className="shrink-0 text-xs font-bold tabular-nums text-fg-muted">{t("hero.minutes", { n: s.minutes })}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

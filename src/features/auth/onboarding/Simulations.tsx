import { useQueries } from "@tanstack/react-query";
import { Captions, Eye, Play } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { formatNumber } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { ContentLanguage, CourseResponse, LearnerLevel, LearningGoal } from "@/shared/types";

/**
 * "Mô phỏng": each answer shows what it changes before the learner moves on. The frame replays its entrance
 * whenever the answer changes (the caller keys it by the answer).
 */
export function SimFrame({ children, caption, empty }: { children: ReactNode; caption?: ReactNode; empty?: boolean }) {
  const { t } = useTranslation("onboarding");
  return (
    <figure className={cn("m-0 grid gap-3 rounded-lg bg-soft p-4 transition-opacity duration-base", empty && "opacity-60")}>
      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle"><Eye aria-hidden className="size-4" />{t("v2.sim.label")}</span>
      <div className="min-w-0">{children}</div>
      <figcaption aria-live="polite" className="text-sm text-fg-muted">{empty ? t("v2.sim.pick") : caption}</figcaption>
    </figure>
  );
}

/** Goal: the path cinx lays out, three stops lighting up one after another. */
export function GoalSim({ goal }: { goal: LearningGoal | null }) {
  const { t } = useTranslation("onboarding");
  const stops = t(`v2.sim.goal.${goal ?? "CAREER_START"}`, { returnObjects: true }) as string[];
  return (
    <SimFrame empty={!goal} caption={t("v2.sim.goalCaption")}>
      <ol className="m-0 grid list-none grid-cols-3 gap-2 p-0">
        {stops.map((stop, k) => (
          <li key={stop} className="relative grid justify-items-center gap-2 text-center">
            {k > 0 ? <span aria-hidden className="ob-sim-line absolute right-1/2 top-4 h-0.5 w-full bg-brand/30" style={{ animationDelay: `${k * 220}ms` }} /> : null}
            <span className="ob-sim-node relative grid size-8 place-items-center rounded-full bg-brand text-sm font-bold text-on-brand" style={{ animationDelay: `${k * 220}ms` }}>{k + 1}</span>
            <span className="text-sm font-semibold leading-snug text-fg">{stop}</span>
          </li>
        ))}
      </ol>
    </SimFrame>
  );
}

const SKIPPED: Record<LearnerLevel, number> = { BEGINNER: 0, BASIC: 2, ADVANCED: 3 };

/** Level: a course outline where the lessons already known fade out and the start moves down. */
export function LevelSim({ level }: { level: LearnerLevel | null }) {
  const { t } = useTranslation("onboarding");
  const lessons = t("v2.sim.lessons", { returnObjects: true }) as string[];
  const skip = level ? SKIPPED[level] : 0;
  return (
    <SimFrame empty={!level} caption={skip ? t("v2.sim.levelSkip", { count: skip }) : t("v2.sim.levelStart")}>
      <ol className="m-0 grid list-none gap-1.5 p-0">
        {lessons.map((lesson, k) => {
          const skipped = k < skip;
          const start = k === skip;
          return (
            <li key={lesson} className={cn("ob-sim-row flex items-center gap-3 rounded-md bg-surface px-3 py-2 text-sm", skipped && "text-fg-subtle line-through decoration-fg-subtle/60", start && "ring-2 ring-brand")} style={{ animationDelay: `${k * 60}ms` }}>
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", skipped ? "bg-soft" : "bg-brand-subtle text-brand")}>{k + 1}</span>
              <span className="min-w-0 flex-1 truncate">{lesson}</span>
              {start && level ? <span className="shrink-0 text-xs font-semibold text-brand no-underline">{t("v2.sim.startHere")}</span> : null}
            </li>
          );
        })}
      </ol>
    </SimFrame>
  );
}

const DAYS = 7;
const STUDY_DAYS = 5;
/** A typical course on cinx runs about twenty hours. */
const COURSE_MINUTES = 20 * 60;

/** Minutes a day: the week as bars, and how long a typical course then takes. */
export function MinutesSim({ minutes }: { minutes: number | null }) {
  const { t } = useTranslation("onboarding");
  const value = minutes ?? 30;
  const days = t("v2.sim.days", { returnObjects: true }) as string[];
  const weekly = (value * STUDY_DAYS) / 60;
  const weeks = Math.ceil(COURSE_MINUTES / (value * STUDY_DAYS));
  return (
    <SimFrame empty={!minutes} caption={t("v2.sim.minutesCaption", { hours: formatNumber(Math.round(weekly * 10) / 10), weeks })}>
      <div className="grid h-28 grid-cols-7 items-end gap-2">
        {Array.from({ length: DAYS }, (_, k) => {
          const on = k < STUDY_DAYS;
          return (
            <div key={k} className="grid h-full grid-rows-[minmax(0,1fr)_auto] justify-items-center gap-1.5">
              <span className="flex h-full w-full items-end">
                <span className={cn("ob-sim-bar block w-full rounded-sm", on ? "bg-brand" : "bg-line")} style={{ height: on ? `${Math.max(12, (value / 120) * 100)}%` : "8%", animationDelay: `${k * 50}ms` }} />
              </span>
              <span className="text-xs text-fg-subtle">{days[k]}</span>
            </div>
          );
        })}
      </div>
    </SimFrame>
  );
}

/** Language: a lesson frame whose subtitle line follows the choice. */
export function LanguageSim({ language }: { language: ContentLanguage | null }) {
  const { t } = useTranslation("onboarding");
  const lines = language === "EN" ? [t("v2.sim.subEn")] : language === "BOTH" ? [t("v2.sim.subVi"), t("v2.sim.subEn")] : [t("v2.sim.subVi")];
  return (
    <SimFrame empty={!language} caption={t(`v2.sim.lang.${language ?? "VI"}`)}>
      <div className="relative grid aspect-video max-h-40 w-full place-items-center overflow-hidden rounded-md bg-ink">
        <span aria-hidden className="absolute inset-0 bg-gradient-to-br from-brand/40 to-transparent" />
        <span className="relative grid size-11 place-items-center rounded-full bg-white/15 text-white"><Play aria-hidden className="size-5 fill-white" /></span>
        <span className="absolute inset-x-3 bottom-3 grid justify-items-center gap-1">
          {lines.map((line) => <span key={line} className="ob-sim-row rounded-sm bg-ink/80 px-2 py-0.5 text-center text-xs text-white">{line}</span>)}
        </span>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-sm bg-white/15 px-1.5 py-0.5 text-xs font-semibold text-white"><Captions aria-hidden className="size-3.5" />{language === "BOTH" ? "VI + EN" : language ?? "VI"}</span>
      </div>
    </SimFrame>
  );
}

/** Topics: real covers from the chosen topics, fanned into a stack, with how many courses fit. */
export function TopicsSim({ ids, count }: { ids: string[]; count: number }) {
  const { t } = useTranslation("onboarding");
  const results = useQueries({
    queries: ids.slice(0, 3).map((categoryId) => ({
      queryKey: ["onboarding", "suggested", categoryId],
      queryFn: async () => (await CourseApi.getAllCourses({ categoryId, size: 2 })).data ?? [],
      staleTime: 5 * 60_000,
    })),
  });
  const covers = results.flatMap((r) => r.data ?? []).filter((c: CourseResponse) => c.images?.[0]?.imageUrl).slice(0, 4);
  return (
    <SimFrame empty={ids.length === 0} caption={<><b className="font-semibold text-brand">{t("v2.courses", { count })}</b> {t("v2.sim.topicsCaption")}</>}>
      <div className="relative mx-auto h-28 w-full max-w-xs">
        {(covers.length ? covers : [null, null, null]).map((course, k, all) => (
          <span
            key={course?.id ?? k}
            className="ob-sim-card absolute left-1/2 top-2 block h-24 w-40 overflow-hidden rounded-md bg-surface shadow-md ring-2 ring-surface"
            style={{ transform: `translateX(-50%) translateX(${(k - (all.length - 1) / 2) * 34}px) rotate(${(k - (all.length - 1) / 2) * 6}deg)`, animationDelay: `${k * 80}ms` }}
          >
            {course ? <img src={course.images?.[0]?.imageUrl ?? undefined} alt="" className="size-full object-cover" /> : <span className="block size-full bg-line" />}
          </span>
        ))}
      </div>
    </SimFrame>
  );
}

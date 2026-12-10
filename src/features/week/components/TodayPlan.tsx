import { LiveAtCampusCard } from "@/features/campus/entry";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Coffee, Flag, Play, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TryQuiz } from "@/features/catalog/components/landing/TryQuiz";
import { WeekCard } from "@/features/my-learning/components/WeekCard";
import { percentOf, useActivitySummary } from "@/features/my-learning/lib/my-learning-data";
import { EnrollmentApi } from "@/shared/api/endpoints/enrollment-api";
import { LearningPathApi, StreakApi } from "@/shared/api/endpoints/learning-api";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { toApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { MyCourse } from "@/shared/types/my-learning";
import type { PlanSession, StudyPlan, UpsertStudyPlan } from "@/shared/types/study-plan";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { addDays, dayMonth, fullDate } from "../lib/dates";
import { lessonHref, usePlanPreview } from "../lib/plan";
import { DayAgenda } from "./DayAgenda";
import { PlanSettingsDialog } from "./PlanSettingsDialog";
import { ProfileInvite } from "./ProfileInvite";
import { RecommendedRow } from "./RecommendedRow";
import { PlanSetupCard } from "./PlanSetupCard";
import { ReviewCard } from "./ReviewCard";
import { WeekStrip } from "./WeekStrip";

const CURRENT = "current";
const FINISH_ROW = "flex items-center gap-2.5 rounded-lg bg-surface px-4 py-3 text-sm font-semibold text-fg-muted shadow-sm hover:text-fg";

/** The first lesson still planned after today in this plan's week. */
function nextAfterToday(plan: StudyPlan): { date: string; session: PlanSession } | undefined {
  for (const day of plan.week.days) {
    if (day.date <= plan.today) continue;
    const session = day.sessions.find((s) => s.status === "PLANNED");
    if (session) return { date: day.date, session };
  }
  return undefined;
}

async function orNullOn404<T>(load: () => Promise<{ data?: T }>) {
  try {
    return (await load()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

interface TodayPlanProps {
  /** The learner's given name. */
  name: string;
  /** The library, for the hero's cover and course progress. */
  courses: MyCourse[];
  /** What the page shows when the plan fails: today's hero and the week card as before. */
  fallback: ReactNode;
  /** Today's hero without a plan, shown beside the setup card. */
  fallbackHero: ReactNode;
}

/**
 * "Tuần của tôi" folded into "Học tập của tôi" (UI v2). One hero carries the day's single primary
 * action (also on a rest day); the week card, the strip and the day's sessions follow; review and the daily quiz sit beside.
 */
export function TodayPlan({ name, courses, fallback, fallbackHero }: TodayPlanProps) {
  const { t } = useTranslation(["myLearning", "week"]);
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [weekStart, setWeekStart] = useState<string | undefined>();
  const [selected, setSelected] = useState<string | undefined>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<{ date: string; moved: number } | null>(null);
  const [busyPending, setBusyPending] = useState(false);

  const plan = useQuery({
    queryKey: ["study-plan", weekStart ?? CURRENT],
    queryFn: async ({ signal }) => (await StudyPlanApi.get(weekStart, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    placeholderData: (previous) => previous,
  });
  // the hero speaks for this week whichever week the strip shows; with nothing left this week it offers next week's first lesson
  const currentWeek = useQuery({
    queryKey: ["study-plan", CURRENT],
    queryFn: async ({ signal }) => (await StudyPlanApi.get(undefined, { signal })).data ?? null,
    enabled: weekStart !== undefined,
    retry: false,
  });
  const heroPlan = weekStart === undefined ? plan.data : currentWeek.data;
  const laterThisWeek = heroPlan ? nextAfterToday(heroPlan) : undefined;
  const following = heroPlan ? addDays(heroPlan.week.from, 7) : undefined;
  const nextWeek = useQuery({
    queryKey: ["study-plan", following],
    queryFn: async ({ signal }) => (await StudyPlanApi.get(following, { signal })).data ?? null,
    enabled: !!heroPlan && !laterThisWeek,
    retry: false,
  });
  const heroNext = laterThisWeek ?? (nextWeek.data ? nextAfterToday(nextWeek.data) : undefined);
  const noPlan = plan.isError && toApiError(plan.error)?.status === 404;
  const owned = useQuery({ queryKey: ["enrollments", "courses"], queryFn: () => EnrollmentApi.getEnrolledCourses(), enabled: settingsOpen || noPlan });
  const activePath = useQuery({ queryKey: ["learning-paths", "active"], queryFn: () => orNullOn404(() => LearningPathApi.getActiveLearningPath()), enabled: noPlan, retry: false });
  const last = useQuery({ queryKey: ["learning", "last-activity"], queryFn: () => orNullOn404(() => StudyPlanApi.lastActivity()), retry: false });
  const streak = useQuery({ queryKey: ["learning", "streak"], queryFn: async () => (await StreakApi.getMyStreak()).data ?? null, retry: false, staleTime: 5 * 60 * 1000 });
  const activity = useActivitySummary();

  async function save(value: UpsertStudyPlan) {
    setSaving(true);
    try {
      const saved = (await StudyPlanApi.save(value)).data;
      setWeekStart(undefined);
      if (saved) queryClient.setQueryData(["study-plan", CURRENT], saved);
      await queryClient.invalidateQueries({ queryKey: ["study-plan"] });
      setSettingsOpen(false);
      addToast(t("week:toast.updated", { date: saved ? fullDate(saved.finishDate) : "" }), "success");
    } catch {
      addToast(t("week:toast.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function markBusy(current: StudyPlan) {
    setBusyPending(true);
    try {
      const result = (await StudyPlanApi.addDayOff(current.today)).data;
      if (!result) return;
      setBusy({ date: current.today, moved: result.moved });
      queryClient.setQueryData(["study-plan", CURRENT], result.plan);
      const undo = async () => {
        const restored = (await StudyPlanApi.removeDayOff(current.today)).data;
        if (restored) queryClient.setQueryData(["study-plan", CURRENT], restored);
        setBusy(null);
      };
      addToast(t("week:busy.title", { n: result.moved }), "info", undefined, 6000, { label: t("week:busy.undo"), onClick: () => void undo() });
    } catch {
      addToast(t("week:toast.busyFailed"), "error");
    } finally {
      setBusyPending(false);
    }
  }

  if (plan.isPending) {
    return (
      <div className="mt-7 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4.5 max-lg:grid-cols-1">
        <Skeleton className="h-60 rounded-xl" /><Skeleton className="h-60 rounded-xl" />
      </div>
    );
  }
  if (noPlan) {
    const choices = (owned.data ?? []).filter((e) => e.course.id).map((e) => ({ id: e.course.id!, title: e.course.title ?? "" }));
    return (
      <div className="mt-7 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-start gap-4.5 max-lg:grid-cols-1">
        {fallbackHero}
        <div className="[&>section]:mt-0">
          <PlanSetupCard pathTitle={activePath.data?.title ?? null} courses={choices} saving={saving} onCreate={(value) => void save(value)} />
        </div>
      </div>
    );
  }
  if (plan.isError || !plan.data) return <>{fallback}</>;

  const data = plan.data;
  const days = data.week.days;
  const today = data.today;
  const todayDay = days.find((d) => d.date === today);
  const shownDate = selected && days.some((d) => d.date === selected) ? selected : todayDay ? today : days[0].date;
  const shownDay = days.find((d) => d.date === shownDate)!;
  const studied = activity.data?.weekStart === data.week.from ? Object.fromEntries(activity.data.days.map((d) => [d.date, Math.round(d.seconds / 60)])) : undefined;
  const weekSeconds = activity.data ? activity.data.days.reduce((sum, d) => sum + d.seconds, 0) : null;
  const goalMinutes = days.reduce((sum, d) => sum + (d.free && !d.dayOff ? d.capacityMinutes ?? 0 : 0), 0);

  const next = nextAfterToday(data);
  const settingsInitial: UpsertStudyPlan = { source: data.source, courseIds: data.source === "COURSES" ? data.courses.map((c) => c.courseId) : [], freeDays: data.freeDays, minutesPerDay: data.minutesPerDay };
  const ownedCourses = (owned.data ?? []).filter((e) => e.course.id).map((e) => ({ id: e.course.id!, title: e.course.title ?? "", thumbnailUrl: e.course.images?.[0]?.imageUrl }));
  const finish = (
    <>
      <Flag aria-hidden className="size-4 text-brand" />
      <span>{t("plan.finish", { date: fullDate(data.finishDate) })}</span>
      {data.lateDays > 0 ? <span className="font-bold text-warn-strong">· {t("plan.finishLate", { n: data.lateDays })}</span> : null}
      <ChevronRight aria-hidden className="ml-auto size-4" />
    </>
  );

  return (
    <>
      <div className="mt-7 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4.5 max-lg:grid-cols-1">
        <PlanHero data={heroPlan ?? data} name={name} courses={courses} next={heroNext} />
        <div className="grid gap-3">
          <WeekCard weekSeconds={weekSeconds} goalMinutes={goalMinutes} days={[]} today={today} streak={streak.data ? streak.data.currentStreak ?? 0 : null} />
          {/* the finish date belongs to the path when the plan follows one, otherwise to the plan's own settings */}
          {data.source === "PATH" ? (
            <Link to="/learning-paths" className={FINISH_ROW}>{finish}</Link>
          ) : (
            <Button variant="ghost" onClick={() => setSettingsOpen(true)} className={cn(FINISH_ROW, "h-auto w-full justify-start hover:bg-surface")}>{finish}</Button>
          )}
        </div>
      </div>

      <div className="mt-7 grid grid-cols-[minmax(0,1fr)_360px] items-start gap-6 max-lg:grid-cols-1">
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-1.5">
            <h2 className="m-0 text-xl font-extrabold tracking-tight">
              {t(todayDay ? "plan.weekTitle" : "plan.weekOther", { from: dayMonth(data.week.from), to: dayMonth(data.week.to) })}
            </h2>
            <Tooltip content={t("week:week.prev")}>
              <Button variant="ghost" size="iconSm" aria-label={t("week:week.prev")} onClick={() => { setSelected(undefined); setWeekStart(addDays(data.week.from, -7)); }}><ChevronLeft /></Button>
            </Tooltip>
            <Tooltip content={t("week:week.next")}>
              <Button variant="ghost" size="iconSm" aria-label={t("week:week.next")} onClick={() => { setSelected(undefined); setWeekStart(addDays(data.week.from, 7)); }}><ChevronRight /></Button>
            </Tooltip>
            <span className="flex-1" />
            <Tooltip content={t("plan.settings")}>
              <Button variant="secondary" size="icon" aria-label={t("plan.settings")} onClick={() => setSettingsOpen(true)}><SlidersHorizontal /></Button>
            </Tooltip>
          </div>
          <div className={cn("transition-opacity duration-base", plan.isPlaceholderData && "opacity-60")}>
            <WeekStrip days={days} today={today} selected={shownDate} studied={studied} onSelect={setSelected} />
            <DayAgenda
              day={shownDay}
              isToday={shownDate === today}
              next={next}
              last={last.data}
              busyMoved={busy && shownDate === busy.date ? busy.moved : undefined}
              streak={streak.data?.currentStreak}
              busyPending={busyPending}
              onBusy={() => void markBusy(data)}
              heroPrimary
            />
          </div>
          {data.lateDays > 0 && !busy ? <CatchUp data={data} initial={settingsInitial} saving={saving} onSave={(v) => void save(v)} /> : null}
          <RecommendedRow />
        </div>
        <aside className="grid gap-3.5 lg:sticky lg:top-22">
          <LiveAtCampusCard />
          <ReviewCard />
          <TryQuiz compact title={t("week:side.quiz")} />
          <ProfileInvite />
        </aside>
      </div>

      {settingsOpen ? (
        <PlanSettingsDialog
          initial={settingsInitial}
          currentFinish={data.finishDate}
          pathTitle={data.pathTitle}
          courses={ownedCourses}
          saving={saving}
          onClose={() => setSettingsOpen(false)}
          onSave={(value) => void save(value)}
        />
      ) : null}
    </>
  );
}

/** The dark hero of "Học tập của tôi", driven by today's plan: one primary action, a rest day included. */
function PlanHero({ data, name, courses, next }: { data: StudyPlan; name: string; courses: MyCourse[]; next?: { date: string; session: PlanSession } }) {
  const { t } = useTranslation(["myLearning", "week"]);
  const ref = useRef<HTMLElement>(null);
  const [out, setOut] = useState(false);
  // on a phone the primary action follows as a small pill once the hero scrolls away
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setOut(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const todayDay = data.week.days.find((d) => d.date === data.today);
  const sessions = todayDay?.sessions ?? [];
  const planned = sessions.filter((s) => s.status === "PLANNED");
  const leftMinutes = planned.reduce((sum, s) => sum + s.minutes, 0);
  const rest = !todayDay || ((todayDay.dayOff || !todayDay.free) && sessions.length === 0);
  const done = !rest && sessions.length > 0 && planned.length === 0;
  // a rest day or a finished day still offers the next lesson, so the first screen always has one action (U1)
  const session = planned[0] ?? next?.session;
  const course = courses.find((c) => c.courseId === session?.courseId);
  const pct = course ? percentOf(course) : null;

  const eyebrow = rest ? t("plan.eyebrowRest") : done ? t("plan.eyebrowDone") : t("plan.eyebrowLeft", { done: sessions.length - planned.length, n: sessions.length, m: leftMinutes });
  const title = rest ? t("plan.restTitle", { name }) : done ? t("plan.doneTitle", { name }) : name ? t("hero.greeting", { name }) : t("hero.greetingNoName");
  const cta = rest ? t("plan.studyAhead") : done ? t("plan.studyMore") : t("hero.resume");
  const band = "relative grid grid-cols-[minmax(0,1fr)_260px] overflow-hidden rounded-xl text-white shadow-lg max-sm:grid-cols-1";
  const bg = { background: "radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--color-brand) 85%, #7c3aed) 0%, var(--color-ink) 65%)" };

  return (
    <section ref={ref} className={band} style={bg}>
      {session && out ? (
        <div data-pinned-bar className="pointer-events-none fixed inset-x-0 bottom-(--bottom-offset) z-fab flex justify-center pb-3 md:hidden">
          <Link to={lessonHref(session)} className="tactile pointer-events-auto inline-flex h-11 max-w-[calc(100vw-32px)] items-center gap-2 rounded-full bg-pop px-4 text-sm font-extrabold text-on-pop shadow-lg animate-sheet-up [--depth:var(--color-pop-depth)]">
            <Play aria-hidden className="size-4 shrink-0" /><span className="truncate">{cta} · {session.lessonTitle}</span>
          </Link>
        </div>
      ) : null}
      <div className="flex min-w-0 flex-col gap-2.5 px-7 py-6.5 max-sm:px-5 max-sm:py-5">
        <small className="text-xs font-extrabold tracking-wide text-pop">{eyebrow}</small>
        <h1 className="m-0 text-3xl font-extrabold leading-tight tracking-tight max-sm:text-2xl">{title}</h1>
        {session ? (
          <>
            <h2 className="m-0 mt-1 text-lg font-extrabold leading-snug">{session.lessonTitle}</h2>
            <span className="text-sm font-semibold leading-snug text-white/80">
              {[session.courseTitle, t("week:agenda.minutes", { m: session.minutes })].filter(Boolean).join(" · ")}
            </span>
          </>
        ) : rest ? <span className="text-sm font-semibold text-white/80">{t("plan.restText")}</span> : null}
        <div className="mt-auto flex flex-wrap items-center gap-3.5 pt-2">
          {session ? (
            <Link to={lessonHref(session)} className="tactile inline-flex h-13 items-center gap-2 rounded-2xl bg-pop px-6 text-base font-extrabold text-on-pop [--depth:var(--color-pop-depth)]">
              {rest ? <Coffee aria-hidden className="size-4.5" /> : <Play aria-hidden className="size-4.5" />}{cta}
            </Link>
          ) : null}
          {!rest && sessions.length ? (
            <span className="flex items-center gap-1.5" aria-label={eyebrow}>
              {sessions.map((s) => <i key={s.lessonId} className={cn("block h-2 w-8 rounded-full", s.status === "DONE" ? "bg-pop" : "bg-white/25")} />)}
            </span>
          ) : null}
          {pct != null ? <span className="text-xs font-bold text-white/70">{t("hero.progress", { pct, done: course!.completedItems, total: course!.totalItems })}</span> : null}
        </div>
      </div>
      <div className="relative max-sm:hidden">
        {course?.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" className="absolute inset-0 size-full object-cover [mask-image:linear-gradient(90deg,transparent,#000_45%)]" /> : null}
      </div>
    </section>
  );
}

/** Late: the two remedies as real buttons, each with the finish date it would give (from the plan preview). */
function CatchUp({ data, initial, saving, onSave }: { data: StudyPlan; initial: UpsertStudyPlan; saving: boolean; onSave: (value: UpsertStudyPlan) => void }) {
  const { t } = useTranslation(["myLearning", "week"]);
  const longDays = t("week:week.weekdays", { returnObjects: true }) as string[];
  const firstRestDay = [1, 2, 3, 4, 5, 6, 7].find((d) => !data.freeDays.includes(d));
  const raise: UpsertStudyPlan = { ...initial, minutesPerDay: Math.min(120, data.minutesPerDay + 10) };
  const addDay: UpsertStudyPlan = { ...initial, freeDays: firstRestDay ? [...data.freeDays, firstRestDay].sort((a, b) => a - b) : data.freeDays };
  const raisePreview = usePlanPreview(raise, data.minutesPerDay < 120).preview;
  const dayPreview = usePlanPreview(addDay, Boolean(firstRestDay)).preview;
  const option = (label: string, value: UpsertStudyPlan, finish?: string) => (
    <Button variant="secondary" disabled={saving} onClick={() => onSave(value)} className="justify-between gap-3">
      {label}{finish ? <span className="text-sm font-medium text-fg-muted">→ {dayMonth(finish)}</span> : null}
    </Button>
  );
  return (
    // wraps by the room it has, not the screen: the assistant's column can narrow the page
    <section aria-live="polite" className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-warn-subtle p-4">
      <div className="min-w-60 flex-1">
        <p className="m-0 flex items-center gap-2 text-base font-extrabold text-warn-strong"><Flag aria-hidden className="size-4" />{t("plan.catchUpTitle", { n: data.lateDays })}</p>
        <p className="m-0 mt-0.5 text-sm font-semibold text-fg-muted">{t("plan.catchUpPick")}</p>
      </div>
      <div className="flex flex-wrap gap-2 max-md:grid">
        {data.minutesPerDay < 120 ? option(t("week:late.raise", { m: raise.minutesPerDay }), raise, raisePreview?.finishDate) : null}
        {firstRestDay ? option(t("week:late.addDay", { day: longDays[firstRestDay - 1] }), addDay, dayPreview?.finishDate) : null}
      </div>
    </section>
  );
}

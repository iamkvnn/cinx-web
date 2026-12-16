import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, ChevronLeft, ChevronRight, Flame, RefreshCw, Route, SlidersHorizontal, Trophy, WifiOff } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { TryQuiz } from "@/features/catalog/components/landing/TryQuiz";
import { myLearningKeys, percentOf, useActivitySummary } from "@/features/my-learning/lib/my-learning-data";
import { useCurrentUser } from "@/features/profile/api/queries";
import { EnrollmentApi } from "@/shared/api/endpoints/enrollment-api";
import { LearningPathApi, MyCoursesApi, StreakApi } from "@/shared/api/endpoints/learning-api";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { cn } from "@/shared/lib/utils";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { useToastStore } from "@/shared/stores/toast-store";
import type { PlanSession, StudyPlan, UpsertStudyPlan } from "@/shared/types/study-plan";
import { RollingNumber } from "@/shared/ui/RollingNumber";
import { useCollapsingTitle } from "@/shared/ui/use-collapsing-title";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { DayAgenda } from "../components/DayAgenda";
import { PlanSettingsDialog } from "../components/PlanSettingsDialog";
import { PlanSetupCard } from "../components/PlanSetupCard";
import { ReminderSettings } from "../components/ReminderSettings";
import { ProfileInvite } from "../components/ProfileInvite";
import { ReviewCard } from "../components/ReviewCard";
import { RecommendedRow } from "../components/RecommendedRow";
import { RoadToFinish, type Milestone } from "../components/RoadToFinish";
import { WeekStrip } from "../components/WeekStrip";
import { addDays, dayMonth, daysBetween, fullDate } from "../lib/dates";
import { track } from "@/shared/analytics";

const CURRENT = "current";

/** 404 is an answer here (no plan / no activity / no path), not an error. */
async function orNullOn404<T>(load: () => Promise<{ data?: T }>) {
  try {
    return (await load()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

function plannedByDate(plan: StudyPlan) {
  return Object.fromEntries(plan.week.days.map((d) => [d.date, d.sessions.filter((s) => s.status === "PLANNED").length]));
}

/** "/" for an onboarded learner (ui-spec-week.md): the 3D road to the finish, the week strip and today's sessions. */
export function WeekPage() {
  const { t } = useTranslation(["week", "common"]);
  usePageTitle(t("title"));
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const reduced = useReducedMotion();
  const { data: user } = useCurrentUser();

  const [weekStart, setWeekStart] = useState<string | undefined>();
  const [selected, setSelected] = useState<string | undefined>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<{ date: string; moved: number; badges: Record<string, number>; finishBefore: string } | null>(null);
  const [busyPending, setBusyPending] = useState(false);

  const plan = useQuery({
    queryKey: ["study-plan", weekStart ?? CURRENT],
    queryFn: async ({ signal }) => (await StudyPlanApi.get(weekStart, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    placeholderData: (previous) => previous,
  });
  const noPlan = plan.isError && toApiError(plan.error)?.status === 404;
  const needSources = noPlan || settingsOpen;
  const owned = useQuery({
    queryKey: ["enrollments", "courses"],
    queryFn: () => EnrollmentApi.getEnrolledCourses(),
    enabled: needSources,
  });
  // per-course progress for the road's stops before a plan exists; same cache as "Học tập của tôi"
  const progress = useQuery({
    queryKey: myLearningKeys.courses,
    queryFn: async ({ signal }) => (await MyCoursesApi.list({ signal })).data ?? [],
    enabled: noPlan,
  });
  const activePath = useQuery({
    queryKey: ["learning-paths", "active"],
    queryFn: () => orNullOn404(() => LearningPathApi.getActiveLearningPath()),
    enabled: needSources,
    retry: false,
  });
  const last = useQuery({ queryKey: ["learning", "last-activity"], queryFn: () => orNullOn404(() => StudyPlanApi.lastActivity()), retry: false });
  const streak = useQuery({
    queryKey: ["learning", "streak"],
    queryFn: async () => (await StreakApi.getMyStreak()).data ?? null,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  // time actually studied, the same figure My learning shows; it covers the current week only
  const activity = useActivitySummary();

  const name = user?.name?.trim().split(/\s+/).pop() ?? "";
  const ownedCourses = (owned.data ?? []).filter((e) => e.course.id).map((e) => ({ id: e.course.id!, title: e.course.title ?? "", thumbnailUrl: e.course.images?.[0]?.imageUrl }));
  const pathTitle = activePath.data?.title ?? null;

  async function save(value: UpsertStudyPlan, kind: "created" | "updated") {
    setSaving(true);
    try {
      const saved = (await StudyPlanApi.save(value)).data;
      setWeekStart(undefined);
      setBusy(null);
      if (saved) queryClient.setQueryData(["study-plan", CURRENT], saved);
      await queryClient.invalidateQueries({ queryKey: ["study-plan"] });
      setSettingsOpen(false);
      track("learning_action_completed", { action: "study_plan_set" });
      addToast(t(`toast.${kind}`, { date: saved ? fullDate(saved.finishDate) : "" }), "success");
    } catch {
      addToast(t("toast.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function markBusy(current: StudyPlan) {
    setBusyPending(true);
    try {
      const result = (await StudyPlanApi.addDayOff(current.today)).data;
      if (!result) return;
      const before = plannedByDate(current);
      const after = plannedByDate(result.plan);
      const badges = Object.fromEntries(Object.entries(after).filter(([date, n]) => n > (before[date] ?? 0)).map(([date, n]) => [date, n - (before[date] ?? 0)]));
      setBusy({ date: current.today, moved: result.moved, badges, finishBefore: current.finishDate });
      setWeekStart(undefined);
      queryClient.setQueryData(["study-plan", CURRENT], result.plan);
    } catch {
      addToast(t("toast.busyFailed"), "error");
    } finally {
      setBusyPending(false);
    }
  }

  async function undoBusy() {
    if (!busy) return;
    try {
      const restored = (await StudyPlanApi.removeDayOff(busy.date)).data;
      if (restored) queryClient.setQueryData(["study-plan", CURRENT], restored);
      setBusy(null);
    } catch {
      addToast(t("toast.busyFailed"), "error");
    }
  }

  // ---------------------------------------------------------------- states

  let body;
  if (plan.isPending || (noPlan && (owned.isPending || activePath.isPending))) {
    body = <WeekSkeleton />;
  } else if (noPlan && ownedCourses.length === 0 && !pathTitle) {
    body = (
      <Shell hello={name} helloText={t("sub.noCourse")} streak={streak.data}>
        <StateCard
          framed
          className="mt-5"
          icon={<Route aria-hidden />}
          title={t("empty.title")}
          text={t("empty.text")}
          actions={
            <>
              <Link to="/courses" className="tactile inline-flex h-11 items-center rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">{t("empty.paths")}</Link>
              <Link to="/courses" className="inline-flex h-11 items-center rounded-[14px] px-4 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("empty.explore")}</Link>
            </>
          }
        />
        <RecommendedRow />
      </Shell>
    );
  } else if (noPlan) {
    const progressOf = new Map((progress.data ?? []).map((c) => [c.courseId, percentOf(c)]));
    const milestones: Milestone[] = ownedCourses.map((c) => ({ courseId: c.id, title: c.title, thumbnailUrl: c.thumbnailUrl, percent: progressOf.get(c.id) ?? 0 }));
    body = (
      <>
        <RoadToFinish
          title={t("h1.noplan", { name })}
          subtitle={<><Trans t={t} i18nKey={pathTitle ? "sub.path" : "sub.courses"} values={{ path: pathTitle, x: 1, n: pathTitle ? milestones.length : ownedCourses.length }} components={{ b: <b className="text-fg" /> }} />{t("sub.noSchedule")}</>}
          milestones={milestones}
          finish={{ tone: "none", caption: t("finish.none") }}
          avatarUrl={user?.avatarUrl}
          label={t("h1.noplan", { name })}
          animate={!reduced}
        />
        <Columns side={<SideBoxes streak={streak.data} />}>
          <PlanSetupCard pathTitle={pathTitle} courses={ownedCourses} saving={saving} onCreate={(value) => void save(value, "created")} />
          <RecommendedRow />
        </Columns>
      </>
    );
  } else if (plan.isError || !plan.data) {
    body = (
      <Shell hello={name} helloText="" streak={streak.data}>
        <StateCard
          framed
          tone="error"
          className="mt-5"
          icon={<WifiOff aria-hidden />}
          title={t("error.title")}
          text={t("error.text")}
          actions={
            <>
              <button type="button" disabled={plan.isFetching} onClick={() => plan.refetch()} className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
                <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
              </button>
              <Link to="/my-learning" className="inline-flex h-11 items-center rounded-[14px] px-4 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("error.myLearning")}</Link>
            </>
          }
        />
      </Shell>
    );
  } else {
    body = renderPlan(plan.data);
  }

  // a render function, not a component: a component declared here would remount (and replay the road) every render
  function renderPlan(data: StudyPlan) {
    const today = data.today;
    const days = data.week.days;
    const todayDay = days.find((d) => d.date === today);
    const shownDate = selected && days.some((d) => d.date === selected) ? selected : todayDay ? today : days[0].date;
    const shownDay = days.find((d) => d.date === shownDate)!;
    const studied = activity.data?.weekStart === data.week.from
      ? Object.fromEntries(activity.data.days.map((d) => [d.date, Math.round(d.seconds / 60)]))
      : undefined;
    const finished = data.remainingLessons === 0 && data.courses.length > 0;
    const late = data.lateDays > 0;
    const leftToday = todayDay ? todayDay.sessions.filter((s) => s.status === "PLANNED").reduce((sum, s) => sum + s.minutes, 0) : 0;
    const restToday = todayDay ? (todayDay.dayOff || !todayDay.free) && todayDay.sessions.length === 0 : false;
    const doneToday = todayDay ? todayDay.sessions.length > 0 && leftToday === 0 : false;

    let next: { date: string; session: PlanSession } | undefined;
    for (const day of days) {
      if (day.date <= today) continue;
      const session = day.sessions.find((s) => s.status === "PLANNED");
      if (session) { next = { date: day.date, session }; break; }
    }

    const milestones: Milestone[] = data.courses.map((c) => ({
      courseId: c.courseId,
      title: c.title ?? "",
      thumbnailUrl: c.thumbnailUrl,
      percent: c.totalItems ? Math.round((c.completedItems / c.totalItems) * 100) : 0,
    }));
    const currentIndex = milestones.findIndex((m) => m.percent < 100);
    const current = currentIndex >= 0 ? milestones[currentIndex] : undefined;
    const title = finished ? t("h1.finished", { name })
      : !todayDay ? t("h1.plain", { name })
      : restToday || busy ? t("h1.rest", { name })
      : doneToday ? t("h1.done", { name })
      : t("h1.left", { name, m: leftToday });
    const subtitle = (
      <>
        <Trans
          t={t}
          i18nKey={data.source === "PATH" && data.pathTitle ? "sub.path" : "sub.courses"}
          values={{ path: data.pathTitle, x: Math.min(milestones.length, (currentIndex >= 0 ? currentIndex : milestones.length - 1) + 1), n: milestones.length }}
          components={{ b: <b className="text-fg" /> }}
        />
        {t("sub.rhythm", { d: data.freeDays.length, m: data.minutesPerDay })}
      </>
    );
    const finish = finished ? { date: fullDate(data.finishDate), tone: "done" as const, caption: t("finish.done") }
      : late ? { date: fullDate(data.finishDate), tone: "late" as const, caption: t("finish.late", { n: data.lateDays }) }
      : { date: fullDate(data.finishDate), tone: "ok" as const, caption: t("finish.ok") };

    const isThisWeek = Boolean(todayDay);
    const longDays = t("week.weekdays", { returnObjects: true }) as string[];
    const firstRestDay = [1, 2, 3, 4, 5, 6, 7].find((d) => !data.freeDays.includes(d));
    const settingsInitial: UpsertStudyPlan = {
      source: data.source,
      courseIds: data.source === "COURSES" ? data.courses.map((c) => c.courseId) : [],
      freeDays: data.freeDays,
      minutesPerDay: data.minutesPerDay,
    };

    return (
      <>
        <RoadToFinish
          title={title}
          subtitle={subtitle}
          milestones={milestones}
          finish={finish}
          avatarUrl={user?.avatarUrl}
          label={t("road.label", {
            path: data.pathTitle ?? t("setup.sourceCourses"),
            x: milestones.filter((m) => m.percent >= 100).length,
            n: milestones.length,
            current: current?.title ?? "",
            p: current?.percent ?? 100,
            date: fullDate(data.finishDate),
          })}
          animate={!reduced}
        />
        <Columns
          side={
            <SideBoxes streak={streak.data}>
              {!finished ? (
                <section className="rounded-[22px] bg-surface p-[18px] shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
                  <h2 className="m-0 mb-2.5 flex items-center text-xs font-extrabold tracking-[.05em] text-fg-subtle">
                    {t("side.plan")}
                    <button type="button" onClick={() => setSettingsOpen(true)} className="-my-1 ml-auto py-1 text-brand hover:underline">{t("side.change")}</button>
                  </h2>
                  <p className="m-0 text-[13.5px] font-semibold leading-normal text-fg-muted">
                    <Trans t={t} i18nKey="side.planText" values={{ m: data.minutesPerDay, date: fullDate(data.finishDate) }} components={{ b: <b className="text-fg" /> }} />
                  </p>
                  <div className="mt-2.5 flex gap-[5px]">
                    {(t("week.days", { returnObjects: true }) as string[]).map((d, i) => (
                      <span key={d} className={cn("grid h-[30px] flex-1 place-items-center rounded-[9px] text-[11.5px] font-extrabold", data.freeDays.includes(i + 1) ? "bg-brand-subtle text-brand" : "bg-soft text-fg-subtle")}>{d}</span>
                    ))}
                  </div>
                </section>
              ) : null}
              <ReminderSettings />
            </SideBoxes>
          }
        >
          {finished ? (
            <section className="mt-5 grid grid-cols-[96px_1fr_auto] items-center gap-5 rounded-[22px] bg-surface p-[26px] shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] max-md:grid-cols-1">
              <span className="grid size-24 place-items-center rounded-[28px] bg-ink text-pop shadow-[0_6px_0_#000]"><Trophy aria-hidden className="size-11" /></span>
              <div>
                <h2 className="m-0 text-[22px] font-extrabold leading-snug text-fg">{data.pathTitle ? t("finished.title", { path: data.pathTitle }) : t("finished.titleCourses")}</h2>
                <p className="m-0 mt-1.5 text-[14.5px] leading-relaxed text-fg-muted">{t("finished.text", { n: milestones.length })}</p>
              </div>
              <div className="flex flex-col gap-2">
                <Link to="/my-learning?tab=certificates" className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-5 text-[15px] font-extrabold text-on-brand hover:bg-brand-hover"><Award aria-hidden className="size-4" />{t("finished.cert")}</Link>
                <Link to="/courses" className="inline-flex h-12 items-center justify-center rounded-[14px] px-5 text-[15px] font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("finished.next")}</Link>
              </div>
            </section>
          ) : (
            <>
              <div className="mb-3 mt-5 flex flex-wrap items-center gap-2.5">
                <b className="text-[13px] font-extrabold tracking-[.05em] text-fg-subtle">
                  {t(isThisWeek ? "week.header" : "week.headerOther", { from: dayMonth(data.week.from), to: dayMonth(data.week.to) })}
                </b>
                <span className="flex gap-1">
                  <button type="button" aria-label={t("week.prev")} onClick={() => { setSelected(undefined); setWeekStart(addDays(data.week.from, -7)); }} className="grid size-8 place-items-center rounded-[10px] bg-soft text-fg-muted hover:text-fg"><ChevronLeft aria-hidden className="size-4" /></button>
                  <button type="button" aria-label={t("week.next")} onClick={() => { setSelected(undefined); setWeekStart(addDays(data.week.from, 7)); }} className="grid size-8 place-items-center rounded-[10px] bg-soft text-fg-muted hover:text-fg"><ChevronRight aria-hidden className="size-4" /></button>
                </span>
                <span className="flex-1" />
                <button type="button" onClick={() => setSettingsOpen(true)} className="inline-flex h-9 shrink-0 items-center gap-[7px] whitespace-nowrap rounded-[11px] bg-surface px-[13px] text-[12.5px] font-bold text-fg-muted shadow-[0_0_0_1px_var(--color-line)] hover:text-fg">
                  <SlidersHorizontal aria-hidden className="size-[15px]" />{t("week.settings")}
                </button>
              </div>
              <div className={cn("transition-opacity", plan.isPlaceholderData && "opacity-60")}>
                <WeekStrip days={days} today={today} selected={shownDate} moved={busy?.badges} studied={studied} onSelect={setSelected} />
                <DayAgenda
                  day={shownDay}
                  isToday={shownDate === today}
                  next={next}
                  last={last.data}
                  busyMoved={busy && shownDate === busy.date ? busy.moved : undefined}
                  streak={streak.data?.currentStreak}
                  busyPending={busyPending}
                  onBusy={() => void markBusy(data)}
                />
              </div>
              {busy ? (
                <Notice
                  text={daysBetween(busy.finishBefore, data.finishDate) > 0
                    ? t("busy.noteLater", { n: busy.moved, d: daysBetween(busy.finishBefore, data.finishDate) })
                    : t("busy.noteSame", { n: busy.moved, date: fullDate(data.finishDate) })}
                  actions={<button type="button" onClick={() => void undoBusy()} className="font-extrabold hover:underline">{t("busy.undo")}</button>}
                />
              ) : late ? (
                <Notice
                  tone="late"
                  text={data.missedDaysLastWeek > 0 ? t("late.note", { x: data.missedDaysLastWeek, n: data.lateDays }) : t("late.noteNoMiss", { n: data.lateDays })}
                  actions={
                    <>
                      {data.minutesPerDay < 120 ? (
                        <button type="button" disabled={saving} onClick={() => void save({ ...settingsInitial, minutesPerDay: Math.min(120, data.minutesPerDay + 10) }, "updated")} className="font-extrabold hover:underline">
                          {t("late.raise", { m: Math.min(120, data.minutesPerDay + 10) })}
                        </button>
                      ) : null}
                      {firstRestDay ? (
                        <button type="button" disabled={saving} onClick={() => void save({ ...settingsInitial, freeDays: [...data.freeDays, firstRestDay].sort((a, b) => a - b) }, "updated")} className="font-extrabold hover:underline">
                          {t("late.addDay", { day: longDays[firstRestDay - 1] })}
                        </button>
                      ) : null}
                    </>
                  }
                />
              ) : null}
            </>
          )}
          <RecommendedRow />
        </Columns>
        {settingsOpen ? (
          <PlanSettingsDialog
            initial={settingsInitial}
            currentFinish={data.finishDate}
            pathTitle={pathTitle ?? data.pathTitle}
            courses={ownedCourses}
            saving={saving}
            onClose={() => setSettingsOpen(false)}
            onSave={(value) => void save(value, "updated")}
          />
        ) : null}
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-8 pb-16 max-sm:px-4 max-sm:pb-24">{body}</main>
      <LearnFooter />
    </div>
  );
}

/** Today in the plan's zone, as an ISO date. */
function todayInPlanZone() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

type StreakData = { currentStreak?: number; highestStreak?: number } | null | undefined;

function Columns({ children, side }: { children: ReactNode; side: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-7 max-lg:grid-cols-1">
      <div className="min-w-0">{children}</div>
      <aside className="sticky top-[88px] flex flex-col gap-3.5 pt-5 max-lg:static">{side}</aside>
    </div>
  );
}

function Shell({ hello, helloText, streak, children }: { hello: string; helloText: string; streak: StreakData; children: ReactNode }) {
  const { t } = useTranslation("week");
  const heading = useRef<HTMLHeadingElement>(null);
  useCollapsingTitle(heading, t("title"));
  return (
    <Columns side={<SideBoxes streak={streak} />}>
      <div className="mt-[22px]">
        <h1 ref={heading} className="m-0 text-[30px] font-extrabold leading-[1.2] tracking-[-0.02em] text-fg">{t("h1.plain", { name: hello })}</h1>
        <p className="m-0 mt-1.5 text-sm font-semibold text-fg-muted">
          {helloText || t("sub.today", { date: fullDate(todayInPlanZone()) })}
        </p>
      </div>
      {children}
    </Columns>
  );
}

function SideBoxes({ streak, children }: { streak: StreakData; children?: ReactNode }) {
  const { t } = useTranslation("week");
  const n = streak?.currentStreak ?? 0;
  return (
    <>
      <section className="flex items-center gap-3.5 rounded-[22px] bg-surface p-[18px] shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-pop-subtle text-on-pop"><Flame aria-hidden className="size-6" /></span>
        <span>
          <b className="block text-xl font-extrabold leading-tight text-fg">{n > 0 ? <RollingNumber value={n} format={(v) => t("side.streak", { n: v })} /> : t("side.streakStart")}</b>
          <small className="text-[12.5px] font-semibold text-fg-subtle">{n > 0 ? t("side.streakMeta", { h: streak?.highestStreak ?? n }) : t("side.streakStartMeta")}</small>
        </span>
      </section>
      <ReviewCard />
      <ProfileInvite />
      <TryQuiz compact title={t("side.quiz")} />
      {children}
    </>
  );
}

function Notice({ text, actions, tone }: { text: string; actions?: ReactNode; tone?: "late" }) {
  return (
    <div aria-live="polite" className={cn("mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-[14px] px-4 py-3 text-[13px] font-semibold leading-snug", tone === "late" ? "bg-warn-subtle text-warn-strong" : "bg-pop-subtle text-on-pop")}>
      <RefreshCw aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">{text}</span>
      {actions}
    </div>
  );
}

function WeekSkeleton() {
  return (
    <div aria-busy>
      <div className="relative mx-[calc(50%-50vw)] h-[380px] overflow-hidden bg-surface shadow-[inset_0_-1px_0_var(--color-line)]">
        <div className="absolute left-7 top-6 flex flex-col gap-2.5"><Skeleton className="h-[30px] w-[380px]" /><Skeleton className="h-3.5 w-[300px]" /></div>
        <svg viewBox="0 0 1400 380" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
          <path d="M60 380 C 360 360, 380 250, 640 240 S 1000 200, 930 150 S 1100 70, 1340 60" fill="none" stroke="var(--color-soft)" strokeWidth="44" strokeLinecap="round" />
        </svg>
      </div>
      <Columns side={<><Skeleton className="h-[84px] rounded-[22px]" /><Skeleton className="h-[160px] rounded-[22px]" /></>}>
        <Skeleton className="mb-3.5 mt-6 h-3.5 w-[220px]" />
        <div className="grid grid-cols-7 gap-2.5 max-sm:gap-1">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-[78px] rounded-[18px]" />)}</div>
        <div className="mt-5 flex flex-col gap-4 rounded-[22px] bg-surface p-5 shadow-[0_0_0_1px_var(--color-line)]">
          <Skeleton className="h-[18px] w-[240px]" /><Skeleton className="h-11" /><Skeleton className="h-11" /><Skeleton className="h-11" />
        </div>
      </Columns>
    </div>
  );
}


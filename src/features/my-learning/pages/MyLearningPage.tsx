import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronDown, RefreshCw, Search, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentPage } from "@/features/assistant";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { useCurrentUser } from "@/features/profile/api/queries";
import { RecommendedRow } from "@/features/week/components/RecommendedRow";
import { TodayPlan } from "@/features/week/components/TodayPlan";
import { usePageTitle } from "@/shared/components/PageTitle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { useCollapsingTitle } from "@/shared/ui/use-collapsing-title";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { CertificateShelf, CertificatesTab } from "../components/certificates/CertificateSections";
import { CourseRow } from "../components/CourseRow";
import { CourseTile } from "../components/CourseTile";
import { EmptyLibrary } from "../components/EmptyLibrary";
import { HabitStrip } from "../components/HabitStrip";
import { LibraryBar } from "../components/LibraryBar";
import { StudyHeatmap, type ActivityWithHistory } from "../components/StudyHeatmap";
import { WeekRecapChip } from "../components/WeekRecap";
import { TodayHero } from "../components/TodayHero";
import { WeekCard } from "../components/WeekCard";
import { Button } from "@/shared/ui/Button";
import {
  matches,
  pathSteps,
  pickHero,
  sortCourses,
  stateOf,
  useActivePath,
  useActivitySummary,
  useMyCourses,
  useStreak,
  useWeekPlan,
  type LibrarySort,
  type LibraryTab,
} from "../lib/my-learning-data";

const PAGE = 12;
const VIEW_KEY = "cinx.myLearning.view";

function storedView(): "grid" | "list" {
  try {
    return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** /my-learning (ui-spec-my-learning.md, preview MG, D53–D55): today, the courses in progress, the library, habits, certificates. */
export function MyLearningPage() {
  const { t, i18n } = useTranslation(["myLearning", "common"]);
  usePageTitle(t("title"));
  const { data: user } = useCurrentUser();
  const [params, setParams] = useSearchParams();
  const certificatesTab = params.get("tab") === "certificates";

  const [tab, setTab] = useState<Exclude<LibraryTab, "certificates">>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<LibrarySort>("recent");
  const [certSort, setCertSort] = useState<"issued" | "title">("issued");
  const [view, setView] = useState<"grid" | "list">(storedView);
  const [limit, setLimit] = useState(PAGE);
  const focusFrom = useRef<number | null>(null);
  // a title for the nav once the page has scrolled on: this page has no h1 of its own (each view has its own hero)
  const titleMark = useRef<HTMLSpanElement>(null);
  useCollapsingTitle(titleMark, t("title"));
  const listRef = useRef<HTMLDivElement>(null);

  // "Tuần của tôi" folded into this page (UI v2), as three views: today, courses, achievements
  const pageView = params.get("view") === "courses" || certificatesTab ? "courses" : params.get("view") === "achievements" ? "achievements" : "today";
  const courses = useMyCourses();
  const summary = useActivitySummary();
  const plan = useWeekPlan();
  const path = useActivePath();
  const streak = useStreak();

  const all = useMemo(() => courses.data ?? [], [courses.data]);
  const steps = useMemo(() => pathSteps(path.data), [path.data]);
  const counts = useMemo(() => {
    const c = { all: all.length, doing: 0, new: 0, done: 0, certificates: 0 } as Record<LibraryTab, number>;
    for (const course of all) {
      c[stateOf(course)]++;
      if (course.certificate) c.certificates++;
    }
    return c;
  }, [all]);

  // "Xem thêm": move focus to the first item that appeared
  useEffect(() => {
    if (focusFrom.current == null) return;
    listRef.current?.querySelectorAll<HTMLElement>("[data-lib-item]")[focusFrom.current]?.querySelector<HTMLElement>("a")?.focus();
    focusFrom.current = null;
  }, [limit]);

  const fullName = user?.name?.trim() ?? "";
  const givenName = fullName.split(/\s+/).pop() ?? "";

  function chooseTab(next: LibraryTab) {
    setLimit(PAGE);
    setQuery("");
    if (next === "certificates") {
      setParams({ tab: "certificates" }, { preventScrollReset: true });
    } else {
      if (certificatesTab) setParams({}, { preventScrollReset: true });
      setTab(next);
    }
  }
  function chooseView(next: "grid" | "list") {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // storage blocked: the choice lasts for this page view only
    }
  }

  let body;
  if (courses.isPending) {
    body = <MyLearningSkeleton label={t("loading")} />;
  } else if (courses.isError) {
    body = (
      <StateCard
        framed
        tone="error"
        className="mx-auto mb-24 mt-[72px] max-w-[560px]"
        icon={<WifiOff aria-hidden />}
        title={t("error.title")}
        text={t("error.text")}
        actions={
          <>
            <button type="button" disabled={courses.isFetching} onClick={() => void courses.refetch()} className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
              <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
            </button>
            <Link to="/courses" className="inline-flex h-11 items-center rounded-[14px] px-4 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("error.explore")}</Link>
          </>
        }
      />
    );
  } else if (all.length === 0) {
    // the recommendations are where the welcome scene's course cards land (data-moment-slot)
    body = <><EmptyLibrary name={givenName} /><div className="-mt-9 mb-16"><RecommendedRow /></div></>;
  } else {
    const hero = pickHero(all);
    const goalMinutes = plan.data ? plan.data.week.days.reduce((sum, d) => sum + (d.free && !d.dayOff ? d.capacityMinutes ?? 0 : 0), 0) : null;
    const days = summary.data?.days ?? weekDays();
    const weekSeconds = summary.data ? summary.data.days.reduce((sum, d) => sum + d.seconds, 0) : null;

    const bar = (
      <LibraryBar
        tab={certificatesTab ? "certificates" : tab}
        onTab={chooseTab}
        counts={counts}
        query={query}
        onQuery={(q) => { setQuery(q); setLimit(PAGE); }}
        sort={certificatesTab ? certSort : sort}
        sorts={certificatesTab
          ? [{ value: "issued", label: t("library.sort.issued") }, { value: "title", label: t("library.sort.title") }]
          : [{ value: "recent", label: t("library.sort.recent") }, { value: "granted", label: t("library.sort.granted") }, { value: "title", label: t("library.sort.title") }]}
        onSort={(s) => { if (certificatesTab) setCertSort(s as "issued" | "title"); else { setSort(s as LibrarySort); setLimit(PAGE); } }}
        view={certificatesTab ? undefined : view}
        onView={certificatesTab ? undefined : chooseView}
      />
    );

    const habits = (
      <>
        <div className="mb-3.5 mt-11 flex items-baseline gap-2.5">
          <h2 className="m-0 text-[22px] font-extrabold leading-tight tracking-[-0.01em] text-fg">{t("habits.title")}</h2>
          <span className="text-[13.5px] font-semibold text-fg-subtle">{t("habits.meta")}</span>
        </div>
        <HabitStrip
          streak={streak.data ? streak.data.currentStreak ?? 0 : null}
          longest={streak.data ? streak.data.highestStreak ?? 0 : null}
          totalSeconds={summary.data?.totalSeconds ?? null}
          done={counts.done}
        />
        <div className="mt-3.5"><StudyHeatmap summary={summary.data as ActivityWithHistory | null | undefined} /></div>
      </>
    );
    const lessonsDone = plan.data ? plan.data.week.days.reduce((sum, d) => sum + d.sessions.filter((x) => x.status === "DONE").length, 0) : null;
    const recap = (
      <div className="mt-6">
        <WeekRecapChip data={{ days, lessons: lessonsDone, streak: streak.data ? streak.data.currentStreak ?? 0 : null, course: all.find((c) => c.lastActivityAt) ?? all[0] }} />
      </div>
    );
    const certs = <CertificateShelf courses={all} learnerName={fullName} onSeeAll={() => { chooseTab("certificates"); window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }} />;

    let certificates: ReactNode = null;
    let library: ReactNode = null;
    if (certificatesTab) {
      const found = all.filter((c) => matches(c, query));
      const ordered = certSort === "title" ? sortCourses(found, "title", i18n.language) : found;
      const noCertificate = query.trim() && !ordered.some((c) => c.certificate);
      certificates = noCertificate ? (
        <div role="status" className="flex flex-col items-center gap-3 rounded-2xl bg-surface px-4 py-12 text-center ring-1 ring-line">
          <p className="m-0 text-lg font-extrabold text-fg">{t("noMatch.certificates", { q: query.trim() })}</p>
          <Button variant="secondary" onClick={() => setQuery("")}>{t("noMatch.clear")}</Button>
        </div>
      ) : <CertificatesTab courses={ordered} learnerName={fullName} order={certSort} />;
    } else {
      const filtered = sortCourses(all.filter((c) => (tab === "all" || stateOf(c) === tab) && matches(c, query)), sort, i18n.language);
      const shown = filtered.slice(0, limit);
      library = filtered.length === 0 ? (
        query.trim() ? (
          <div role="status" className="flex flex-col items-center gap-2.5 rounded-[24px] bg-surface px-4 pb-16 pt-14 text-center shadow-[0_0_0_1px_var(--color-line)]">
            <span aria-hidden className="grid size-16 place-items-center rounded-[20px] bg-brand-subtle text-brand"><Search className="size-7" /></span>
            <h3 className="m-0 mt-1 text-[19px] font-extrabold leading-snug text-fg">{t("noMatch.title", { q: query.trim() })}</h3>
            <p className="m-0 text-sm font-semibold leading-relaxed text-fg-muted">{t("noMatch.text")}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2.5">
              <button type="button" onClick={() => setQuery("")} className="inline-flex h-11 items-center rounded-[14px] bg-surface px-4 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("noMatch.clear")}</button>
              <Link to={`/courses?query=${encodeURIComponent(query.trim())}`} className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
                <Search aria-hidden className="size-4" />{t("noMatch.explore", { q: query.trim() })}
              </Link>
            </div>
          </div>
        ) : (
          <div role="status" className="rounded-[24px] bg-surface px-4 py-12 text-center text-sm font-bold text-fg-muted shadow-[0_0_0_1px_var(--color-line)]">{t("noMatch.filter")}</div>
        )
      ) : (
        <div ref={listRef}>
          {view === "grid" ? (
            <div className="grid grid-cols-4 gap-[18px] max-xl:grid-cols-3 max-lg:grid-cols-2 max-sm:grid-cols-1">
              {shown.map((course) => <div key={course.courseId} data-lib-item><CourseTile course={course} pathStep={steps.get(course.courseId)} /></div>)}
            </div>
          ) : (
            <div className="overflow-hidden rounded-[22px] bg-surface shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
              <div className="grid h-[42px] grid-cols-[minmax(0,2.6fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_132px] items-center gap-5 bg-canvas px-5 text-[11px] font-extrabold tracking-[.06em] text-fg-subtle max-lg:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_auto]">
                <span>{t("library.head.course")}</span><span>{t("library.head.progress")}</span><span className="max-lg:hidden">{t("library.head.last")}</span><span />
              </div>
              {shown.map((course) => <div key={course.courseId} data-lib-item><CourseRow course={course} pathStep={steps.get(course.courseId)} /></div>)}
            </div>
          )}
          {filtered.length > limit ? (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => { focusFrom.current = limit; setLimit(limit + PAGE); }}
                className="inline-flex h-[42px] items-center gap-[7px] rounded-[13px] bg-surface px-[18px] text-[13.5px] font-extrabold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft"
              >
                {t("library.more", { n: Math.min(PAGE, filtered.length - limit) })}<ChevronDown aria-hidden className="size-[15px]" />
              </button>
            </div>
          ) : null}
        </div>
      );
    }

    const top = (
      <div className="mt-7 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-[18px] max-lg:grid-cols-1">
        <TodayHero course={hero.course} mode={hero.mode} name={givenName} />
        <WeekCard
          weekSeconds={weekSeconds}
          goalMinutes={plan.isPending ? null : goalMinutes}
          days={days}
          today={localToday()}
          streak={streak.data ? streak.data.currentStreak ?? 0 : null}
        />
      </div>
    );
    const today = <TodayPlan name={givenName} courses={all} fallback={top} fallbackHero={<TodayHero course={hero.course} mode={hero.mode} name={givenName} />} />;
    // three short views (UI v2): today, the courses, the achievements
    body = (
      <Tabs value={pageView} onValueChange={(v) => setParams(v === "today" ? {} : { view: v }, { preventScrollReset: true })}>
        <div className="sticky top-16 z-sticky -mx-8 mt-2 bg-canvas/95 px-8 py-2 backdrop-blur max-sm:-mx-4 max-sm:px-4">
          <TabsList look="segmented" className="flex w-full sm:w-auto">
            <TabsTrigger value="today">{t("views.today")}</TabsTrigger>
            <TabsTrigger value="courses">{t("views.courses", { n: counts.all })}</TabsTrigger>
            <TabsTrigger value="achievements">{t("views.achievements")}</TabsTrigger>
          </TabsList>
        </div>
        {/* the panels hold their own controls, so the panel itself is not a tab stop */}
        <TabsContent value="today" tabIndex={-1} className="pb-14 pt-0">{today}</TabsContent>
        <TabsContent value="courses" tabIndex={-1} className="pb-14 pt-0">{bar}{certificatesTab ? certificates : library}</TabsContent>
        <TabsContent value="achievements" tabIndex={-1} className="pb-14 pt-0">{recap}{habits}{certs}</TabsContent>
      </Tabs>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <AgentPage placement="home" pageName={t("assistant:pages.myLearning")} />
      <main className="relative mx-auto w-full max-w-[1600px] flex-1 px-8 max-sm:px-4">
        <span ref={titleMark} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-32" />
        {body}
      </main>
      <LearnFooter />
    </div>
  );
}

/** Mon–Sun of the current week with no time, while the summary is unavailable. */
function weekDays() {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, seconds: 0 };
  });
}

function MyLearningSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="pb-16">
      <div className="mt-7 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-[18px] max-lg:grid-cols-1">
        <div className="skeleton-on-ink h-[238px] overflow-hidden rounded-[28px] bg-ink"><Skeleton className="size-full rounded-none" /></div>
        <Skeleton className="h-[238px] rounded-[28px]" />
      </div>
      <Skeleton className="mb-4 mt-9 h-6 w-[220px]" />
      <div className="grid grid-cols-3 gap-[18px] max-md:grid-cols-1">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[340px] rounded-[26px]" />)}</div>
      <div className="mb-4 mt-9 flex items-center gap-3"><Skeleton className="h-[26px] w-[260px]" /><span className="flex-1" /><Skeleton className="h-11 w-[520px] rounded-[14px] max-md:hidden" /></div>
      <div className="grid grid-cols-4 gap-[18px] max-lg:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[330px] rounded-[22px]" />)}</div>
    </div>
  );
}

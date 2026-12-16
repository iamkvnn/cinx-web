import { RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentPage } from "@/features/assistant";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { pickHero, useActivePath, useActivitySummary, useMyCourses, useStreak, useWeekPlan } from "@/features/my-learning/lib/my-learning-data";
import { useCurrentUser } from "@/features/profile/api/queries";
import { RecommendedRow } from "@/features/week/components/RecommendedRow";
import { usePageTitle } from "@/shared/components/PageTitle";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { NewCoursesShelf } from "../components/CourseShelf";
import { HillHero } from "../components/HillHero";
import { PathCard } from "../components/PathCard";
import { TodayList } from "../components/TodayList";
import { WeekGoalCard } from "../components/WeekGoalCard";
import { pathStops, useSky, weekGoal } from "../lib/home-data";
import "../home.css";

/**
 * A learner's "/": what to study now, how the week and the path stand, and what to learn next. "Học tập của tôi" keeps
 * the full week, the library and the achievements.
 */
export function LearnerHomePage() {
  const { t } = useTranslation(["learnerHome", "common", "assistant"]);
  usePageTitle(t("pageTitle"));
  const { data: user } = useCurrentUser();
  const courses = useMyCourses();
  const plan = useWeekPlan();
  const summary = useActivitySummary();
  const path = useActivePath();
  const streak = useStreak();
  const sky = useSky();
  const name = (user?.name?.trim() ?? "").split(/\s+/).pop() ?? "";

  let body;
  if (courses.isPending) {
    body = (
      <div role="status" aria-label={t("loading")} className="grid gap-5">
        <Skeleton className="h-80 rounded-xl" />
        <div className="grid gap-5 lg:grid-cols-3"><Skeleton className="h-56 rounded-xl" /><Skeleton className="h-56 rounded-xl" /><Skeleton className="h-56 rounded-xl" /></div>
      </div>
    );
  } else if (courses.isError) {
    body = (
      <StateCard
        framed
        tone="error"
        className="mx-auto my-16 max-w-xl"
        icon={<WifiOff aria-hidden />}
        title={t("error.title")}
        text={t("error.text")}
        actions={<Button variant="tactile" loading={courses.isFetching} onClick={() => void courses.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>}
      />
    );
  } else {
    const all = courses.data;
    const pick = pickHero(all);
    const stops = pathStops(path.data, all, plan.data);
    const weekSeconds = summary.data ? summary.data.days.reduce((sum, d) => sum + d.seconds, 0) : null;
    const todayKey = plan.data?.today;
    const studiedToday = summary.data ? Math.round((summary.data.days.find((d) => d.date === todayKey)?.seconds ?? 0) / 60) : null;
    const week = <WeekGoalCard days={summary.data?.days ?? []} today={plan.data?.today} weekSeconds={weekSeconds} goalMinutes={weekGoal(plan.data)} streak={streak.data ? streak.data.currentStreak ?? 0 : null} />;
    const owned = new Set(all.map((c) => c.courseId));
    const discover = (
      <>
        <RecommendedRow shelf />
        <NewCoursesShelf skipIds={owned} />
      </>
    );
    const fresh = all.length === 0;
    const cards = (
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="grid lg:col-span-5"><TodayList plan={plan.data ?? null} studiedMinutes={studiedToday} /></div>
        <div className="grid lg:col-span-3">{week}</div>
        <div className="grid lg:col-span-4"><PathCard path={path.data ?? null} stops={stops} plan={plan.data ?? null} /></div>
      </div>
    );
    // a learner with no course yet meets the courses first: it is also where the welcome scene's cards land
    body = (
      <div className="lh-rise grid gap-5 *:min-w-0">
        <HillHero pick={pick} name={name} sky={sky} fresh={fresh} />
        {fresh ? <>{discover}{cards}</> : <>{cards}{discover}</>}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <AgentPage placement="home" pageName={t("pageTitle")} />
      <main className="mx-auto w-full max-w-400 flex-1 px-8 pb-14 pt-6 max-sm:px-4">{body}</main>
      <LearnFooter />
    </div>
  );
}

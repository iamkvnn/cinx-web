import { useEffect, useRef } from "react";
import { Navigate, useSearchParams } from "react-router";
import { RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { useActivitySummary, useMyCourses, useStreak } from "@/features/my-learning/lib/my-learning-data";
import { usePageTitle } from "@/shared/components/PageTitle";
import { Button } from "@/shared/ui/Button";
import { useCollapsingTitle } from "@/shared/ui/use-collapsing-title";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { useCurrentUser } from "../api/queries";
import { ProfileView } from "../components/ProfileView";
import { MOVED_TABS, parseTab, useNotificationPages, type ProfileTab } from "../lib/profile-data";

/**
 * /user-profile?tab= (ui-spec-profile.md, and its v2 delta in claude-dev/2026-10-31-ui-v2-profile): the learner card and
 * the grouped menu, one section at a time. RequireAuth holds the page until the profile has loaded once.
 */
export function ProfilePage() {
  const { t } = useTranslation(["profile", "common"]);
  usePageTitle(t("title"));
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab");
  const tab = parseTab(raw);
  const user = useCurrentUser();
  const streak = useStreak();
  const summary = useActivitySummary();
  const myCourses = useMyCourses();
  const { unread } = useNotificationPages();
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  // armed once the profile has rendered, when the heading exists
  useCollapsingTitle(heading, user.data ? t("title") : null);

  // a tab change moves focus to the section's heading (not on the first paint)
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    heading.current?.focus();
  }, [tab]);

  if (raw && MOVED_TABS[raw]) return <Navigate to={MOVED_TABS[raw]} replace />;

  let body;
  if (user.isPending) {
    body = (
      <div aria-busy="true" className="grid gap-8 pb-16 pt-8 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <Skeleton className="h-96 rounded-lg" />
        <Skeleton className="h-96 rounded-lg max-lg:hidden" />
      </div>
    );
  } else if (user.isError || !user.data) {
    body = (
      <StateCard
        framed
        tone="error"
        className="mx-auto mb-20 mt-16 max-w-xl"
        icon={<WifiOff aria-hidden />}
        title={t("error.title")}
        text={t("error.text")}
        actions={<Button onClick={() => void user.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>}
      />
    );
  } else {
    const me = user.data;
    const courses = myCourses.data;
    const frame = {
      me,
      streak: streak.data ? streak.data.currentStreak ?? 0 : null,
      totalHours: summary.data ? Math.round(summary.data.totalSeconds / 3600) : null,
      done: courses ? courses.filter((c) => c.completed).length : null,
      certs: courses ? courses.filter((c) => c.certificate?.status === "APPROVED").length : null,
      unread: unread.data ?? 0,
      courses: courses ?? [],
    };
    const open = (next: ProfileTab) => setParams({ tab: next }, { preventScrollReset: true });
    body = <ProfileView key={me.userId} data={frame} tab={tab} hasTab={Boolean(raw)} onTab={open} onHome={() => setParams({})} headingRef={heading} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-8 max-sm:px-4">{body}</main>
      <LearnFooter />
    </div>
  );
}

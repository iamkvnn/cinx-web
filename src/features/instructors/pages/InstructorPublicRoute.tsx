import { useMemo, type ReactNode } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { BookOpen, RefreshCw, UserX, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CoursesPagination } from "@/features/catalog/components/courses/CoursesPagination";
import { CoursesSortForm } from "@/features/catalog/components/courses/CoursesSortForm";
import { ViewToggle } from "@/features/catalog/components/courses/ViewToggle";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { useToastStore } from "@/shared/stores/toast-store";
import type { InstructorPublicResponse } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { CourseCardSkeleton, Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { useInstructorCourses, useInstructorProfile } from "../api/queries";
import { AboutPanel } from "../components/AboutPanel";
import { CategoryChips } from "../components/CategoryChips";
import { InstructorCard } from "../components/InstructorCard";
import { InstructorCourseCard } from "../components/InstructorCourseCard";
import { InstructorCourseRow } from "../components/InstructorCourseRow";
import { InstructorSkeleton } from "../components/InstructorSkeleton";
import { readInstructorPage, writeInstructorPage, type InstructorPageState } from "../lib/instructorUrl";

/**
 * /instructors/:instructorId, public. The profile card across the top, a pinned bar with the tabs, then the courses
 * or the bio at full width. Tab, category, sort, view and page live in the URL (ui-spec in
 * claude-dev/2026-11-01-ui-v2-instructor-page, a delta of 2026-10-05-instructor-profile).
 */
export function InstructorPublicRoute() {
  const { instructorId = "" } = useParams();
  const { t } = useTranslation(["instructors", "common"]);
  const [params, setParams] = useSearchParams();
  const addToast = useToastStore((s) => s.addToast);
  const state = useMemo(() => readInstructorPage(params), [params]);

  const profile = useInstructorProfile(instructorId);
  const found = profile.data ?? null;
  const hasCourses = (found?.publishedCourseCount ?? 0) > 0;
  const courses = useInstructorCourses(instructorId, state, state.tab === "courses" && hasCourses);
  usePageTitle(found ? t("title", { name: found.name }) : undefined);

  /** Replace by default so a filter click does not fill the history; a tab change is a step you can go back from. */
  const go = (next: Partial<InstructorPageState>, replace = true) => {
    const query = writeInstructorPage({ ...state, ...next });
    setParams(new URLSearchParams(query), { replace, preventScrollReset: true });
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      addToast(t("share.done"), "success");
    } catch {
      addToast(t("share.failed"), "error");
    }
  };

  if (profile.isPending) return <Shell><InstructorSkeleton /></Shell>;

  const notFound = (profile.isError && toApiError(profile.error)?.status === 404) || (profile.isSuccess && !found);
  if (notFound) {
    return (
      <Shell>
        <StateCard
          className="mx-auto my-24 max-w-xl"
          icon={<UserX aria-hidden />}
          title={t("notfound.title")}
          text={t("notfound.text")}
          actions={<Button asChild variant="tactile" size="lg"><Link to="/courses">{t("notfound.explore")}</Link></Button>}
        />
      </Shell>
    );
  }
  if (profile.isError || !found) {
    return (
      <Shell>
        <StateCard
          className="mx-auto my-24 max-w-xl"
          tone="error"
          icon={<WifiOff aria-hidden />}
          title={t("error.title")}
          text={t("error.text")}
          actions={
            <>
              <Button variant="tactile" size="lg" loading={profile.isFetching} onClick={() => profile.refetch()}>
                <RefreshCw aria-hidden />{t("common:state.retry")}
              </Button>
              <Button asChild variant="secondary" size="lg"><Link to="/courses">{t("error.explore")}</Link></Button>
            </>
          }
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <InstructorCard profile={found} tab={state.tab} onTab={(tab) => go({ tab }, false)} onShare={share}>
        <div id="instructor-panel" role="tabpanel" aria-labelledby={`instructor-tab-${state.tab}`} tabIndex={0} className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand/30">
          {state.tab === "about" ? <AboutPanel profile={found} /> : <CoursesPanel profile={found} state={state} courses={courses} go={go} />}
        </div>
      </InstructorCard>
    </Shell>
  );
}

interface CoursesPanelProps {
  profile: InstructorPublicResponse;
  state: InstructorPageState;
  courses: ReturnType<typeof useInstructorCourses>;
  go: (next: Partial<InstructorPageState>, replace?: boolean) => void;
}

function CoursesPanel({ profile, state, courses, go }: CoursesPanelProps) {
  const { t } = useTranslation(["instructors", "common"]);
  const { pathname } = useLocation();

  if (profile.publishedCourseCount === 0) {
    return (
      <StateCard
        framed
        className="mt-6"
        icon={<BookOpen aria-hidden />}
        title={t("empty.title")}
        text={t("empty.text", { name: profile.name })}
        actions={<Button asChild variant="secondary" size="lg"><Link to="/courses">{t("empty.explore")}</Link></Button>}
      />
    );
  }

  const list = courses.data?.data ?? [];
  const totalPages = courses.data?.meta?.totalPages ?? 1;
  const href = (page: number) => {
    const query = writeInstructorPage({ ...state, page });
    return query ? `${pathname}?${query}` : pathname;
  };
  const grid = "grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-5 max-sm:grid-cols-1";

  let body: ReactNode;
  if (courses.isPending) {
    body = state.view === "list"
      ? <div className="flex flex-col gap-3" aria-busy>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      : <div className={grid} aria-busy>{[0, 1, 2, 3, 4, 5].map((i) => <CourseCardSkeleton key={i} />)}</div>;
  } else if (courses.isError) {
    body = (
      <StateCard
        framed
        tone="error"
        icon={<RefreshCw aria-hidden />}
        title={t("coursesFailed")}
        actions={<Button onClick={() => courses.refetch()}>{t("common:state.retry")}</Button>}
      />
    );
  } else if (list.length === 0) {
    body = (
      <StateCard
        framed
        icon={<BookOpen aria-hidden />}
        title={t("emptyFilter.title")}
        actions={<Button variant="secondary" size="lg" onClick={() => go({ categoryId: undefined, page: 1 })}>{t("emptyFilter.clear")}</Button>}
      />
    );
  } else {
    body = (
      <div className={courses.isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {state.view === "list" ? (
          <div className="flex flex-col gap-3">{list.map((course) => <InstructorCourseRow key={course.id} course={course} />)}</div>
        ) : (
          <div className={grid}>{list.map((course) => <InstructorCourseCard key={course.id} course={course} />)}</div>
        )}
        <CoursesPagination currentPage={state.page} totalPages={totalPages} href={href} />
      </div>
    );
  }

  return (
    <>
      <div className="mb-5 mt-5 flex flex-wrap items-center gap-2">
        <CategoryChips
          categories={profile.categories}
          value={state.categoryId}
          total={profile.publishedCourseCount}
          onChange={(categoryId) => go({ categoryId, page: 1 })}
        />
        <span className="ml-auto flex items-center gap-2">
          <CoursesSortForm value={state.sort} onChange={(sort) => go({ sort, page: 1 })} />
          <ViewToggle value={state.view} onChange={(view) => go({ view })} />
        </span>
      </div>
      {body}
    </>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <div className="flex-1">{children}</div>
      <LearnFooter />
    </div>
  );
}

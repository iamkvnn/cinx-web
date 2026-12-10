import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/features/auth";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { CartApi } from "@/shared/api/endpoints/commerce-api";
import { CategoryApi } from "@/shared/api/endpoints/course-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { usePageTitle } from "@/shared/components/PageTitle";
import { formatNumber } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { CourseCard, CourseListRow } from "@/shared/ui/learn/CourseCard";
import { CourseCardSkeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { isSearchMode, listParams, readCatalog, searchParams, usesHybridSearch, writeCatalog, type CatalogState } from "./catalogUrl";
import { loadCatalog } from "./course-search";
import { CoursesActionBar } from "./CoursesActionBar";
import { CoursesFilterSheet } from "./CoursesFilterSheet";
import { CoursesFilterSidebar } from "./CoursesFilterSidebar";
import { CoursesPagination } from "./CoursesPagination";
import { FeaturedPathHero, FeaturedPathHeroSkeleton } from "./FeaturedPathHero";
import { NoResults } from "./NoResults";
import { addToCartFailure, ownedCourseIdsQuery } from "@/shared/api/commerce-queries";

function catalogHref(state: CatalogState) {
  const query = writeCatalog(state);
  return query ? `/courses?${query}` : "/courses";
}

/** /courses (K3): featured-path header on first visit, then one full-bleed frame of filters and results. */
export function CoursesPage() {
  const { t } = useTranslation(["catalog", "common"]);
  usePageTitle(t("hero.fallbackTitle"));
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const [adding, setAdding] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const state = readCatalog(params);
  const searchMode = isSearchMode(state);
  // filters keep the scroll position; only a page change starts at the top
  const change = (next: CatalogState) => navigate(catalogHref(next), { preventScrollReset: next.page === state.page });

  const paths = useQuery({
    queryKey: ["catalog", "featured-paths"],
    queryFn: async () => (await FeaturedApi.getFeaturedPaths()).data ?? [],
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const categories = useQuery({
    queryKey: ["courses", "categories"],
    queryFn: async () => (await CategoryApi.getAllCategories()).data ?? [],
  });
  const stats = useQuery({
    queryKey: ["home", "public-stats"],
    queryFn: async () => (await FeaturedApi.getPublicStats()).data,
    retry: false,
    staleTime: 10 * 60 * 1000,
  });
  const catalog = useQuery({
    queryKey: ["courses", "catalog", usesHybridSearch(state) ? searchParams(state) : listParams(state)],
    queryFn: ({ signal }) => loadCatalog(state, signal),
    placeholderData: (previous) => previous,
  });

  // Owned courses get "Vào học" instead of the cart button in list view (spec § Components, CourseListRow).
  const enrolled = useQuery({
    ...ownedCourseIdsQuery,
    enabled: signedIn && state.view === "list",
  });

  const categoryList = categories.data ?? [];
  const courses = catalog.data?.data ?? [];
  const total = catalog.data?.meta?.totalElements;
  const totalPages = Math.max(1, catalog.data?.meta?.totalPages ?? 1);
  const categoryName = categoryList.find((c) => c.id === state.categoryId)?.name;
  const courseTotal = stats.data?.courseCount;

  async function addToCart(courseId: string) {
    if (!signedIn) {
      void navigate(`/login?returnUrl=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    setAdding(courseId);
    try {
      await CartApi.addToCart(courseId);
      addToast(t("common:toast.addedToCart"), "success");
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
    } catch (error) {
      // already in the cart (409) counts as added; owned and stopped courses say so
      const failure = addToCartFailure(error);
      if (failure.toast) addToast(t(failure.toast.key), failure.toast.tone);
      else addToast(t("common:toast.addedToCart"), "success");
    } finally {
      setAdding(null);
    }
  }

  let header;
  if (searchMode) {
    header = (
      <section className="border-b border-line-strong px-8 pb-[18px] pt-[22px]">
        <div className="text-[13px] font-semibold text-fg-subtle">
          <Link to="/courses" className="font-bold text-brand hover:underline">{t("hero.breadcrumb")}</Link>
          {categoryName ? <> / {categoryName}</> : null}
        </div>
        <h1 className="m-0 mt-2 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-fg">
          {state.query ? t("search.resultsTitle", { q: state.query }) : t("search.resultsTitleNoQuery")}
        </h1>
      </section>
    );
  } else if (paths.isPending) {
    header = <FeaturedPathHeroSkeleton />;
  } else if (paths.data && paths.data.length > 0) {
    header = <FeaturedPathHero paths={paths.data} onOpenPath={(id) => navigate(`/paths/${encodeURIComponent(id)}`)} />;
  } else {
    header = (
      <section className="border-b border-line-strong px-8 pb-[18px] pt-[22px]">
        <div className="text-[13px] font-semibold text-fg-subtle">{t("hero.breadcrumb")}</div>
        <h1 className="m-0 mt-2 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-fg">{t("hero.fallbackTitle")}</h1>
      </section>
    );
  }

  let results;
  if (catalog.isPending) {
    results = (
      <div aria-busy className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-[18px] pl-6 pr-8 pt-4">
        {Array.from({ length: 8 }, (_, i) => <CourseCardSkeleton key={i} />)}
      </div>
    );
  } else if (catalog.isError && !catalog.data) {
    results = (
      <StateCard
        className="mx-auto my-10 max-w-[560px]"
        tone="error"
        icon={<WifiOff aria-hidden />}
        title={t("error.title")}
        text={t("error.text")}
        actions={
          <button
            type="button"
            disabled={catalog.isFetching}
            onClick={() => catalog.refetch()}
            className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60"
          >
            <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
          </button>
        }
      />
    );
  } else if (courses.length === 0) {
    results = <NoResults state={state} categories={categoryList} onChange={change} />;
  } else {
    results = (
      <div className={cn("pl-6 pr-8 pt-4 transition-opacity max-sm:px-4", catalog.isPlaceholderData && "opacity-60")}>
        {state.view === "list" ? (
          <div className="flex flex-col gap-3">
            {courses.map((course) => (
              <CourseListRow
                key={course.id}
                course={course}
                onAddToCart={addToCart}
                adding={adding === course.id}
                enrolled={Boolean(course.id && enrolled.data?.has(course.id))}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {courses.map((course, i) => (
              <div key={course.id} className="motion-safe:animate-pop-in" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <CourseCard course={course} rich />
              </div>
            ))}
          </div>
        )}
        {catalog.data?.hybrid ? null : (
          <CoursesPagination currentPage={state.page} totalPages={totalPages} href={(page) => catalogHref({ ...state, page })} />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface font-learn text-fg">
      <LearnNav />
      {header}
      <div className="grid grid-cols-[264px_minmax(0,1fr)] items-stretch max-lg:grid-cols-1">
        <CoursesFilterSidebar state={state} categories={categoryList} totalCount={courseTotal} onChange={change} />
        <main className="min-w-0 pb-10">
          <CoursesActionBar
            state={state}
            categories={categoryList}
            total={total}
            searchMode={searchMode}
            searchPlaceholder={courseTotal !== undefined ? t("search.placeholder", { total: formatNumber(courseTotal) }) : t("common:nav.searchPlaceholder")}
            onChange={change}
            onOpenFilters={() => setFiltersOpen(true)}
          />
          {results}
        </main>
      </div>
      <CoursesFilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        state={state}
        categories={categoryList}
        totalCount={courseTotal}
        total={total}
        onChange={change}
      />
      <LearnFooter />
    </div>
  );
}

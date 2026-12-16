import { formatRating } from "@/shared/i18n";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, RefreshCw, Route, WifiOff } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { AgentPage } from "@/features/assistant";
import { useAuthStore } from "@/features/auth";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { PathTrack } from "@/features/catalog/components/courses/PathTrack";
import { PathCourseCard } from "@/features/catalog/components/path/PathCourseCard";
import { PathPurchaseBar } from "@/features/catalog/components/path/PathPurchaseBar";
import { CartApi } from "@/shared/api/endpoints/commerce-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { useToastStore } from "@/shared/stores/toast-store";
import type { CourseResponse } from "@/shared/types";
import { CourseCardSkeleton, Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { coursePricing } from "@/shared/lib/course-pricing";
import { addToCartFailure, ownedCourseIdsQuery } from "@/shared/api/commerce-queries";
import { cn } from "@/shared/lib/utils";

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

const effectivePrice = (course: CourseResponse) => coursePricing(course).effective;
const hoursOf = (course: CourseResponse) => (course.duration ? Math.max(1, Math.round(course.duration / 60)) : 0);

/** /paths/:pathId — one featured path drawn as a route of its courses, sold in one step (ui-spec-path.md, layout LB). */
export function PathPage() {
  const { pathId = "" } = useParams();
  const { t } = useTranslation(["path", "catalog", "common"]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const reduced = useReducedMotion();
  const [busy, setBusy] = useState(false);

  const path = useQuery({
    queryKey: ["paths", pathId],
    queryFn: async ({ signal }) => (await FeaturedApi.getFeaturedPath(pathId, { signal })).data,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
  });
  const enrolled = useQuery({
    ...ownedCourseIdsQuery,
    enabled: signedIn,
  });
  usePageTitle(path.data ? t("title", { name: path.data.name }) : t("catalog:hero.fallbackTitle"));

  const notFound = path.isError && toApiError(path.error)?.status === 404;

  if (path.isPending) return <Shell padBottom><PathSkeleton /></Shell>;
  if (notFound || (path.isSuccess && !path.data)) {
    return (
      <Shell>
        <StateCard
          className="mx-auto my-[90px] max-w-[560px]"
          icon={<Route aria-hidden />}
          title={t("notfound.title")}
          text={t("notfound.text")}
          actions={<Link to="/courses" className="tactile inline-flex h-12 items-center rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover">{t("notfound.cta")}</Link>}
        />
      </Shell>
    );
  }
  if (path.isError) {
    return (
      <Shell>
        <StateCard
          className="mx-auto my-[90px] max-w-[560px]"
          tone="error"
          icon={<WifiOff aria-hidden />}
          title={t("error.title")}
          text={t("error.text")}
          actions={
            <>
              <button
                type="button"
                disabled={path.isFetching}
                onClick={() => path.refetch()}
                className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60"
              >
                <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
              </button>
              <Link to="/courses" className="inline-flex h-12 items-center rounded-[14px] bg-surface px-5 text-[15px] font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
                {t("error.explore")}
              </Link>
            </>
          }
        />
      </Shell>
    );
  }

  const data = path.data;
  // a successful answer with no body was shown as "not found" above; this narrows the type for the rest
  if (!data) return null;
  const courses = data.courses;
  const owned = enrolled.data ?? new Set<string>();
  const ownedIds = new Set(courses.map((c) => c.id).filter((id): id is string => Boolean(id && owned.has(id))));
  const notOwned = courses.filter((c) => c.id && !ownedIds.has(c.id));
  const toBuy = notOwned;
  const total = notOwned.reduce((sum, c) => sum + effectivePrice(c), 0);
  const original = notOwned.reduce((sum, c) => sum + (c.price ?? 0), 0);
  const hours = courses.reduce((sum, c) => sum + hoursOf(c), 0);
  const rated = courses.filter((c) => typeof c.rating === "number");
  const average = rated.length ? rated.reduce((sum, c) => sum + (c.rating ?? 0), 0) / rated.length : null;
  const first = courses[0];
  const tag = (index: number) =>
    index === 0 ? t("catalog:hero.start") : index === courses.length - 1 ? t("catalog:hero.goal") : t("catalog:hero.step", { n: index + 1 });

  async function addAll() {
    if (!signedIn) {
      void navigate(`/login?returnUrl=${encodeURIComponent(`/paths/${pathId}`)}`);
      return;
    }
    setBusy(true);
    let added = 0;
    // One at a time: the cart API takes a single course; "already in cart" (409) counts as added.
    for (const course of toBuy) {
      try {
        await CartApi.addToCart(course.id!);
        added += 1;
      } catch (error) {
        // "already in cart" counts as added; an owned course (a paid order) is not added
        if (addToCartFailure(error).added) added += 1;
      }
    }
    setBusy(false);
    await queryClient.invalidateQueries({ queryKey: ["cart"] });
    if (added === toBuy.length) {
      addToast(t("toast.added", { y: added }), "success");
      void navigate("/cart");
    } else if (added > 0) {
      addToast(t("toast.partial", { a: added, y: toBuy.length }), "warning");
    } else {
      addToast(t("common:toast.addToCartFailed"), "error");
    }
  }

  return (
    <Shell padBottom>
      <AgentPage placement="learning_path" pageName={data.name ?? ""} />
      <section className="border-b border-line-strong bg-surface">
        <div className="mx-auto max-w-[1600px] px-8">
          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-end gap-12 pt-6 max-lg:grid-cols-1">
            <div>
              <div className="text-[13px] font-semibold text-fg-subtle">
                <Link to="/courses" className="font-bold text-brand hover:underline">{t("catalog:hero.breadcrumb")}</Link> / {t("breadcrumb")}
              </div>
              <span className="mt-4 block text-xs font-extrabold tracking-[.06em] text-brand">{t("eyebrow", { name: data.name.toUpperCase() })}</span>
              <h1 className="m-0 mt-2.5 text-[44px] font-extrabold leading-[1.14] tracking-[-0.03em] text-fg max-md:text-[34px]">
                <Trans
                  t={t}
                  i18nKey="heading"
                  values={{ role: data.roleTitle }}
                  components={{
                    role: <span className="relative z-0 text-brand after:absolute after:inset-x-0 after:bottom-[3px] after:-z-10 after:h-2.5 after:rounded-md after:bg-pop after:opacity-45" />,
                  }}
                />
              </h1>
              {data.description ? <p className="m-0 mt-3 max-w-[620px] text-base leading-relaxed text-fg-muted">{data.description}</p> : null}
              {ownedIds.size > 0 ? (
                <span className="mt-3.5 inline-flex h-8 items-center gap-2 rounded-full bg-pop-subtle px-3 text-[13px] font-extrabold text-on-pop">
                  <CircleCheck aria-hidden className="size-4" />{t("ownedPill", { x: ownedIds.size, n: courses.length })}
                </span>
              ) : null}
            </div>
            <dl className="m-0 flex flex-wrap justify-end gap-[26px] pb-1.5 max-lg:justify-start">
              <Figure value={String(courses.length)} label={t("figures.courses")} />
              <Figure value={t("figures.months", { n: data.estimatedMonths })} label={t("figures.perWeek", { n: data.hoursPerWeek })} />
              {average !== null ? <Figure value={`${formatRating(average)}★`} label={t("figures.rating")} /> : null}
            </dl>
          </div>
          <PathTrack
            size="wide"
            className="mb-2 mt-2.5"
            stops={courses.map((c) => ({ courseId: c.id!, title: c.title ?? "", thumbnailUrl: c.images?.[0]?.imageUrl }))}
            ownedIds={ownedIds}
            animate={!reduced}
          />
        </div>
      </section>

      <div className="mx-auto grid max-w-[1600px] grid-cols-[360px_minmax(0,1fr)] items-start gap-8 px-8 pt-7 max-lg:grid-cols-1">
        {data.outcomes.length > 0 ? (
          <aside className="sticky top-[88px] rounded-[22px] bg-surface p-5 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] max-lg:static">
            <h2 className="m-0 mb-3 text-[17px] font-extrabold leading-snug text-fg">{t("outcomes")}</h2>
            <ul className="m-0 flex list-none flex-col gap-[11px] p-0">
              {data.outcomes.map((outcome) => (
                <li key={outcome} className="flex gap-2.5 text-[14.5px] font-semibold leading-[1.45] text-fg-muted">
                  <CircleCheck aria-hidden className="mt-px size-[18px] shrink-0 text-ok" />{outcome}
                </li>
              ))}
            </ul>
          </aside>
        ) : <span />}
        <section>
          <h2 className="m-0 mb-3.5 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-fg">{t("cards")}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[18px]">
            {courses.map((course, index) => (
              <PathCourseCard key={course.id} course={course} tag={tag(index)} owned={Boolean(course.id && ownedIds.has(course.id))} />
            ))}
          </div>
        </section>
      </div>

      <PathPurchaseBar
        name={data.name}
        courseCount={courses.length}
        hours={hours}
        total={total}
        original={original}
        ownedCount={ownedIds.size}
        toBuyCount={toBuy.length}
        continueCourseId={first?.id}
        busy={busy}
        onAddAll={addAll}
      />
    </Shell>
  );
}

function Shell({ children, padBottom }: { children: ReactNode; padBottom?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      {/* the fixed purchase bar is 80px; keep the last cards and the footer clear of it */}
      <main className={cn("flex-1", padBottom && "pb-24")}>{children}</main>
      <div className={padBottom ? "pb-20" : undefined}><LearnFooter /></div>
    </div>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse gap-1.5">
      <dt className="text-[13px] font-semibold text-fg-subtle">{label}</dt>
      <dd className="m-0 text-[26px] font-extrabold leading-none tracking-[-0.02em] text-fg">{value}</dd>
    </div>
  );
}

/** Page skeleton: header lines, seven stop circles, the outcomes box and three cards. */
function PathSkeleton() {
  const stops = [["4%", "62%"], ["18%", "28%"], ["33%", "14%"], ["48%", "55%"], ["62%", "62%"], ["77%", "24%"], ["92%", "18%"]];
  return (
    <div aria-busy>
      <section className="border-b border-line-strong bg-surface">
        <div className="mx-auto max-w-[1600px] px-8">
          <div className="flex flex-col gap-3.5 pt-7">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3 w-56" />
            <Skeleton className="h-11 w-[520px] max-w-full" />
            <Skeleton className="h-4 w-[600px] max-w-full" />
          </div>
          <div className="relative h-[300px]">
            {stops.map(([left, top]) => <Skeleton key={left} className="absolute size-[70px] rounded-full" style={{ left, top }} />)}
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1600px] grid-cols-[360px_minmax(0,1fr)] gap-8 px-8 pt-7 max-lg:grid-cols-1">
        <div className="flex flex-col gap-3 rounded-[22px] bg-surface p-5 shadow-[0_0_0_1px_var(--color-line)]">
          <Skeleton className="h-4 w-3/4" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-11/12" /><Skeleton className="h-3.5 w-10/12" />
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[18px]">
          {[0, 1, 2].map((i) => <CourseCardSkeleton key={i} />)}
        </div>
      </div>
      <div data-pinned-bar="" className="fixed inset-x-0 bottom-(--bottom-offset) z-sticky border-t border-line bg-surface/95">
        <div className="mx-auto flex h-20 max-w-[1600px] items-center gap-[18px] px-8">
          <Skeleton className="h-[34px] w-[220px]" />
          <span className="flex-1" />
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-12 w-60 rounded-[14px]" />
        </div>
      </div>
    </div>
  );
}

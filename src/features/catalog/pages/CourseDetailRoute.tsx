import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, SearchX, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentPage } from "@/features/assistant";
import { selectUserId, useAuthStore } from "@/features/auth";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { CoursePurchaseBar, type PurchaseMode } from "@/features/catalog/components/course/CoursePurchaseBar";
import { CourseRail } from "@/features/catalog/components/course/CourseRail";
import { CourseReviewsSection } from "@/features/catalog/components/course/CourseReviewsSection";
import {
  CourseHeroMain, CoursePathSection, CourseSectionNav, InstructorSection, NavBuy, OutlineRoad, OverviewSection, PurchaseTicket, SectionTitle, type BuyState,
} from "@/features/catalog/components/course/CourseStage";
import { PreviewLessonDialog } from "@/features/catalog/components/course/PreviewLessonDialog";
import { chaptersOf, courseMinutes } from "@/features/catalog/components/course/course-model";
import { useCoursePlanAccess } from "@/features/catalog/components/course/course-plan";
import { Reveal } from "@/features/catalog/components/course/Reveal";
import { CartApi, WishlistApi } from "@/shared/api/endpoints/commerce-api";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { LearningProgressApi } from "@/shared/api/endpoints/learning-api";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { formatNumber } from "@/shared/i18n";
import type { CourseLinkState } from "@/shared/lib/course-link";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { addToCartFailure, cartItemsQuery, ownedCourseIdsQuery, wishlistItemsQuery } from "@/shared/api/commerce-queries";
import { cn } from "@/shared/lib/utils";

const RELATED_COUNT = 12;

/** 404 is an answer here (no activity in this course yet), not an error. */
async function orNullOn404<T>(load: () => Promise<{ data?: T }>) {
  try {
    return (await load()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

/**
 * /courses/:courseId — public (D32): a published course's intro, outline, previews and reviews for everyone;
 * owners get the resume point, open lessons and their review (ui-spec-course.md, layout DB2, hero D2 + label C).
 */
export function CourseDetailRoute() {
  const { courseId = "" } = useParams();
  const linkState = (useLocation().state ?? null) as CourseLinkState | null;
  const { t } = useTranslation(["course", "common"]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const userId = useAuthStore(selectUserId) ?? null;
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const course = useQuery({
    queryKey: ["courses", courseId, "detail"],
    queryFn: async ({ signal }) => (await CourseApi.getReadableCourseById(courseId, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
  });
  const found = course.data ?? null;
  const curriculum = useQuery({
    queryKey: ["courses", courseId, "curriculum"],
    queryFn: async () => (await CourseApi.getReadableCurriculum(courseId)).data ?? null,
    enabled: Boolean(found),
  });
  const paths = useQuery({
    queryKey: ["catalog", "featured-paths"],
    queryFn: async () => (await FeaturedApi.getFeaturedPaths()).data ?? [],
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const enrolled = useQuery({
    ...ownedCourseIdsQuery,
    enabled: signedIn,
  });
  const owned = Boolean(enrolled.data?.has(courseId));
  const cart = useQuery({
    ...cartItemsQuery,
    enabled: signedIn && !owned,
  });
  const wishlist = useQuery({
    ...wishlistItemsQuery,
    enabled: signedIn && !owned,
  });
  const progress = useQuery({
    queryKey: ["courses", courseId, "progress"],
    queryFn: async () => {
      const [summary, items] = await Promise.all([
        orNullOn404(() => LearningProgressApi.getMyCourseProgress(courseId)),
        LearningProgressApi.getLearningItemProgressByCourseId(courseId).then((r) => r.data ?? []).catch(() => []),
      ]);
      return { summary, completed: new Set(items.filter((i) => i.isCompleted && i.itemId).map((i) => i.itemId!)) };
    },
    enabled: owned,
    retry: false,
  });
  const last = useQuery({
    queryKey: ["learning", "last-activity", courseId],
    queryFn: ({ signal }) => orNullOn404(() => StudyPlanApi.lastActivity(courseId, { signal })),
    enabled: owned,
    retry: false,
  });
  const instructorId = found?.instructor?.id;
  const instructorCourses = useQuery({
    queryKey: ["courses", "instructor-count", instructorId],
    queryFn: async () => (await CourseApi.getAllCourses({ instructorId, size: 1 })).meta?.totalElements ?? null,
    enabled: Boolean(instructorId),
    staleTime: 5 * 60 * 1000,
  });
  const categoryId = found?.category?.id;
  // the rail scrolls, so it carries more than a grid row would
  const related = useQuery({
    queryKey: ["courses", courseId, "related", categoryId],
    queryFn: async () =>
      ((await CourseApi.getAllCourses({ categoryId, size: RELATED_COUNT + 1, sort: '{"rating":"DESC"}' })).data ?? []).filter((c) => c.id !== courseId).slice(0, RELATED_COUNT),
    enabled: Boolean(categoryId),
    staleTime: 5 * 60 * 1000,
  });

  const plan = useCoursePlanAccess(found, signedIn);
  const heroRef = useRef<HTMLElement>(null);
  // below lg the ticket sits under the hero; the bottom bar takes over once it has scrolled away
  const [ticket, setTicket] = useState<HTMLDivElement | null>(null);
  const [ticketInView, setTicketInView] = useState(false);
  useEffect(() => {
    if (!ticket) return;
    // a sliver of the ticket is not a buy button: most of it must clear the top bar and the phone tab bar
    const observer = new IntersectionObserver(([entry]) => setTicketInView(entry.intersectionRatio >= 0.8), { rootMargin: "-64px 0px -80px 0px", threshold: 0.8 });
    observer.observe(ticket);
    return () => observer.disconnect();
  }, [ticket]);

  usePageTitle(found?.title ?? t("breadcrumb"));

  if (course.isPending) return <Shell padBottom><PageSkeleton /><CoursePurchaseBar mode="loading" minutes={0} lessonCount={0} previewCount={0} /></Shell>;

  const notFound = (course.isError && toApiError(course.error)?.status === 404) || (course.isSuccess && !found);
  if (notFound) {
    return (
      <Shell>
        <StateCard
          className="mx-auto my-[90px] max-w-[560px]"
          icon={<SearchX aria-hidden />}
          title={t("notfound.title")}
          text={t("notfound.text")}
          actions={
            <>
              {linkState?.categoryId && linkState.categoryName ? (
                <Link to={`/courses?categoryId=${linkState.categoryId}`} className="tactile inline-flex h-12 items-center rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover">
                  {t("notfound.category", { category: linkState.categoryName })}
                </Link>
              ) : null}
              <Link to="/courses" className="inline-flex h-12 items-center rounded-[14px] bg-surface px-5 text-[15px] font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
                {t("error.explore")}
              </Link>
            </>
          }
        />
      </Shell>
    );
  }
  if (course.isError || !found) {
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
                disabled={course.isFetching}
                onClick={() => course.refetch()}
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

  const chapters = chaptersOf(curriculum.data);
  const lessons = chapters.flatMap((c) => c.lessons);
  const previews = owned ? [] : lessons.filter((l) => l.preview);
  const firstLocked = lessons.find((l) => !l.preview) ?? null;
  const minutes = courseMinutes(found, lessons);
  // the course's own instructor is never asked to review it (instructor.id is the caller id, uid/sub)
  const isInstructor = Boolean(userId && found.instructor?.id === userId);
  // the first path (by sortOrder) that holds this course
  const path = [...(paths.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder).find((p) => p.courses.some((c) => c.id === courseId)) ?? null;
  const inCart = Boolean(cart.data?.some((item) => item.courseId === courseId));
  const wishlisted = Boolean(wishlist.data?.some((item) => item.courseId === courseId));
  const completed = progress.data?.completed ?? new Set<string>();
  const summary = progress.data?.summary;
  const total = summary?.totalItems || lessons.length;
  const done = summary?.completedItems ?? completed.size;
  // an owner resumes at the last lesson touched, else the first one not done
  const at = owned && last.data ? lessons.find((l) => l.id === last.data?.lessonId) : undefined;
  const resumeLesson = owned ? at ?? lessons.find((l) => !completed.has(l.id)) ?? lessons[0] : undefined;
  const resumeHref = resumeLesson ? `/learning/${courseId}?lessonId=${resumeLesson.id}` : `/learning/${courseId}`;
  const mode: PurchaseMode = owned ? "owned" : inCart ? "incart" : "buy";

  const toLogin = () => navigate(`/login?returnUrl=${encodeURIComponent(`/courses/${courseId}`)}`);

  async function addToCart(): Promise<boolean> {
    if (!signedIn) { void toLogin(); return false; }
    setBusy(true);
    try {
      await CartApi.addToCart(courseId);
    } catch (error) {
      // already in the cart counts as added; already owned (a paid order) does not
      const failure = addToCartFailure(error);
      if (failure.toast) {
        addToast(t(failure.toast.key), failure.toast.tone);
        return false;
      }
    } finally {
      setBusy(false);
    }
    await queryClient.invalidateQueries({ queryKey: ["cart"] });
    addToast(t("common:toast.addedToCart"), "success");
    return true;
  }

  async function buyNow() {
    // checkout covers the whole cart, so "buy now" = make sure it is in the cart, then check out
    if (inCart || (await addToCart())) void navigate("/checkout");
  }

  async function removeFromCart() {
    setBusy(true);
    try {
      await CartApi.removeFromCart(courseId);
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
    } catch {
      addToast(t("bar.removeFailed"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function toggleWishlist() {
    if (!signedIn) { void toLogin(); return; }
    try {
      if (wishlisted) await WishlistApi.removeFromWishlist(courseId);
      else await WishlistApi.addToWishlist(courseId);
      await queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    } catch {
      addToast(t("bar.wishlistFailed"), "error");
    }
  }

  const outline = curriculum.isPending ? (
    <div className="mt-[30px] flex flex-col gap-3" aria-busy>
      <Skeleton className="mb-2 h-[26px] w-[300px]" />
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-[18px]" />)}
    </div>
  ) : curriculum.isError ? (
    <SectionRetry onRetry={() => curriculum.refetch()} />
  ) : (
    <OutlineRoad course={found} chapters={chapters} owned={owned} completedIds={completed} onPreview={setPreviewId} />
  );
  const reviews = <CourseReviewsSection courseId={courseId} canWrite={owned && !isInstructor} currentUserId={signedIn ? userId : null} />;
  const relatedTitle = t("related", { category: found.category?.name ?? "" });
  const relatedRow = related.data && related.data.length > 0 ? <CourseRail title={relatedTitle} courses={related.data} /> : null;
  const purchaseMode = signedIn && enrolled.isPending ? null : mode;
  const buyState: BuyState | null = purchaseMode ? {
    course: found,
    mode: purchaseMode,
    plan,
    progress: owned ? { done, total } : null,
    wishlisted,
    busy,
    resumeHref,
    onAdd: () => void addToCart(),
    onBuyNow: () => void buyNow(),
    onToggleWishlist: () => void toggleWishlist(),
  } : null;

  return (
    <Shell padBottom>
      <AgentPage placement="course_page" context={{ courseId }} pageName={found.title ?? ""} />
      <CourseHeroMain
        ref={heroRef}
        buyRef={setTicket}
        course={found}
        path={path}
        minutes={minutes}
        lessonCount={lessons.length}
        buy={buyState ? <PurchaseTicket s={buyState} path={path} minutes={minutes} lessonCount={lessons.length} /> : null}
      />
      <CourseSectionNav
        links={[
          { id: "overview", label: t("stage.tabOverview") },
          ...(path ? [{ id: "path", label: t("v4.navPath") }] : []),
          { id: "outline", label: t("stage.tabOutline", { n: lessons.length }) },
          ...(found.instructor?.name ? [{ id: "instructor", label: t("stage.tabInstructor") }] : []),
          { id: "reviews", label: t("stage.tabReviews", { n: formatNumber(found.ratingCount ?? 0) }) },
        ]}
        buy={buyState ? <NavBuy s={buyState} /> : undefined}
        watch={heroRef}
      />
      <div className="mx-auto max-w-[1200px] px-8 pb-28 max-md:px-4">
        <OverviewSection course={found} chapters={chapters} />
        {path ? <CoursePathSection course={found} path={path} /> : null}
        <section id="outline" className="scroll-mt-36">
          <SectionTitle>{t("journey.title")}</SectionTitle>
          {outline}
        </section>
        <InstructorSection course={found} instructorCourses={instructorCourses.data ?? null} />
        <Reveal id="reviews" className="scroll-mt-36">{reviews}</Reveal>
        {relatedRow ? <Reveal>{relatedRow}</Reveal> : null}
      </div>

      <CoursePurchaseBar
        course={found}
        mode={signedIn && enrolled.isPending ? "loading" : mode}
        minutes={minutes}
        lessonCount={lessons.length}
        previewCount={previews.length}
        progress={owned ? { done, total } : null}
        wishlisted={wishlisted}
        busy={busy}
        resumeHref={resumeHref}
        onAdd={() => void addToCart()}
        onBuyNow={() => void buyNow()}
        onRemove={() => void removeFromCart()}
        onToggleWishlist={() => void toggleWishlist()}
        className="lg:hidden"
        away={ticketInView}
        planHeld={Boolean(plan?.held)}
      />

      {previewId && previews.length > 0 ? (
        <PreviewLessonDialog
          course={found}
          lessons={previews}
          firstLocked={firstLocked}
          remaining={lessons.length - previews.length}
          openId={previewId}
          busy={busy}
          canAdd={!inCart}
          onOpenChange={setPreviewId}
          onAddToCart={() => void addToCart().then((ok) => { if (ok) setPreviewId(null); })}
        />
      ) : null}
    </Shell>
  );
}

function Shell({ children, padBottom }: { children: ReactNode; padBottom?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      {/* fixed purchase bar (80px, 64px below md) plus the assistant launcher above it (up to ~152px): keep both clear */}
      <div className={cn("flex-1", padBottom && "pb-24")}>{children}</div>
      <div className={padBottom ? "bg-ink pb-40" : undefined}><LearnFooter /></div>
    </div>
  );
}

function SectionRetry({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation(["course", "common"]);
  return (
    <StateCard
      framed
      className="mt-[30px]"
      tone="error"
      icon={<RefreshCw aria-hidden />}
      title={t("section.failed")}
      actions={<button type="button" onClick={onRetry} className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand">{t("common:state.retry")}</button>}
    />
  );
}

/** The hero's shape (ink, title lines, a grey road), the chapter boxes and the side boxes. */
function PageSkeleton() {
  return (
    <div aria-busy>
      <section className="relative h-[640px] overflow-hidden bg-ink">
        <div className="skeleton-on-ink relative z-[1] mx-auto flex max-w-[1600px] flex-col gap-3.5 px-8 pt-[30px]">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-[26px] w-[200px] rounded-full" />
          <Skeleton className="h-10 w-[560px] max-w-full" />
          <Skeleton className="h-3.5 w-[520px] max-w-full" />
          <Skeleton className="h-3.5 w-[420px] max-w-full" />
        </div>
        <svg viewBox="0 0 1400 260" preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 bottom-0 h-[260px] w-full">
          <path d="M40 250 C 300 240, 360 170, 640 160 S 1000 140, 960 90 S 1180 40, 1360 36" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="46" strokeLinecap="round" />
        </svg>
      </section>
      <div className="mx-auto grid max-w-[1600px] grid-cols-[minmax(0,1fr)_360px] gap-9 px-8 max-lg:grid-cols-1">
        <div className="flex flex-col gap-3 pt-[30px]">
          <Skeleton className="mb-2 h-[26px] w-[300px]" />
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-[18px]" />)}
        </div>
        <div className="flex flex-col gap-3 pt-[30px]">
          <Skeleton className="h-[180px] rounded-[20px]" />
          <Skeleton className="h-[140px] rounded-[20px]" />
        </div>
      </div>
    </div>
  );
}

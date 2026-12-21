import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Flag, MessageSquareText, Pencil, RefreshCw, Star, ThumbsUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ReviewApi, SocialStatisticsApi } from "@/shared/api/endpoints/social-api";
import { formatNumber, formatRating, localeOf } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { ReviewResponse } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { ReportReviewDialog } from "./ReportReviewDialog";
import { ReviewComposer } from "./ReviewComposer";

interface CourseReviewsSectionProps {
  courseId: string;
  /** Owner: the composer, or their own review with "Sửa" */
  canWrite: boolean;
  /** null → no "Báo cáo"; "Hữu ích" goes to sign-in */
  currentUserId: string | null;
}

const PAGE = 10;
const card = "rounded-[18px] bg-surface px-[18px] py-4 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]";

/** "Học viên đánh giá": the summary, the paged list, and for owners writing and editing their own review. */
export function CourseReviewsSection({ courseId, canWrite, currentUserId }: CourseReviewsSectionProps) {
  const { t, i18n } = useTranslation("course");
  const { hash } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState<Set<string>>(new Set());
  const [liked, setLiked] = useState<Map<string, boolean>>(new Map());

  useEffect(() => {
    if (hash !== "#reviews") return;
    const frame = window.requestAnimationFrame(() => document.getElementById("reviews")?.scrollIntoView({ block: "start" }));
    return () => window.cancelAnimationFrame(frame);
  }, [hash]);

  const stats = useQuery({
    queryKey: ["reviews", courseId, "stats"],
    queryFn: async ({ signal }) => (await SocialStatisticsApi.getReviewStatistics(courseId, { signal })).data ?? null,
  });
  const list = useInfiniteQuery({
    queryKey: ["reviews", courseId, "list"],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) =>
      ReviewApi.getReviewsByCourseId({ courseId, page: pageParam, size: PAGE, sort: '{"createdAt":"DESC"}' }, { signal }),
    getNextPageParam: (last, _all, page) => (page < (last.meta?.totalPages ?? 1) ? page + 1 : undefined),
  });

  const reviews = list.data?.pages.flatMap((p) => p.data ?? []) ?? [];
  const mine = canWrite && currentUserId ? reviews.find((r) => r.userId === currentUserId) : undefined;
  const others = mine ? reviews.filter((r) => r.id !== mine.id) : reviews;
  const count = stats.data?.reviewCount ?? 0;
  const average = stats.data?.averageRating ?? 0;
  const dist = stats.data?.ratingDistribution ?? {};
  const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(localeOf(i18n.language)) : "");

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["reviews", courseId] }),
      queryClient.invalidateQueries({ queryKey: ["courses", courseId, "detail"] }),
    ]);
  }

  async function save(value: { rating: number; content: string }) {
    setSaving(true);
    try {
      if (mine?.id) await ReviewApi.updateReview(mine.id, value);
      else await ReviewApi.createReview({ courseId, ...value });
      addToast(t("composer.thanks"), "success");
      setEditing(false);
      await refresh();
    } catch {
      addToast(t("composer.failed"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleHelpful(review: ReviewResponse) {
    if (!currentUserId) {
      void navigate(`/login?returnUrl=${encodeURIComponent(`/courses/${courseId}`)}`);
      return;
    }
    const id = review.id!;
    const was = liked.get(id) ?? Boolean(review.reactions?.some((r) => r.userId === currentUserId && r.liked));
    setLiked((m) => new Map(m).set(id, !was));
    try {
      await ReviewApi.reactReview(id, { liked: !was });
    } catch {
      setLiked((m) => new Map(m).set(id, was));
    }
  }

  async function sendReport(reason: string) {
    if (!reportId) return;
    setReporting(true);
    try {
      await ReviewApi.reportReview(reportId, { reason });
      setReported((s) => new Set(s).add(reportId));
      setReportId(null);
      addToast(t("report.sent"), "success");
    } catch {
      addToast(t("report.failed"), "error");
    } finally {
      setReporting(false);
    }
  }

  function helpfulCount(review: ReviewResponse) {
    const base = review.reactions?.filter((r) => r.liked).length ?? 0;
    const serverMine = Boolean(review.reactions?.some((r) => r.userId === currentUserId && r.liked));
    const local = review.id ? liked.get(review.id) : undefined;
    return local === undefined ? base : base + (local ? 1 : 0) - (serverMine ? 1 : 0);
  }

  const reviewCard = (review: ReviewResponse, own = false) => {
    const isLiked = review.id ? liked.get(review.id) ?? Boolean(review.reactions?.some((r) => r.userId === currentUserId && r.liked)) : false;
    const name = review.user?.name || t("reviews.anonymous");
    return (
      <article key={review.id} className={cn(card, own && "mb-3 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1.5px_var(--color-brand-subtle)]")}>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          {review.user?.avatarUrl
            ? <img src={review.user.avatarUrl} alt="" className="size-[38px] shrink-0 rounded-full object-cover" />
            : <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-brand-subtle text-sm font-extrabold text-brand">{name.charAt(0)}</span>}
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">
            <b className={cn("text-sm font-extrabold", own ? "text-brand" : "text-fg")}>{own ? t("reviews.mine") : name}</b>
            <small className="block text-xs font-semibold text-fg-subtle">{date(review.createdAt)}</small>
          </span>
          <Stars value={review.rating ?? 0} className="ml-auto shrink-0" />
          {own ? (
            <button type="button" onClick={() => setEditing(true)} className="ml-3 inline-flex h-[30px] items-center gap-1.5 rounded-full bg-brand-subtle px-3 text-[12.5px] font-extrabold text-brand">
              <Pencil aria-hidden className="size-[13px]" />{t("reviews.edit")}
            </button>
          ) : null}
        </div>
        {review.content ? <p className="m-0 mt-2.5 text-[14.5px] font-medium leading-relaxed text-fg">{review.content}</p> : null}
        {review.reply?.content ? (
          <div className="mt-2.5 rounded-xl bg-soft px-3 py-2.5 text-[13.5px] font-medium leading-normal text-fg-muted">
            <b className="text-fg">{t("reviews.replied", { name: review.reply.instructor?.name ?? "" })}</b> {review.reply.content}
          </div>
        ) : null}
        {!own ? (
          <div className="mt-2.5 flex items-center gap-3.5 text-[12.5px] font-bold text-fg-subtle">
            <button type="button" onClick={() => void toggleHelpful(review)} aria-pressed={isLiked} className={cn("inline-flex min-h-6 min-w-6 items-center gap-1.5 hover:text-fg", isLiked && "text-brand")}>
              <ThumbsUp aria-hidden className={cn("size-3.5", isLiked && "fill-current")} />{t("reviews.helpful", { n: helpfulCount(review) })}
            </button>
            {currentUserId && review.userId !== currentUserId ? (
              review.id && reported.has(review.id) ? (
                <span className="ml-auto inline-flex items-center gap-1.5 opacity-70"><Flag aria-hidden className="size-3.5" />{t("reviews.reported")}</span>
              ) : (
                <button type="button" onClick={() => setReportId(review.id ?? null)} className="ml-auto inline-flex min-h-6 min-w-6 items-center gap-1.5 hover:text-fg">
                  <Flag aria-hidden className="size-3.5" />{t("reviews.report")}
                </button>
              )
            ) : null}
          </div>
        ) : null}
      </article>
    );
  };

  return (
    <section id="reviews" className="mt-[30px] scroll-mt-24">
      <h2 className="m-0 mb-3.5 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-fg">
        {t("reviews.title")}
        {count ? <small className="ml-2.5 text-sm font-semibold tracking-normal text-fg-subtle">{t("reviews.count", { c: formatNumber(count) })}</small> : null}
      </h2>
      <div className="grid grid-cols-[280px_minmax(0,1fr)] items-start gap-6 max-lg:grid-cols-1">
        <div className={cn(card, "p-5")}>
          {stats.isPending ? (
            <div className="flex flex-col gap-2"><Skeleton className="h-11 w-28" /><Skeleton className="h-4 w-32" />{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-2 w-full" />)}</div>
          ) : (
            <>
              <span className="flex items-baseline gap-2">
                <b className="text-[44px] font-extrabold leading-none tracking-[-0.03em] text-fg">{count ? formatRating(average) : "–"}</b>
                <span className="text-[13px] font-semibold text-fg-subtle">{t("reviews.outOf")}</span>
              </span>
              <Stars value={Math.round(average)} size="lg" className="mb-3.5 mt-1.5" />
              {[5, 4, 3, 2, 1].map((star) => {
                const pct = count ? Math.round(((dist[String(star)] ?? 0) / count) * 100) : 0;
                return (
                  <span key={star} className="mt-[7px] grid grid-cols-[16px_1fr_34px] items-center gap-2 text-xs font-bold text-fg-muted">
                    {star}
                    <i className="h-2 overflow-hidden rounded-lg bg-soft"><b className="block h-full rounded-lg bg-star" style={{ width: `${pct}%` }} /></i>
                    <em className="text-right not-italic text-fg-subtle">{pct}%</em>
                  </span>
                );
              })}
            </>
          )}
        </div>

        <div>
          {canWrite && !list.isPending ? (
            mine && !editing ? reviewCard(mine, true) : (
              <ReviewComposer
                key={mine?.id ?? "new"}
                initial={mine ? { rating: mine.rating ?? 0, content: mine.content ?? "" } : undefined}
                editing={Boolean(mine)}
                busy={saving}
                onSubmit={(value) => void save(value)}
                onCancel={() => setEditing(false)}
              />
            )
          ) : null}

          {list.isPending ? (
            <div className="flex flex-col gap-3">{[0, 1].map((i) => <div key={i} className={cn(card, "flex flex-col gap-2.5")}><Skeleton className="h-4 w-40" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-10/12" /></div>)}</div>
          ) : list.isError ? (
            <StateCard framed tone="error" icon={<RefreshCw aria-hidden />} title={t("section.failed")}
              actions={<button type="button" onClick={() => list.refetch()} className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand">{t("common:state.retry")}</button>} />
          ) : others.length === 0 && !mine ? (
            <StateCard framed icon={<MessageSquareText aria-hidden />} title={t("reviews.empty")} text={t(canWrite ? "reviews.emptyTextWrite" : "reviews.emptyText")} />
          ) : (
            <div className="flex flex-col gap-3">{others.map((review) => reviewCard(review))}</div>
          )}

          {list.hasNextPage ? (
            <button
              type="button"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
              className="mt-3 grid h-11 w-full place-items-center rounded-[14px] text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft disabled:opacity-60"
            >
              {t("reviews.more")}
            </button>
          ) : null}
        </div>
      </div>

      {reportId ? <ReportReviewDialog busy={reporting} onClose={() => setReportId(null)} onSend={(reason) => void sendReport(reason)} /> : null}
    </section>
  );
}

function Stars({ value, size = "sm", className }: { value: number; size?: "sm" | "lg"; className?: string }) {
  return (
    <span className={cn("flex gap-px", className)} aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={cn(size === "lg" ? "size-[18px]" : "size-3.5", n <= value ? "fill-star text-star" : "text-line-strong")} />
      ))}
    </span>
  );
}

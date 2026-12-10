import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { selectUserId, useAuthStore } from "@/features/auth";
import { track, trackOnce, useExposure } from "@/shared/analytics";
import { RecommendationApi } from "@/shared/api/endpoints/recommendation-api";
import { useToastStore } from "@/shared/stores/toast-store";
import { CourseCard } from "@/shared/ui/learn/CourseCard";
import { setRecommendationHidden, useRecommendations, type RecommendedCourse } from "../api/recommendations";
import { ownedCourseIdsQuery } from "@/shared/api/commerce-queries";

type Dismissal = "dismissing" | "dismissed" | "restoring";

function reasonText(t: TFunction<"week">, item: RecommendedCourse) {
  switch (item.reasonCode) {
    case "MATCHES_CATEGORY":
      if (!item.course.category?.name) return null;
      return item.goal
        ? t("recommend.reason.categoryForGoal", { category: item.course.category.name, goal: t(`recommend.goal.${item.goal}`) })
        : t("recommend.reason.category", { category: item.course.category.name });
    case "SIMILAR_TO_ENROLLED":
      return item.basedOnTitle ? t("recommend.reason.enrolled", { course: item.basedOnTitle }) : null;
    case "SIMILAR_TO_SAVED":
      return item.basedOnTitle ? t("recommend.reason.saved", { course: item.basedOnTitle }) : null;
    case "SIMILAR_TO_VIEWED":
      return item.basedOnTitle ? t("recommend.reason.viewed", { course: item.basedOnTitle }) : null;
    case "POPULAR":
      return t("recommend.reason.popular");
    default:
      return null;
  }
}

/** "Gợi ý cho bạn" on the week page, minus enrolled and own courses; renders nothing while loading, on error (401 included) or when empty. */
export function RecommendedRow({ shelf = false }: { /** the home's shelf: a section heading like its neighbours, no top margin */ shelf?: boolean } = {}) {
  const { t } = useTranslation("week");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const slate = useRecommendations();
  const userId = useAuthStore(selectUserId);
  // same key and shape as the catalog pages, so the set is shared from cache
  const enrolled = useQuery({
    ...ownedCourseIdsQuery,
  });
  // Dismissed in this mount: the card's slot keeps an undo notice instead of disappearing.
  const [dismissals, setDismissals] = useState<Record<string, Dismissal>>({});

  const items = (slate.data?.items ?? []).filter((item) => {
    const id = item.course.id!;
    if (enrolled.data?.has(id) || (userId && item.course.instructor?.id === userId)) return false;
    return !slate.data?.hidden.includes(id) || dismissals[id];
  });
  // wait for the enrolled set so an owned course never flashes in
  if (enrolled.isPending || !items.length) return null;

  function mark(courseId: string, state: Dismissal | undefined) {
    setDismissals((current) => {
      const next = { ...current };
      if (state) next[courseId] = state;
      else delete next[courseId];
      return next;
    });
  }

  async function dismiss(item: RecommendedCourse) {
    const courseId = item.course.id!;
    mark(courseId, "dismissing");
    try {
      await RecommendationApi.recordInteraction({ courseId, interactionType: "DISMISS", recommendationId: item.recommendationId });
      setRecommendationHidden(queryClient, courseId, true);
      mark(courseId, "dismissed");
    } catch {
      mark(courseId, undefined);
      addToast(t("recommend.failed"), "error");
    }
  }

  async function undo(item: RecommendedCourse) {
    const courseId = item.course.id!;
    mark(courseId, "restoring");
    try {
      await RecommendationApi.recordInteraction({ courseId, interactionType: "UNDISMISS", recommendationId: item.recommendationId });
      setRecommendationHidden(queryClient, courseId, false);
      mark(courseId, undefined);
    } catch {
      mark(courseId, "dismissed");
      addToast(t("recommend.failed"), "error");
    }
  }

  function open(item: RecommendedCourse, position: number) {
    void RecommendationApi.recordInteraction({ courseId: item.course.id!, interactionType: "CLICK", recommendationId: item.recommendationId }).catch(() => undefined);
    track("recommendation_clicked", { recommendationId: item.recommendationId, courseId: item.course.id!, position });
  }

  return (
    <section className={shelf ? undefined : "mt-7"} aria-labelledby="recommend-title">
      <h2 id="recommend-title" className={shelf ? "m-0 mb-3 text-lg font-extrabold normal-case text-fg" : "m-0 mb-3 text-[13px] font-extrabold tracking-[.05em] text-fg-subtle"}>{shelf ? t("recommend.shelfTitle") : t("recommend.title")}</h2>
      <div className="grid grid-cols-2 gap-4 min-[1400px]:grid-cols-4 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:overflow-x-auto max-md:pb-3 max-md:pt-1">
        {items.map((item, position) => {
          const courseId = item.course.id!;
          const state = dismissals[courseId];
          if (state && state !== "dismissing") {
            return (
              <div key={courseId} aria-live="polite" className="flex flex-col items-start justify-center gap-2 rounded-2xl bg-pop-subtle px-4 py-5 max-md:w-[min(260px,80vw)] max-md:shrink-0 max-md:snap-start text-[13px] font-semibold leading-snug text-on-pop">
                <span>{t("recommend.dismissed")}</span>
                <button type="button" disabled={state === "restoring"} onClick={() => void undo(item)} className="font-extrabold hover:underline disabled:opacity-60">
                  {t("recommend.undo")}
                </button>
              </div>
            );
          }
          const reason = reasonText(t, item);
          return (
            <SeenCard key={courseId} item={item} position={position}>
              <CourseCard
                course={item.course}
                onOpen={() => open(item, position)}
                note={reason ? (
                  <span className="flex items-start gap-1.5 text-[12.5px] font-semibold leading-snug text-fg-muted">
                    <Sparkles aria-hidden className="mt-px size-3.5 shrink-0 text-brand" />
                    <span className="line-clamp-2 min-w-0">{reason}</span>
                  </span>
                ) : null}
                action={
                  <button
                    type="button"
                    disabled={state === "dismissing"}
                    onClick={() => void dismiss(item)}
                    aria-label={t("recommend.dismissLabel", { course: item.course.title ?? "" })}
                    className="rounded-lg px-1.5 py-1 text-[12.5px] font-bold text-fg-subtle hover:bg-soft hover:text-fg disabled:opacity-60"
                  >
                    {t("recommend.dismiss")}
                  </button>
                }
              />
            </SeenCard>
          );
        })}
      </div>
    </section>
  );
}

/** Records the impression once the card has really been seen; a one-cell grid so the card still fills its row. */
function SeenCard({ item, position, children }: { item: RecommendedCourse; position: number; children: ReactNode }) {
  const courseId = item.course.id!;
  const ref = useExposure(() => trackOnce(`rec:${item.recommendationId}:${courseId}`, "recommendation_shown", {
    recommendationId: item.recommendationId, courseId, position, rankerVersion: item.rankerVersion,
  }));
  // data-moment-slot: where the onboarding welcome scene's course cards land
  return <div ref={ref} data-moment-slot className="grid min-w-0 max-md:w-[min(260px,80vw)] max-md:shrink-0 max-md:snap-start">{children}</div>;
}

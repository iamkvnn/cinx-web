import { TodayReviewCard } from "@/features/review/components/TodayReviewCard";
import { useReviewToday } from "@/features/review/review-data";
import { useExperiment, useExperimentExposure } from "@/shared/analytics";

/** The first experiment (P0-07): control shows the card, "hidden" does not; the goal is answering a review within 7 days. */
export const WEEK_REVIEW_CARD = "week_review_card";

/** "Ôn tập hôm nay": how many missed quiz questions are due, shown only when some are (`TodayReviewCard`). */
export function ReviewCard() {
  const queue = useReviewToday();
  const due = queue.data ? Math.min(queue.data.dueTotal, queue.data.dailyCap) : 0;
  const variant = useExperiment(WEEK_REVIEW_CARD);
  // both variants are exposed at the same spot, the card's slot, or the hidden group would be counted differently
  const slot = useExperimentExposure(WEEK_REVIEW_CARD, variant, due > 0);
  if (due === 0 || variant === undefined) return null;

  // zero height, and its negative margin takes back the column's gap, so the layout is as if it were not there
  const marker = <i ref={slot} aria-hidden className="-mt-3.5 block h-0" />;
  if (variant !== "control" || !queue.data) return marker;
  return <>{marker}<TodayReviewCard queue={queue.data} due={due} /></>;
}

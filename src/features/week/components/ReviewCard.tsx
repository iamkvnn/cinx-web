import { TodayReviewCard } from "@/features/review/components/TodayReviewCard";
import { useReviewToday } from "@/features/review/review-data";

/** "Ôn tập hôm nay": how many missed quiz questions are due, shown only when some are (`TodayReviewCard`). */
export function ReviewCard() {
  const queue = useReviewToday();
  const due = queue.data ? Math.min(queue.data.dueTotal, queue.data.dailyCap) : 0;
  if (due === 0 || !queue.data) return null;
  return <TodayReviewCard queue={queue.data} due={due} />;
}

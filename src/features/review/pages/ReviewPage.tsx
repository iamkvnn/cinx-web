import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { usePageTitle } from "@/shared/components/PageTitle";
import type { ReviewToday } from "@/shared/types/review";
import { ReviewSession } from "../components/ReviewSession";
import { ReviewEmpty, ReviewError, ReviewLoading } from "../components/ReviewStates";
import { useReviewToday } from "../review-data";

/** /review: today's spaced review, one missed quiz question at a time (P3-05). Nothing here touches an official score. */
export function ReviewPage() {
  const { t } = useTranslation("review");
  usePageTitle(t("title"));
  const queue = useReviewToday();
  const body = queue.data ? <Visit queue={queue.data} />
    : queue.isPending ? <ReviewLoading /> : <ReviewError onRetry={() => void queue.refetch()} />;
  return (
    <div className="min-h-screen bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="mx-auto max-w-[1600px] px-8 max-sm:px-4">{body}</main>
    </div>
  );
}

/** The queue as first loaded: answering moves questions to later days, and the refetch that follows must not end or reshuffle this visit. */
function Visit({ queue }: { queue: ReviewToday }) {
  const [taken] = useState(queue);
  if (taken.items.length === 0) return <ReviewEmpty />;
  return <ReviewSession items={taken.items} dueTotal={taken.dueTotal} />;
}

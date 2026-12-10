import { useQuery } from "@tanstack/react-query";
import { ReviewApi } from "@/shared/api/endpoints/review-api";
import type { QuizSessionQuestionResponse } from "@/shared/types/learning";
import type { ReviewItem } from "@/shared/types/review";

export const REVIEW_TODAY_KEY = ["learning", "reviews", "today"] as const;

/** Today's queue; the review page reads it once per visit, the week page shows its count. */
export function useReviewToday(enabled = true) {
  return useQuery({
    queryKey: REVIEW_TODAY_KEY,
    queryFn: async ({ signal }) => (await ReviewApi.today({ signal })).data,
    enabled,
    staleTime: 60_000,
  });
}

/** The quiz player renders a review item as it renders a session question. */
export function asSessionQuestion(item: ReviewItem): QuizSessionQuestionResponse {
  return {
    id: item.reviewItemId,
    questionId: item.questionId,
    questionType: item.questionType,
    scoringMethod: item.scoringMethod,
    questionText: item.questionText,
    options: item.options.map((o) => ({ id: o.id, optionText: o.optionText, side: o.side ?? undefined })),
  };
}

/** Today's date in Vietnam, where review days are counted (ISO yyyy-mm-dd). */
export function vietnamToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

export function daysUntil(isoDay: string, today = vietnamToday()) {
  return Math.round((Date.parse(isoDay) - Date.parse(today)) / 86_400_000);
}

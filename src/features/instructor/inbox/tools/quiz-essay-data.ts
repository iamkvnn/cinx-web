import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuizSessionApi } from "@/shared/api/endpoints/learning-api";
import type { QuizSessionQuestionResponse, QuizSessionResponse } from "@/shared/types";
import { studioKeys } from "../../lib/studio-keys";

const PAGE = 100;
/** a safety stop: 50 pages of 100 attempts */
const MAX_PAGES = 50;

/**
 * The PENDING_GRADE attempts of one quiz lesson, oldest first. The sessions endpoint has no status filter, so the
 * pages are read until `expected` pending ones are found (the inbox group's count, or the quiz's pendingEssays) or the
 * pages run out. Saving a grade patches the cached attempt (status GRADED, its score) instead of refetching, so the
 * learner chips and the Quiz page's list can show what was graded in this visit.
 */
export function usePendingQuizSessions(lessonId: string, expected: number | undefined, enabled = true) {
  return useQuery({
    queryKey: studioKeys.quizEssays(lessonId),
    queryFn: async () => {
      const found: QuizSessionResponse[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const res = await QuizSessionApi.getQuizSessions(lessonId, { page, size: PAGE, sort: JSON.stringify({ startTime: "ASC" }) });
        const rows = res.data ?? [];
        found.push(...rows.filter((s) => s.status === "PENDING_GRADE"));
        const pages = res.meta?.totalPages ?? 1;
        if (!rows.length || page >= pages || (expected !== undefined && found.length >= expected)) break;
      }
      return found;
    },
    enabled: Boolean(lessonId) && enabled,
    staleTime: 60_000,
    retry: false,
  });
}

/** One attempt's questions with the learner's answers (multiple choice already scored as a 0–1 fraction). */
export function sessionQuestionsQuery(sessionId: string) {
  return {
    queryKey: studioKeys.quizSession(sessionId),
    queryFn: async () => {
      const res = await QuizSessionApi.getQuizSessionQuestions(sessionId, { page: 1, size: 100 });
      return [...(res.data ?? [])].sort((a, b) => (a.questionOrder ?? 0) - (b.questionOrder ?? 0));
    },
    staleTime: 5 * 60_000,
    retry: false,
  };
}

export function useSessionQuestions(sessionId: string | undefined) {
  return useQuery({ ...sessionQuestionsQuery(sessionId ?? ""), enabled: Boolean(sessionId) });
}

/** Writes the grade-essay response over the cached attempt. */
export function usePatchQuizSession(lessonId: string) {
  const queryClient = useQueryClient();
  return (session: QuizSessionResponse) =>
    queryClient.setQueryData<QuizSessionResponse[]>(studioKeys.quizEssays(lessonId), (old) => old?.map((s) => (s.id === session.id ? { ...s, ...session } : s)));
}

export const isEssay = (q: QuizSessionQuestionResponse) => q.questionType === "ESSAY";

/** When the attempt was handed in. */
export const submittedAt = (s: QuizSessionResponse) => s.quizSessionSubmission?.submissionTime ?? s.endTime ?? s.startTime ?? "";

/** "7/9" of the auto-scored part and the essays left, from the attempt's questions. */
export function autoPart(questions: QuizSessionQuestionResponse[]) {
  const auto = questions.filter((q) => !isEssay(q));
  return { correct: auto.filter((q) => (q.score ?? 0) >= 1).length, total: auto.length, essays: questions.length - auto.length };
}

/**
 * The quiz score after grading, as the server computes it (QuizService.gradeEssay): the mean of every question's
 * 0–1 score × 10, an essay counting score / 10. Null while an essay has no score.
 */
export function totalAfter(questions: QuizSessionQuestionResponse[], scores: Record<string, number | null>) {
  if (!questions.length) return null;
  let sum = 0;
  for (const q of questions) {
    if (isEssay(q)) {
      const v = q.questionId ? scores[q.questionId] : null;
      if (v === null || v === undefined) return null;
      sum += v / 10;
    } else {
      sum += q.score ?? 0;
    }
  }
  return (sum / questions.length) * 10;
}

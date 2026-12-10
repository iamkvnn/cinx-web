import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { defaultAnswer, encodeAnswer, isAnswered, type QuizAnswer } from "@/features/player/components/quiz/quiz-answers";
import { track } from "@/shared/analytics";
import { ReviewApi } from "@/shared/api/endpoints/review-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type { ReviewAnswer, ReviewItem } from "@/shared/types/review";
import { REVIEW_TODAY_KEY, asSessionQuestion } from "../review-data";

/** One answered question of the visit: where it was, where it went. */
export type ReviewOutcome = { item: ReviewItem; answer: ReviewAnswer };

const secondsSince = (start: number) => Math.round((Date.now() - start) / 1000);

/**
 * One visit of today's queue (the built page's rules, unchanged): one question at a time, an idempotency key per
 * question kept across retries, the seconds spent sent as activity, and the queue refetched only once the visit ends.
 */
export function useReviewSession(items: ReviewItem[]) {
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<QuizAnswer>(() => defaultAnswer(asSessionQuestion(items[0])));
  const [outcomes, setOutcomes] = useState<ReviewOutcome[]>([]);
  const [done, setDone] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, [index]);
  const key = useRef(newIdempotencyKey());

  const item = items[index];
  const question = asSessionQuestion(item);
  const result = outcomes[index]?.answer ?? null;

  const check = useMutation({
    mutationFn: async () => {
      const response = await ReviewApi.answer(item.reviewItemId, { userAnswer: encodeAnswer(question, answer), elapsedSeconds: secondsSince(shownAt.current) }, key.current);
      if (!response.data) throw new Error("The review answer came back empty");
      return response.data;
    },
    onSuccess: (data) => {
      setOutcomes((list) => [...list, { item, answer: data }]);
      track("learning_action_completed", { action: "review_answered", courseId: item.courseId, lessonId: item.lessonId, correct: data.correct });
    },
  });

  function submit() {
    if (result || check.isPending || !isAnswered(answer)) return;
    check.mutate();
  }

  function next() {
    if (!result) return;
    if (index + 1 >= items.length) {
      setDone(true);
      void queryClient.invalidateQueries({ queryKey: REVIEW_TODAY_KEY });
      return;
    }
    setIndex(index + 1);
    setAnswer(defaultAnswer(asSessionQuestion(items[index + 1])));
    check.reset();
    key.current = newIdempotencyKey();
  }

  return { index, item, question, answer, setAnswer, result, outcomes, done, check, submit, next, answered: isAnswered(answer), mine: encodeAnswer(question, answer) };
}

export type ReviewSession = ReturnType<typeof useReviewSession>;

/** Desktop speed: 1–9 picks a choice, Enter checks and then moves on. Typing in a field keeps its keys, except Enter. */
export function useReviewKeys(session: ReviewSession, enabled = true) {
  useEffect(() => {
    if (!enabled || session.done) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [role=listbox], [contenteditable=true]");
      if (e.key === "Enter") {
        // a focused option is not an action of its own: Enter there checks, like anywhere else
        if (target?.closest("button, a") && !target.closest("[role=radio], [role=checkbox]") && !typing) return;
        e.preventDefault();
        if (session.result) session.next();
        else session.submit();
        return;
      }
      if (typing || session.result) return;
      const n = Number.parseInt(e.key, 10);
      const options = session.question.options ?? [];
      if (!n || n > options.length) return;
      const id = options[n - 1].id || "";
      if (session.question.questionType === "MULTI_CHOICE") {
        const list = Array.isArray(session.answer) ? session.answer.map(String) : [];
        session.setAnswer(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
      } else if (session.question.questionType === "SINGLE_CHOICE") {
        session.setAnswer(id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session, enabled]);
}

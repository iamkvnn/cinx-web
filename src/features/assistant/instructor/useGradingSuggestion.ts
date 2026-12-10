import { useCallback, useRef, useState } from "react";
import { streamAssistantTurn } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type { GradingSuggestion } from "@/shared/types";

/**
 * "Gợi ý chấm (AI)": one turn of instructor.grading_assist that ends with a `grading_suggestion` event. Nothing is
 * saved; the grader fills its sheet with it as a draft and the instructor saves the grade themselves.
 */
export function useGradingSuggestion() {
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const suggest = useCallback(async (ask: string, context: { courseId: string; lessonId: string; submissionId: string }) => {
    if (abort.current) return null;
    const controller = new AbortController();
    abort.current = controller;
    setSuggesting(true);
    setError(null);
    const result: { suggestion: GradingSuggestion | null; failed: boolean } = { suggestion: null, failed: false };
    try {
      await streamAssistantTurn({
        message: ask,
        placement: "instructor_grading",
        context,
        idempotencyKey: newIdempotencyKey(),
        signal: controller.signal,
        onEvent: (event) => {
          if (event.event === "grading_suggestion") result.suggestion = event.data;
          else if (event.event === "error") {
            result.failed = true;
            setError(event.data.code);
          }
        },
      });
      // the turn ended without handing over a grade (the model gave up or could not read the work)
      if (!result.suggestion && !result.failed && !controller.signal.aborted) setError("NO_SUGGESTION");
    } catch (e) {
      if (!controller.signal.aborted) setError(toApiError(e)?.code ?? "AGENT_EXECUTION_FAILED");
    } finally {
      abort.current = null;
      setSuggesting(false);
    }
    return result.suggestion?.submissionId === context.submissionId ? result.suggestion : null;
  }, []);

  const stop = useCallback(() => abort.current?.abort(), []);
  return { suggest, stop, suggesting, error };
}

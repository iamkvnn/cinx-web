import { useCallback, useRef, useState } from "react";
import { streamAssistantTurn } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { newIdempotencyKey } from "@/shared/api/idempotency";

/**
 * "Nhờ trợ lý soạn": one turn of instructor.qna_assist whose final answer is the draft. Nothing is posted; the
 * caller puts the text in its own composer and the instructor sends it as usual.
 */
export function useQnaDraft() {
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // what CozX told the instructor when the course does not cover the question; it is not an answer to send
  const [note, setNote] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const draft = useCallback(async (ask: string, context: { courseId: string; lessonId?: string; questionId: string }) => {
    if (abort.current) return null;
    const controller = new AbortController();
    abort.current = controller;
    setDrafting(true);
    setError(null);
    setNote(null);
    const result: { answer: string | null; covered: boolean } = { answer: null, covered: true };
    try {
      await streamAssistantTurn({
        message: ask,
        placement: "instructor_qna",
        context,
        idempotencyKey: newIdempotencyKey(),
        signal: controller.signal,
        onEvent: (event) => {
          if (event.event === "done") result.answer = event.data.answer;
          else if (event.event === "tool_start" && event.data.name === "qna_not_covered") result.covered = false;
          else if (event.event === "error") setError(event.data.code);
        },
      });
    } catch (e) {
      if (!controller.signal.aborted) setError(toApiError(e)?.code ?? "AGENT_EXECUTION_FAILED");
    } finally {
      abort.current = null;
      setDrafting(false);
    }
    if (result.covered) return result.answer;
    setNote(result.answer);
    return null;
  }, []);

  const stop = useCallback(() => abort.current?.abort(), []);
  return { draft, stop, drafting, error, note };
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LabApi } from "@/shared/api/endpoints/lab-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import { toApiError } from "@/shared/api/errors";
import { previewProposal } from "@/shared/config/preview";
import type { CodeEditorHandle } from "@/shared/ui/CodeEditor";
import type { LabAttempt, LabRuntimeId } from "@/shared/types/lab";
import { labKeys, loadLabView } from "../../lib/lab-data";

/** Why a run or a submission was refused, as the console words it. */
export type LabProblem = "QUOTA" | "NOT_ENTITLED" | "RATE" | "IN_FLIGHT" | "USED_UP" | "FAILED" | null;

/** learning's 400 codes for a refused attempt (`LabAttemptService`, `LabRunQuota`). */
function problemOf(error: unknown): LabProblem {
  switch (toApiError(error)?.code) {
    case "QUOTA_EXCEEDED": return "QUOTA";
    case "FEATURE_NOT_ENTITLED": return "NOT_ENTITLED";
    case "LAB_RATE_LIMITED": return "RATE";
    case "LAB_ATTEMPT_IN_FLIGHT": return "IN_FLIGHT";
    case "LAB_SUBMISSIONS_USED_UP": return "USED_UP";
    default: return "FAILED";
  }
}

const SAVE_DELAY_MS = 1500;
const POLL_MS = 700;
export const settledStatus = (status: string | undefined) => status === "DONE" || status === "ERROR";

/**
 * One learner's session on a LAB lesson: the released view, the language and its code (saved 1.5 s after typing
 * stops, and at once when the learner leaves), run on the visible tests or a custom input, submit on every test
 * (one idempotency key per click), and the attempt followed until it settles (polled every 700 ms).
 */
export function useLab(lessonId: string, onPassed?: () => void) {
  const qc = useQueryClient();
  const view = useQuery({ queryKey: labKeys.view(lessonId), queryFn: () => loadLabView(lessonId), staleTime: 30_000, retry: false,
    // LabEntry already asked: refetching a 404 on mount would unmount this screen and loop
    retryOnMount: false });
  const attempts = useQuery({ queryKey: labKeys.attempts(lessonId), queryFn: async () => (await LabApi.attempts(lessonId)).data ?? [] });

  const editor = useRef<CodeEditorHandle>(null);
  const [runtimeId, setRuntimeId] = useState<LabRuntimeId | null>(null);
  const runtime = runtimeId ?? view.data?.lastRuntimeId ?? view.data?.languages[0]?.runtimeId ?? null;
  const language = useMemo(() => view.data?.languages.find((l) => l.runtimeId === runtime) ?? null, [view.data, runtime]);
  // what the editor shows per runtime: saved code first, else the starter
  const drafts = useRef<Partial<Record<LabRuntimeId, string>>>({});
  const codeFor = useCallback((id: LabRuntimeId) => drafts.current[id] ?? view.data?.workspace[id] ?? view.data?.languages.find((l) => l.runtimeId === id)?.starterCode ?? "", [view.data]);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveTimer = useRef<number | null>(null);
  const unsaved = useRef<{ runtime: LabRuntimeId; text: string } | null>(null);
  const flushSave = useCallback(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const job = unsaved.current;
    if (!job) return;
    unsaved.current = null;
    setSaveState("saving");
    LabApi.saveWorkspace(lessonId, job.runtime, job.text).then(
      () => setSaveState(unsaved.current ? "saving" : "saved"),
      () => {
        // the failed text stays queued for "Thử lại", unless a newer edit already replaced it
        if (unsaved.current) return;
        unsaved.current = job;
        setSaveState("error");
      },
    );
  }, [lessonId]);
  const onCodeChange = useCallback((text: string) => {
    if (!runtime) return;
    drafts.current[runtime] = text;
    unsaved.current = { runtime, text };
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSaveState("saving");
    saveTimer.current = window.setTimeout(flushSave, SAVE_DELAY_MS);
  }, [runtime, flushSave]);
  // leaving the lab sends what is still waiting for its timer
  useEffect(() => flushSave, [flushSave]);
  // closing the tab inside the debounce would drop the last edit
  useEffect(() => {
    window.addEventListener("pagehide", flushSave);
    return () => window.removeEventListener("pagehide", flushSave);
  }, [flushSave]);

  const switchRuntime = useCallback((id: LabRuntimeId) => {
    if (runtime) drafts.current[runtime] = editor.current?.getValue() ?? drafts.current[runtime];
    flushSave();
    setRuntimeId(id);
    editor.current?.setValue(codeFor(id));
  }, [runtime, codeFor, flushSave]);
  const resetCode = useCallback(() => {
    if (!language) return;
    editor.current?.setValue(language.starterCode);
  }, [language]);

  // a dev preview frame can open one of the fixture's ready-made attempts at once ("lab-open-failed")
  const [attemptId, setAttemptId] = useState<string | null>(() => {
    const name = import.meta.env.DEV ? ["running", "passed", "failed", "compile"].find((n) => previewProposal(`lab-open-${n}`)) : undefined;
    return name ? `pv-${name}` : null;
  });
  const [problem, setProblem] = useState<LabProblem>(null);
  const attempt = useQuery({
    queryKey: labKeys.attempt(attemptId ?? ""),
    enabled: Boolean(attemptId),
    queryFn: async () => (await LabApi.attempt(attemptId!)).data as LabAttempt,
    refetchInterval: (q) => (settledStatus(q.state.data?.status) ? false : POLL_MS),
  });
  const settled = settledStatus(attempt.data?.status);
  const busy = Boolean(attemptId) && !settled;

  const started = (a: LabAttempt) => { setProblem(null); setAttemptId(a.id); qc.setQueryData(labKeys.attempt(a.id), a); };
  const failed = (error: unknown) => setProblem(problemOf(error));
  const run = useMutation({
    mutationFn: async (customInput?: string) => (await LabApi.run(lessonId, { runtimeId: runtime!, source: editor.current?.getValue() ?? "", ...(customInput !== undefined ? { customInput } : {}) })).data as LabAttempt,
    onSuccess: started,
    onError: failed,
  });
  const submit = useMutation({
    mutationFn: async (idempotencyKey: string) => (await LabApi.submit(lessonId, { runtimeId: runtime!, source: editor.current?.getValue() ?? "" }, idempotencyKey)).data as LabAttempt,
    onSuccess: started,
    onError: failed,
  });

  // a settled attempt refreshes the runs left; a submission also the score, the history and, when it passed, the progress
  const handled = useRef<string | null>(null);
  useEffect(() => {
    const a = attempt.data;
    if (!a || !settled || handled.current === a.id) return;
    handled.current = a.id;
    void qc.invalidateQueries({ queryKey: labKeys.view(lessonId), exact: true });
    if (a.purpose === "SUBMIT") {
      void qc.invalidateQueries({ queryKey: labKeys.attempts(lessonId) });
      if (a.passed) onPassed?.();
    }
  }, [attempt.data, settled, qc, lessonId, onPassed]);

  return {
    view, attempts, attempt: attempt.data ?? null, busy, problem,
    editor, runtime, language, codeFor, onCodeChange, switchRuntime, resetCode, saveState, retrySave: flushSave,
    run: (customInput?: string) => run.mutate(customInput),
    submit: () => submit.mutate(newIdempotencyKey()),
    starting: run.isPending || submit.isPending,
  };
}

export type LabSession = ReturnType<typeof useLab>;

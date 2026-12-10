import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LabEnvironmentApi } from "@/shared/api/endpoints/lab-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import { toApiError } from "@/shared/api/errors";
import { previewProposal } from "@/shared/config/preview";
import { useMachineLink } from "@/shared/lib/use-machine-link";
import type { LabEnvironmentAttempt, LabEnvironmentView, LabSession } from "@/shared/types/lab-environment";
import { labKeys } from "../../../lib/lab-data";
import { settledStatus } from "../use-lab";
import { phaseOf, useNow, leftMs } from "./model";

const POLL_MS = 700;
const LIVE_POLL_MS = 30_000;

export type MachineProblem = null | "QUOTA" | "SESSION_GONE" | "IN_FLIGHT" | "FAILED" | "LINK_LOST";

const sessionKey = (id: string | null) => ["lab-session", id] as const;

/** The learner's submissions. */
export function useEnvironmentData(view: LabEnvironmentView) {
  const lessonId = view.lessonId;
  const attempts = useQuery({ queryKey: labKeys.attempts(lessonId), queryFn: async () => (await LabEnvironmentApi.attempts(lessonId)).data ?? [] });
  return { attempts };
}

/** The result a dev preview frame opens with, by flag; none in the app. */
function openingAttempt(): string | null {
  if (!import.meta.env.DEV || !previewProposal("lab-env")) return null;
  if (previewProposal("le-submitting")) return "pv-running";
  if (previewProposal("le-pass")) return "pv-pass";
  if (previewProposal("le-result-low")) return "pv-low";
  return previewProposal("le-result") ? "pv-result" : null;
}

function problemOf(error: unknown): MachineProblem {
  switch (toApiError(error)?.code) {
    case "QUOTA_EXCEEDED": return "QUOTA";
    case "LAB_SESSION_GONE": return "SESSION_GONE";
    case "LAB_ATTEMPT_IN_FLIGHT": return "IN_FLIGHT";
    default: return "FAILED";
  }
}

/**
 * One learner's machine on an ENVIRONMENT lab: start (or queue), the session polled every 700 ms while it is QUEUED or
 * STARTING, the socket to the machine once READY (its `session` frames end the screen's machine at once), end, and a
 * submission that grades the live machine, followed until it settles. A submission refused with LAB_SESSION_GONE
 * re-reads the session, which is then ENDED: the screen shows the ended card, not an error.
 */
export function useMachine(view: LabEnvironmentView, onPassed?: () => void) {
  const qc = useQueryClient();
  const lessonId = view.lessonId;
  const [sessionId, setSessionId] = useState<string | null>(view.session?.id ?? null);
  const [raised, setRaised] = useState<MachineProblem>(null);

  const query = useQuery({
    queryKey: sessionKey(sessionId),
    enabled: Boolean(sessionId),
    initialData: view.session && view.session.id === sessionId ? view.session : undefined,
    retry: false,
    queryFn: async () => (await LabEnvironmentApi.session(sessionId!)).data as LabSession,
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status === "QUEUED" || status === "STARTING" ? POLL_MS : status === "READY" ? LIVE_POLL_MS : false;
    },
  });
  const session = sessionId ? query.data ?? null : null;
  const phase = phaseOf(session);

  const have = (s: LabSession) => { setRaised(null); setSessionId(s.id); qc.setQueryData(sessionKey(s.id), s); };
  const start = useMutation({ mutationFn: async () => (await LabEnvironmentApi.startSession(lessonId)).data as LabSession, onSuccess: have, onError: (e) => setRaised(problemOf(e)) });
  const end = useMutation({
    mutationFn: async () => (await LabEnvironmentApi.endSession(session!.id)).data as LabSession,
    onSuccess: (s) => { qc.setQueryData(sessionKey(s.id), s); void qc.invalidateQueries({ queryKey: labKeys.view(lessonId), exact: true }); },
    onError: () => setRaised("FAILED"),
  });

  // the machine ends at its length: ask the server once what happened
  const now = useNow(phase === "READY");
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (phase !== "READY" || !session || leftMs(session, now) > 0 || asked.current === session.id) return;
    asked.current = session.id;
    void query.refetch();
  }, [phase, session, now, query]);

  const { link, state: linkState, previewUrl, previewUrls } = useMachineLink({
    sessionId: session?.id ?? null,
    enabled: phase === "READY",
    fetchTicket: async (id) => {
      const res = (await LabEnvironmentApi.ticket(id)).data;
      if (!res) throw new Error("Empty ticket response");
      return res;
    },
    onSession: (f) => {
      if (f.status !== "ENDED" || !session) return;
      qc.setQueryData<LabSession>(sessionKey(session.id), (cur) => (cur ? { ...cur, status: "ENDED", endReason: f.endReason ?? cur.endReason ?? "STOPPED", endedAt: cur.endedAt ?? new Date().toISOString() } : cur));
      void query.refetch();
    },
    preview: import.meta.env.DEV && previewProposal("lab-env") ? (events) => import("@/dev/fixtures/lab-environment-machine").then((m) => m.previewMachine(events)) : undefined,
  });
  const problem: MachineProblem = raised ?? (linkState === "lost" ? "LINK_LOST" : null);

  // ---------- submissions ----------
  const [openingId] = useState<string | null>(openingAttempt);
  const [attemptId, setAttemptId] = useState<string | null>(openingId);
  const attempt = useQuery({
    queryKey: labKeys.attempt(attemptId ?? ""),
    enabled: Boolean(attemptId),
    queryFn: async () => (await LabEnvironmentApi.attempt(attemptId!)).data as LabEnvironmentAttempt,
    refetchInterval: (q) => (settledStatus(q.state.data?.status) ? false : POLL_MS),
  });
  const settled = settledStatus(attempt.data?.status);
  const busy = Boolean(attemptId) && !settled;
  const submit = useMutation({
    mutationFn: async (key: string) => (await LabEnvironmentApi.submit(lessonId, session!.id, key)).data as LabEnvironmentAttempt,
    onSuccess: (a) => { setRaised(null); setAttemptId(a.id); qc.setQueryData(labKeys.attempt(a.id), a); },
    onError: (e) => {
      const p = problemOf(e);
      if (p !== "SESSION_GONE") { setRaised(p); return; }
      // the machine is gone: the session now says ENDED, which the screen shows as its ended card
      void query.refetch().then((r) => { if (r.data?.status === "READY") setRaised("SESSION_GONE"); });
    },
  });

  const handled = useRef<string | null>(null);
  useEffect(() => {
    const a = attempt.data;
    if (!a || !settled || handled.current === a.id) return;
    handled.current = a.id;
    if (a.outcome === "SESSION_GONE") void query.refetch();
    void qc.invalidateQueries({ queryKey: labKeys.view(lessonId), exact: true });
    void qc.invalidateQueries({ queryKey: labKeys.attempts(lessonId) });
    if (a.passed) onPassed?.();
  }, [attempt.data, settled, qc, lessonId, onPassed, query]);

  const startNow = useCallback(() => { if (!start.isPending) start.mutate(); }, [start]);
  const outOfMinutes = view.minutesLeftThisMonth === 0 || problem === "QUOTA";

  return {
    session, phase, problem, outOfMinutes, link, linkState, previewUrl, retryLink: () => link?.retry(),
    // a port's own address; a runner from before phase E hands out one address, the first port's
    previewUrlOf: (port: number | null | undefined) => (port != null && previewUrls[port]) || (Object.keys(previewUrls).length ? null : previewUrl),
    start: startNow, starting: start.isPending, end: () => end.mutate(), ending: end.isPending,
    attempt: attempt.data ?? null, openingId, busy,
    submit: () => { if (phase === "READY" && !busy && !submit.isPending) submit.mutate(newIdempotencyKey()); },
    submitting: submit.isPending,
    dismiss: () => setRaised(null),
  };
}

export type Machine = ReturnType<typeof useMachine>;

/** ⌘↵ submits from anywhere on the screen, as the other labs do. */
export function useSubmitKey(machine: Machine) {
  const { submit } = machine;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== "Enter") return;
      e.preventDefault();
      e.stopPropagation();
      submit();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [submit]);
}


import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AssistantApi, resumeAssistantTurn, streamAssistantTurn } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import { track } from "@/shared/analytics";
import type {
  AgentLink, AssistantArtifact, AssistantCardReply, AssistantCompaction, AssistantContextRef, AssistantContextUsage, AssistantDraftChange, AssistantEvent, AssistantOutline,
  AssistantTurnModel,
  AssistantPageContext, AssistantPermission, AssistantPlacement, AssistantQuestion, AssistantStyleChanged, AssistantStyleOptions, AssistantTodo, AssistantTurn,
  LessonSuggestion,
  ProposedAction, TutorMode,
} from "@/shared/types";
import type { AssistantSurface } from "@/shared/types/analytics";
import { applyAgentChanges } from "./agent/changes";
import { followTurn, unwatchTurn, watchTurn, type TurnOrigin } from "./agent/watch";
import { assistantKeys } from "./queries";

export interface TurnStep {
  callId: string;
  name: string;
  status: "run" | "done" | "error";
}

export interface TurnProblem {
  code: string;
  detail: string;
}

/** A card the turn drew besides its words, in the order it arrived (instructor CozX: questions, outline, todo, draft). */
export type TurnCard =
  | { kind: "question"; data: AssistantQuestion }
  | { kind: "outline"; data: AssistantOutline }
  | { kind: "todo"; data: AssistantTodo }
  | { kind: "artifact"; data: AssistantArtifact }
  | { kind: "draft_change"; data: AssistantDraftChange }
  | { kind: "permission"; data: AssistantPermission }
  | { kind: "style_options"; data: AssistantStyleOptions }
  | { kind: "style_changed"; data: AssistantStyleChanged };

export interface TurnView {
  key: string;
  /** The server's id of the turn, which a report of the answer refers to; set once the stream opens. */
  turnId?: string;
  message: string;
  text: string;
  plan: string[];
  steps: TurnStep[];
  actions: ProposedAction[];
  /** The coach's "open this lesson next" button; the latest suggestion of the turn wins. */
  lesson: LessonSuggestion | null;
  /** Places the agent offers to open; it never navigates by itself. */
  links: AgentLink[];
  phase: "streaming" | "done" | "stopped" | "failed";
  problem: TurnProblem | null;
  /** Question, outline, todo, artifact, change and permission cards, replayed with the turn from history. */
  cards: TurnCard[];
  /** The cards this turn's message answered, as the server recorded them: question id → option, and approved outline ids. */
  answered?: { questions: Record<string, number>; outlines: string[] };
  /** When the turn was asked (ISO); a card compares it with what happened after, such as a build started. */
  createdAt?: string;
  /** The lesson position the turn was asked at, for the done line. */
  positionMs?: number;
  /** Lab excerpts sent with the question, drawn over it. */
  excerpts?: AssistantContextRef[];
  /** The model the turn ran on, from the `session` event; `fellBack` when the picked one was gone. */
  model?: AssistantTurnModel;
  /** Whether the turn spent credits or ran on the learner's own key; set when it is done. */
  billing?: "credits" | "own_key";
}

/** Problems that stop the panel itself, not one turn: the composer goes off until they clear. */
export const BLOCKING_CODES = new Set(["QUOTA_EXCEEDED", "FEATURE_NOT_ENTITLED", "ENTITLEMENT_PROJECTION_STALE", "AI_POLICY_NOT_ACCEPTED"]);

// tools the model calls to steer itself; the learner never sees them as steps
const HIDDEN_TOOLS = new Set(["select_capability", "share_plan", "share_link"]);
// a stream that drops before its turn ends is resumed this many times, waiting 1 s, 2 s, 4 s
const RESUMES = 3;
const RESUME_DELAY_MS = 1000;
// why a stream was aborted: the learner pressed "Dừng", or the view stopped following (the turn runs on)
const STOP = "stop";
const LEAVE = "leave";

type OnEvent = (event: AssistantEvent, seq?: number) => void;

/** A card of the same id is the same card sent again: a todo with new progress, a draft with a new status. */
export function withCard(cards: TurnCard[], card: TurnCard): TurnCard[] {
  const idOf = (c: TurnCard) => (c.kind === "artifact" ? c.data.draftId : c.kind === "draft_change" ? `${c.data.draftId}:${c.data.version}` : c.kind === "permission" ? `${c.data.draftId}:${c.data.kind}` : c.kind === "style_changed" ? (c.data.kind === "lessonLayouts" ? `lessonLayouts:${c.data.draftId}` : c.data.kind === "scenePage" ? `scenePage:${c.data.draftId}:${c.data.sceneId}` : "style") : c.data.id);
  const id = idOf(card);
  const at = cards.findIndex((c) => c.kind === card.kind && idOf(c) === id);
  return at < 0 ? [...cards, card] : cards.map((c, i) => (i === at ? card : c));
}

const CARD_EVENTS = ["question", "outline", "todo", "artifact", "draft_change", "permission", "style_options", "style_changed"] as const;

interface UseAssistantTurn {
  placement: AssistantPlacement;
  /** Read when a turn is sent, so the player's position is the one the question was asked at. */
  context?: () => AssistantPageContext;
  /** A turn ended with an answer: the panel can cheer, the workspace can reload its draft. */
  onDone?: (turn: TurnView) => void;
  /** Where a learner asked, for product events; left out (instructor panels), nothing is recorded. */
  surface?: AssistantSurface;
  /** Where the conversation lives, for the toast that opens it when a turn ends unseen. */
  origin?: TurnOrigin;
  /** Whether the learner sees this conversation now; a turn that ends unseen is announced by a toast. */
  isVisible?: () => boolean;
}

/**
 * One assistant turn at a time over SSE, plus the session's earlier turns when history is opened. A turn runs on the
 * server whatever the client does: leaving only stops following it (it is then announced when it ends), "Dừng" stops it.
 */
export function useAssistantTurn({ placement, context, onDone, surface, origin = "dock", isVisible }: UseAssistantTurn) {
  const queryClient = useQueryClient();
  const [turns, setTurns] = useState<TurnView[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [blocked, setBlocked] = useState<TurnProblem | null>(null);
  // how full the model's window is, and the summary a compacted conversation keeps (shown as a divider)
  const [contextUsage, setContextUsage] = useState<AssistantContextUsage | null>(null);
  const [compaction, setCompaction] = useState<AssistantCompaction | null>(null);
  const abort = useRef<AbortController | null>(null);
  // the server's id of the turn this view follows, for "Dừng"
  const following = useRef<string | null>(null);
  const latest = useRef({ context, onDone, sessionId, surface, isVisible, turns });
  useEffect(() => {
    latest.current = { context, onDone, sessionId, surface, isVisible, turns };
  }, [context, onDone, sessionId, surface, isVisible, turns]);

  useEffect(() => () => abort.current?.abort(LEAVE), []);

  /** Follows one turn to its end: `open` starts reading it (a new turn, or a resume); a dropped stream is resumed. */
  const follow = useCallback(
    async (initial: TurnView, open: (signal: AbortSignal, onEvent: OnEvent) => Promise<void>, asked?: { mode?: TutorMode | null }): Promise<TurnView> => {
      const controller = new AbortController();
      abort.current = controller;
      const viewKey = initial.key;
      // the turn is built here and copied into state, so `finally` reads its real phase without waiting for a render
      let current = initial;
      let seq = -1;
      const patch = (fn: (turn: TurnView) => TurnView) => {
        current = fn(current);
        const snapshot = current;
        setTurns((all) => all.map((turn) => (turn.key === viewKey ? snapshot : turn)));
      };
      const failRunning = (steps: TurnStep[]) => steps.map((step): TurnStep => (step.status === "run" ? { ...step, status: "error" } : step));
      const surface = asked ? latest.current.surface : undefined;
      const startedAt = Date.now();
      let capabilityId: string | null = null;
      let failedAt: "request" | "stream" | "stopped" = "stream";
      setRunning(true);
      setBlocked(null);
      if (surface) track("ai_request_started", { surface, placement, mode: asked?.mode ?? undefined });

      const onEvent: OnEvent = (event, at) => {
        if (at !== undefined) {
          if (at <= seq) return;
          seq = at;
        }
        switch (event.event) {
          case "session":
            setSessionId(event.data.sessionId);
            patch((turn) => ({ ...turn, turnId: event.data.turnId, model: event.data.model }));
            following.current = event.data.turnId;
            followTurn(event.data.turnId, true);
            watchTurn({ turnId: event.data.turnId, sessionId: event.data.sessionId, origin });
            return;
          case "plan":
            patch((turn) => ({ ...turn, plan: event.data.steps }));
            return;
          case "tool_start":
            if (HIDDEN_TOOLS.has(event.data.name)) return;
            patch((turn) => ({ ...turn, steps: [...turn.steps, { callId: event.data.callId, name: event.data.name, status: "run" }] }));
            return;
          case "tool_result":
            patch((turn) => ({
              ...turn,
              steps: turn.steps.map((step) => (step.callId === event.data.callId ? { ...step, status: event.data.ok ? "done" : "error" } : step)),
            }));
            return;
          case "text_delta":
            patch((turn) => ({ ...turn, text: turn.text + event.data.delta }));
            return;
          case "text_reset":
            patch((turn) => ({ ...turn, text: "" }));
            return;
          case "action_required":
            patch((turn) => ({ ...turn, actions: [...turn.actions, event.data.pendingAction] }));
            return;
          case "lesson_suggestion":
            patch((turn) => ({ ...turn, lesson: event.data }));
            return;
          case "link":
            patch((turn) => ({ ...turn, links: withLink(turn.links, event.data) }));
            return;
          case "changed":
            applyAgentChanges(queryClient, event.data.changes);
            return;
          case "question_answered":
            patch((turn) => ({ ...turn, answered: { questions: { ...turn.answered?.questions, [event.data.id]: event.data.option }, outlines: turn.answered?.outlines ?? [] } }));
            return;
          case "outline_approved":
            patch((turn) => ({ ...turn, answered: { questions: turn.answered?.questions ?? {}, outlines: [...(turn.answered?.outlines ?? []), event.data.id] } }));
            return;
          case "question":
          case "outline":
          case "todo":
          case "artifact":
          case "draft_change":
          case "permission":
          case "style_options":
          case "style_changed":
            patch((turn) => ({ ...turn, cards: withCard(turn.cards, { kind: event.event, data: event.data } as TurnCard) }));
            // the draft and its builds may have moved with the card: the panel, the tree chips and the banner read them again
            void queryClient.invalidateQueries({ queryKey: ["lesson-ai"] });
            // CozX saved a new look: every preview of the draft reads the course style again
            if (event.event === "style_changed") void queryClient.invalidateQueries({ queryKey: ["lesson-style"] });
            return;
          case "compacted":
            setCompaction(event.data);
            setContextUsage({ tokens: event.data.contextTokens, limit: event.data.contextLimit });
            return;
          case "done":
            capabilityId = event.data.capabilityId;
            if (event.data.context) setContextUsage(event.data.context);
            patch((turn) => ({ ...turn, text: event.data.answer || turn.text, phase: "done", billing: event.data.billing }));
            return;
          case "error":
            if (event.data.code === "CANCELLED") {
              patch((turn) => ({ ...turn, phase: "stopped", steps: failRunning(turn.steps) }));
              return;
            }
            if (BLOCKING_CODES.has(event.data.code)) setBlocked({ code: event.data.code, detail: event.data.detail });
            patch((turn) => ({ ...turn, phase: "failed", problem: { code: event.data.code, detail: event.data.detail }, steps: failRunning(turn.steps) }));
            return;
          default:
            return;
        }
      };

      try {
        try {
          await open(controller.signal, onEvent);
        } catch (error) {
          // refused before the stream opened (policy, quota): not a turn to resume
          if (controller.signal.aborted || !current.turnId) throw error;
        }
        // the stream closed before the turn ended (network, proxy, a sleeping laptop): resume after the last seq seen
        for (let attempt = 0; current.phase === "streaming" && current.turnId && attempt < RESUMES; attempt++) {
          await delay(RESUME_DELAY_MS * 2 ** attempt, controller.signal);
          try {
            await resumeAssistantTurn({ turnId: current.turnId, after: seq, signal: controller.signal, onEvent });
          } catch (error) {
            if (controller.signal.aborted) throw error;
          }
        }
      } catch (error) {
        if (controller.signal.aborted) {
          failedAt = "stopped";
          patch((turn) => ({ ...turn, phase: "stopped", steps: failRunning(turn.steps) }));
        } else {
          failedAt = "request";
          const apiError = toApiError(error);
          const problem = { code: apiError?.code ?? "AGENT_EXECUTION_FAILED", detail: apiError?.body?.detail ?? "" };
          if (BLOCKING_CODES.has(problem.code)) setBlocked(problem);
          patch((turn) => ({ ...turn, phase: "failed", problem }));
        }
      } finally {
        if (abort.current === controller) abort.current = null;
        setRunning(false);
        // the stream can close for good without done or error: the turn is then failed, not left spinning
        if (current.phase === "streaming") patch((turn) => ({ ...turn, phase: "failed", problem: { code: "AGENT_EXECUTION_FAILED", detail: "" }, steps: failRunning(turn.steps) }));
        void queryClient.invalidateQueries({ queryKey: assistantKeys.usage });
        // the server keeps the last pick as the default, and a key the provider refused drops out of the list
        void queryClient.invalidateQueries({ queryKey: assistantKeys.models });
        const left = controller.signal.aborted && controller.signal.reason === LEAVE;
        if (current.turnId) {
          followTurn(current.turnId, false);
          if (following.current === current.turnId) following.current = null;
          // ended in view: nothing to announce; left, or ended while the dock was closed: the watcher announces it
          if (!left && (latest.current.isVisible?.() ?? true)) unwatchTurn(current.turnId);
        }
        if (surface && current.phase === "done") {
          track("ai_request_completed", { surface, turnId: current.turnId, capabilityId: capabilityId ?? undefined, durationMs: Date.now() - startedAt });
        } else if (surface && !left) {
          track("ai_request_failed", { surface, stage: failedAt, code: current.problem?.code });
        }
        if (current.phase === "done") latest.current.onDone?.(current);
      }
      return current;
    },
    [placement, queryClient, origin],
  );

  const send = useCallback(
    (message: string, mode?: TutorMode | null, attachments?: AssistantContextRef[], withPage = true, card?: AssistantCardReply, model?: string, effort?: string) => {
      const text = message.trim();
      if (!text || abort.current) return Promise.resolve<TurnView | undefined>(undefined);
      // retrying a failed question reuses its key: a turn the server already finished replays, one still running answers busy
      const failedBefore = latest.current.turns.find((turn) => turn.phase === "failed" && turn.message === text);
      const idempotencyKey = failedBefore ? failedBefore.key : newIdempotencyKey();
      // the learner can drop the page's context for one question (the ✕ on its chip)
      const pageContext = withPage ? latest.current.context?.() : undefined;
      const initial: TurnView = { key: idempotencyKey, message: text, text: "", plan: [], steps: [], actions: [], cards: [], createdAt: new Date().toISOString(), lesson: null, links: [], phase: "streaming", problem: null, positionMs: pageContext?.positionMs, excerpts: attachments?.filter((a) => a.kind === "lab_excerpt") };
      // a failed turn is replaced by its retry, so the thread never shows the same question twice
      setTurns((all) => [...all.filter((turn) => !(turn.phase === "failed" && turn.message === text)), initial]);
      // the turn as it ended; without a turnId it was refused before it started (policy, quota)
      return follow(
        initial,
        (signal, onEvent) => streamAssistantTurn({
          message: text,
          placement,
          sessionId: latest.current.sessionId,
          context: pageContext,
          mode: mode ?? undefined,
          attachments,
          card,
          model,
          effort,
          idempotencyKey,
          signal,
          onEvent,
        }),
        { mode },
      );
    },
    [follow, placement],
  );

  /** Stop the turn on the server, not only here: leaving the page no longer stops it. */
  const stop = useCallback(() => {
    if (following.current) void AssistantApi.cancelTurn(following.current).catch(() => undefined);
    abort.current?.abort(STOP);
  }, []);

  /** Open an earlier conversation; new turns continue it, and a turn still running there is followed again. */
  const openSession = useCallback(async (id: string, persona?: string) => {
    abort.current?.abort(LEAVE);
    const { session, turns: past } = await AssistantApi.sessionTurns(id);
    // a reload on the other side of the app must not show the other assistant's conversation
    if (persona && session.persona !== persona) throw new Error("session of another persona");
    const last = past.at(-1);
    const runningTurn = last?.status === "RUNNING" ? last : null;
    setSessionId(id);
    setBlocked(null);
    // as in the thread, a failed turn retried with the same question is replaced by its retry
    const shown = past.filter((turn, i) => turn !== runningTurn && !(turn.status === "FAILED" && past.slice(i + 1).some((later) => later.message === turn.message)));
    setTurns(shown.map(fromHistory));
    setContextUsage(session.contextTokens !== null && session.contextLimit !== null ? { tokens: session.contextTokens, limit: session.contextLimit } : null);
    setCompaction(session.summary && session.summaryTurnId
      ? { summary: session.summary, compactedMessages: session.compactedMessages, summaryTurnId: session.summaryTurnId, contextTokens: session.contextTokens ?? 0, contextLimit: session.contextLimit ?? 0 }
      : null);
    if (runningTurn) {
      const view: TurnView = { key: runningTurn.id, turnId: runningTurn.id, message: runningTurn.message, text: "", plan: [], steps: [], actions: [], cards: [], createdAt: runningTurn.createdAt, lesson: null, links: [], phase: "streaming", problem: null };
      setTurns((all) => [...all, view]);
      // from the start of its log: the steps, text and cards so far are replayed, then it streams live
      void follow(view, (signal, onEvent) => resumeAssistantTurn({ turnId: runningTurn.id, after: -1, signal, onEvent }));
    }
  }, [follow]);

  const newSession = useCallback(() => {
    abort.current?.abort(LEAVE);
    setSessionId(null);
    setTurns([]);
    setContextUsage(null);
    setCompaction(null);
  }, []);

  /** Fold the earlier turns into a summary now; throws the API error (NOTHING_TO_COMPACT, quota) for the caller. */
  const compact = useCallback(async () => {
    const id = latest.current.sessionId;
    if (!id || abort.current) return;
    const result = await AssistantApi.compact(id);
    setCompaction(result);
    setContextUsage({ tokens: result.contextTokens, limit: result.contextLimit });
    void queryClient.invalidateQueries({ queryKey: assistantKeys.usage });
  }, [queryClient]);

  /** The blocking problem was cleared (policy accepted, plan refreshed): the composer comes back. */
  const clearBlocked = useCallback(() => setBlocked(null), []);

  return { turns, sessionId, running, blocked, contextUsage, compaction, send, stop, openSession, newSession, compact, clearBlocked };
}

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      window.clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

function fromHistory(turn: AssistantTurn): TurnView {
  const plan = turn.events.find((event) => event.event === "plan");
  const actions = turn.events.flatMap((event) => (event.event === "action_required" ? [event.data.pendingAction] : []));
  const lessons = turn.events.flatMap((event) => (event.event === "lesson_suggestion" ? [event.data] : []));
  return {
    key: turn.id,
    turnId: turn.id,
    message: turn.message,
    text: turn.answer ?? "",
    plan: plan?.event === "plan" ? plan.data.steps : [],
    steps: [],
    actions,
    cards: turn.events.reduce<TurnCard[]>((all, event) => ((CARD_EVENTS as readonly string[]).includes(event.event) ? withCard(all, { kind: event.event, data: event.data } as TurnCard) : all), []),
    answered: {
      questions: Object.fromEntries(turn.events.flatMap((event) => (event.event === "question_answered" ? [[event.data.id, event.data.option] as const] : []))),
      outlines: turn.events.flatMap((event) => (event.event === "outline_approved" ? [event.data.id] : [])),
    },
    createdAt: turn.createdAt,
    lesson: lessons.at(-1) ?? null,
    links: turn.events.reduce<AgentLink[]>((all, event) => (event.event === "link" ? withLink(all, event.data) : all), []),
    phase: turn.status === "COMPLETED" ? "done" : "failed",
    problem: turn.status === "COMPLETED" ? null : { code: "AGENT_EXECUTION_FAILED", detail: "" },
    excerpts: turn.attachments?.filter((a) => a.kind === "lab_excerpt"),
  };
}

/** The same place offered twice in one answer is one card. */
function withLink(links: AgentLink[], link: AgentLink): AgentLink[] {
  const same = (a: AgentLink) => a.kind === link.kind && a.pathId === link.pathId && a.sessionId === link.sessionId
    && a.courseId === link.courseId && a.lessonId === link.lessonId && a.seconds === link.seconds;
  return links.some(same) ? links : [...links, link];
}

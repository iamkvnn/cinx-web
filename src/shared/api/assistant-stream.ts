import type { AgentLink, AssistantEvent, AssistantTurn } from "../types/assistant";
import { toApiError } from "./errors";
import type { AssistantApi } from "./endpoints/assistant-api";

type OnEvent = (event: AssistantEvent, seq?: number) => void;
type Snapshot = Awaited<ReturnType<typeof AssistantApi.snapshot>>;

interface FollowOptions {
  signal: AbortSignal;
  open: (signal: AbortSignal, emit: OnEvent) => Promise<void>;
  resume: (options: { turnId: string; after: number; signal: AbortSignal; onEvent: OnEvent }) => Promise<void>;
  snapshot: typeof AssistantApi.snapshot;
  current: () => { turnId?: string; phase: string };
  reset: (snapshot: Snapshot) => void;
  onEvent: OnEvent;
  reconnecting: (active: boolean) => void;
}

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
  });
}

/** Replay the same request until the server identifies the turn, then only read its log. */
export async function followStream(options: FollowOptions) {
  const { signal, current, open, resume, onEvent, reconnecting } = options;
  let seq = -1;
  const receive: OnEvent = (event, at) => {
    if (signal.aborted || current().phase !== "streaming") return;
    if (at === undefined) throw new Error("Missing event sequence");
    if (at <= seq) return;
    if (at !== seq + 1) throw new Error("Missing assistant event");
    reconnecting(false);
    onEvent(event);
    seq = at;
  };

  for (const wait of [0, 1000, 2000, 4000]) {
    if (signal.aborted || current().phase !== "streaming") return;
    if (wait) {
      reconnecting(true);
      await delay(wait, signal);
    }
    const { turnId } = current();
    try {
      if (turnId) await resume({ turnId, after: seq, signal, onEvent: receive });
      else await open(signal, receive);
    } catch (error) {
      if (signal.aborted || refused(error)) throw error;
    }
  }

  await pollSnapshot(options, seq);
}

/** An answer the server will give again: retrying cannot help. */
function refused(error: unknown) {
  const status = toApiError(error)?.status;
  return Boolean(status && status < 500 && status !== 408);
}

/** Redraws the turn from a newer snapshot; returns the last frame now shown. */
function applySnapshot(options: FollowOptions, snapshot: Awaited<ReturnType<FollowOptions["snapshot"]>>, turnId: string, seq: number) {
  if (snapshot.turnId !== turnId || snapshot.lastSeq < seq) throw new Error("Stale snapshot");
  if (snapshot.lastSeq === seq && snapshot.status === "RUNNING") return seq;
  options.reset(snapshot);
  for (const event of snapshot.events) options.onEvent(event);
  return snapshot.lastSeq;
}

/** Once the log cannot be read, polls the turn's snapshot until it stops running. */
async function pollSnapshot(options: FollowOptions, seen: number) {
  const { signal, current, reconnecting } = options;
  const { turnId, phase } = current();
  if (signal.aborted || phase !== "streaming" || !turnId) return;
  let seq = seen;
  let failures = 0;
  let wait = 1000;
  while (!signal.aborted && current().phase === "streaming") {
    reconnecting(true);
    try {
      const snapshot = await options.snapshot(turnId, signal);
      if (signal.aborted) return;
      seq = applySnapshot(options, snapshot, turnId, seq);
      if (snapshot.status !== "RUNNING") return;
      failures = 0;
    } catch (error) {
      if (signal.aborted || refused(error) || ++failures >= 4) throw error;
    }
    await delay(wait, signal);
    wait = Math.min(wait * 2, 8000);
  }
}

/** Remove duplicate course URLs only where the verified card already supplies navigation. */
export function withoutCardUrls(text: string, links: AgentLink[]) {
  const ids = new Set(links.filter((link) => link.kind === "course").map((link) => link.courseId));
  if (!ids.size) return text;
  return text.replace(/(^|\s)(?:\[([^\]\n]+)\]\()?(?:https?:\/\/[^\s/]+)?\/courses\/([a-zA-Z0-9_-]+)\/?\)?(?=[\s.,;:!?]|$)/g,
    (original, space, label, id) => ids.has(id) ? space + (label ?? "") : original).replace(/\n{3,}/g, "\n\n").trim();
}

export function withLink(links: AgentLink[], link: AgentLink): AgentLink[] {
  const same = (a: AgentLink) => a.kind === link.kind && a.pathId === link.pathId && a.sessionId === link.sessionId
    && a.courseId === link.courseId && a.lessonId === link.lessonId && a.seconds === link.seconds;
  return links.some(same) ? links : [...links, link];
}

/** Only a linked retry replaces the failed prompt. Equal text can have different sources. */
export function visibleTurns<T extends {
  turnId?: string; retryOfTurnId?: string | null; phase: string; actions: unknown[]; cards?: unknown[];
}>(turns: T[]): T[] {
  const retried = new Set(turns.map((t) => t.retryOfTurnId).filter(Boolean));
  return turns.filter((t) => t.phase !== "failed" || !t.turnId || !retried.has(t.turnId)
    || t.actions.length > 0 || Boolean(t.cards?.length));
}

export function historyView(turn: AssistantTurn) {
  const { events, status, errorCode } = turn;
  const steps = events.reduce<TurnStep[]>((steps, event) => applyStep(steps, event), []);
  const phase = status === "COMPLETED" ? "done" : errorCode === "CANCELLED" ? "stopped" : "failed";
  return {
    key: turn.id, turnId: turn.id, retryOfTurnId: turn.retryOfTurnId, message: turn.message, text: turn.answer ?? "",
    plan: events.find((event) => event.event === "plan")?.data.steps ?? [],
    steps: steps.map((step): TurnStep => step.status === "run" ? { ...step, status: "error" } : step),
    sourceWindow: events.flatMap((event) => event.event === "source_window" ? [event.data] : []).at(-1),
    actions: events.flatMap((event) => event.event === "action_required" ? [event.data.pendingAction] : []),
    lesson: events.flatMap((event) => event.event === "lesson_suggestion" ? [event.data] : []).at(-1) ?? null,
    links: events.reduce<AgentLink[]>((all, event) => event.event === "link" ? withLink(all, event.data) : all, []),
    phase, problem: phase === "done" ? null : events.find((e) => e.event === "error")?.data
      ?? { code: errorCode ?? "AGENT_EXECUTION_FAILED", detail: "" },
  } as const;
}

export interface TurnStep {
  callId: string;
  name: string;
  status: "run" | "done" | "error";
}

const hidden = new Set(["select_capability", "share_plan", "share_link"]);

export function applyStep(steps: TurnStep[], event: AssistantEvent): TurnStep[] {
  if (event.event === "tool_start") {
    const { callId, name } = event.data;
    if (hidden.has(name) || steps.some((s) => s.callId === callId)) return steps;
    return [...steps, { callId, name, status: "run" }];
  }
  if (event.event !== "tool_result") return steps;
  const { callId, ok } = event.data;
  return steps.map((s) => s.callId === callId ? { ...s, status: ok ? "done" : "error" } : s);
}

export function readFrame(event: string, data: unknown, id?: string): { event: AssistantEvent; seq: number; turnId: string } {
  const seq = Number(id);
  if (!id || !Number.isSafeInteger(seq) || seq < 0 || !data || typeof data !== "object" ||
      !("v" in data) || data.v !== 2 || !("turnId" in data) || typeof data.turnId !== "string" ||
      !("seq" in data) || data.seq !== seq || !("data" in data)) throw new Error("Invalid assistant event");
  return { event: { event, data: data.data } as AssistantEvent, seq, turnId: data.turnId };
}

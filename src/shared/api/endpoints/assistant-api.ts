import i18n from "i18next";
import { readFrame } from "@/shared/api/assistant-stream";
import { apiClient } from "@/shared/api/client";
import { ApiError, type ProblemDetail } from "@/shared/api/errors";
import { getAccessToken, renewAfterUnauthorized } from "@/shared/api/http";
import { readEventStream } from "@/shared/api/sse";
import { env } from "@/shared/config/env";
import type { MaterialPassage,
  ActionRevision,
  AnswerReport,
  AnswerReportReason,
  AssistantCapabilities,
  AssistantCardReply,
  AssistantCompaction,
  AssistantContextRef,
  AssistantEvent,
  AssistantModels,
  AssistantPageContext,
  AssistantPlacement,
  AssistantPolicy,
  AssistantSessionDetail,
  AssistantSessionSummary,
  AssistantTurn,
  AssistantTurnStatus,
  AssistantUsage,
  AutomationSetting,
  CourseMaterial,
  LearnerMemory,
  PracticeJob,
  MemoryKind,
  PendingAction,
  PendingActionStatus,
  Suggestion,
  SuggestionKind,
  SuggestionOutcome,
  TutorMode,
} from "@/shared/types";

const BASE = "/api/v1/assistant";

/** A streamed fetch with the bearer token; a 401 renews the session and retries once, as the axios client does. */
async function fetchAuthorized(url: string, init: RequestInit & { headers: Record<string, string> }) {
  const send = (token?: string) => fetch(url, { ...init, headers: { ...init.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  const res = await send(getAccessToken());
  if (res.status !== 401) return res;
  const renewed = await renewAfterUnauthorized();
  return renewed ? send(renewed) : res;
}

/**
 * POST /api/v1/assistant/chat as a server-sent event stream. A refusal before the stream opens
 * (AI_POLICY_NOT_ACCEPTED, QUOTA_EXCEEDED, …) is an ApiError; a failure after it is an `error` event.
 * Reuse the same idempotencyKey to retry the same turn: a finished turn replays instead of running again.
 */
export async function streamAssistantTurn(params: {
  message: string;
  placement: AssistantPlacement;
  sessionId?: string | null;
  context?: AssistantPageContext;
  /** The tutor mode the learner picked; only the lesson player sends one. */
  mode?: TutorMode;
  /** What the learner attached with "@"; the server takes at most two. */
  attachments?: AssistantContextRef[];
  /** The card this message answers (assistant `ChatRequest.answer` / `approve`): the option of a question, or an outline approved. */
  card?: AssistantCardReply;
  /** The model ref the learner picked; sent only when it changed since the last turn, so the server keeps its own default otherwise. */
  model?: string;
  /** How much a reasoning model thinks for this message (assistant `ChatRequest.effort`); omitted runs it at its own level. */
  effort?: string;
  idempotencyKey: string;
  retryOfTurnId?: string;
  scopeObjectId?: string;
  scopeCourseId?: string;
  signal?: AbortSignal;
  /** `seq` is the event's place in the turn's log, to resume after. */
  onEvent: (event: AssistantEvent, seq?: number) => void;
}) {
  const res = await fetchAuthorized(`${env.apiUrl}${BASE}/chat`, {
    method: "POST",
    signal: params.signal,
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      "Idempotency-Key": params.idempotencyKey,
    },
    body: JSON.stringify({
      message: params.message,
      clientRequestId: params.idempotencyKey,
      retryOfTurnId: params.retryOfTurnId,
      scopeObjectId: params.scopeObjectId,
      scopeCourseId: params.scopeCourseId,
      placement: params.placement,
      sessionId: params.sessionId ?? null,
      context: { ...params.context, uiLanguage: i18n.language?.startsWith("en") ? "en" : "vi", platform: typeof document === "undefined" ? "mobile" : "web" },
      ...(params.mode ? { mode: params.mode } : {}),
      ...(params.attachments?.length ? { attachments: params.attachments } : {}),
      ...(params.card?.answer ? { answer: params.card.answer } : {}),
      ...(params.card?.approve ? { approve: params.card.approve } : {}),
      ...(params.model ? { model: params.model } : {}),
      ...(params.effort ? { effort: params.effort } : {}),
    }),
  });
  await readTurn(res, params.onEvent);
}

/**
 * GET /api/v1/assistant/turns/{turnId}/events: the turn's events after `after` (the last seq seen), then live ones until
 * it ends. A turn runs on when its client leaves, so this is how a dropped or reopened conversation catches up.
 */
export async function resumeAssistantTurn(params: {
  turnId: string;
  after: number;
  signal?: AbortSignal;
  onEvent: (event: AssistantEvent, seq?: number) => void;
}) {
  const res = await fetchAuthorized(`${env.apiUrl}${BASE}/turns/${encodeURIComponent(params.turnId)}/events?after=${params.after}`, {
    signal: params.signal,
    headers: { Accept: "text/event-stream" },
  });
  await readTurn(res, params.onEvent, params.turnId);
}

async function readTurn(res: Response, onEvent: (event: AssistantEvent, seq?: number) => void, expected?: string) {
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as ProblemDetail;
    throw new ApiError(res.status, body);
  }
  await readEventStream(res.body, (event, data, id) => {
    const frame = readFrame(event, data, id);
    expected ??= frame.turnId;
    if (frame.turnId !== expected) throw new Error("Unexpected assistant turn");
    onEvent(frame.event, frame.seq);
  });
}

export const AssistantApi = {
  snapshot(turnId: string, signal: AbortSignal): Promise<{
    turnId: string; sessionId: string; status: string; lastSeq: number; answer: string;
    events: AssistantEvent[]; errorCode?: string | null;
    jobs: { kind: "action" | "lesson_draft"; id: string; version: number; status: string;
      errorCode?: string | null; progress?: { done: number; total: number } | null }[];
  }> {
    return apiClient.get(`${BASE}/turns/${encodeURIComponent(turnId)}/snapshot`, { signal });
  },
  deleteSession(sessionId: string): Promise<void> {
    return apiClient.delete(`${BASE}/sessions/${encodeURIComponent(sessionId)}`);
  },
  capabilities(placement: AssistantPlacement, options?: { signal?: AbortSignal }): Promise<AssistantCapabilities> {
    return apiClient.get(`${BASE}/capabilities`, { params: { placement }, signal: options?.signal });
  },
  /** The models the picker offers this user, and the one they last picked. */
  models(options?: { signal?: AbortSignal }): Promise<AssistantModels> {
    return apiClient.get(`${BASE}/models`, { signal: options?.signal });
  },
  policy(options?: { signal?: AbortSignal }): Promise<AssistantPolicy> {
    return apiClient.get(`${BASE}/ai-policy`, { signal: options?.signal });
  },
  acceptPolicy(version: number): Promise<{ version: number; acceptedAt: string }> {
    return apiClient.post(`${BASE}/ai-policy/acceptance`, { version });
  },
  /** Report an answer as wrong; reporting the same answer again replaces the reason and note. */
  reportTurn(turnId: string, body: { reason: AnswerReportReason; note?: string }): Promise<AnswerReport> {
    return apiClient.post(`${BASE}/turns/${turnId}/report`, body);
  },
  /** The account's one CozX credit pool; the placement only says which panel asks. */
  usage(options?: { signal?: AbortSignal; placement?: AssistantPlacement }): Promise<AssistantUsage> {
    return apiClient.get(`${BASE}/usage`, { params: options?.placement ? { placement: options.placement } : undefined, signal: options?.signal });
  },
  materials(courseId: string, options?: { signal?: AbortSignal }): Promise<{ items: CourseMaterial[] }> {
    return apiClient.get(`${BASE}/instructor/courses/${courseId}/materials`, { signal: options?.signal });
  },
  /** Register a file already PUT to learning's course presigned URL. */
  registerMaterial(courseId: string, body: { fileKey: string; fileName: string; contentType: string }): Promise<CourseMaterial> {
    return apiClient.post(`${BASE}/instructor/courses/${courseId}/materials`, body);
  },
  deleteMaterial(courseId: string, materialId: string): Promise<void> {
    return apiClient.delete(`${BASE}/instructor/courses/${courseId}/materials/${materialId}`);
  },
  /** The newest background suggestion for one subject (a question, a submission), or null. */
  async suggestion<P>(kind: SuggestionKind, subjectId: string, options?: { signal?: AbortSignal }): Promise<Suggestion<P> | null> {
    const body = await apiClient.get<{ suggestion: Suggestion<P> | null }>(`${BASE}/suggestions`, { params: { kind, subjectId }, signal: options?.signal });
    return body.suggestion;
  },
  suggestionOutcome(id: string, outcome: SuggestionOutcome): Promise<{ suggestion: Suggestion }> {
    return apiClient.post(`${BASE}/suggestions/${id}/outcome`, { outcome });
  },
  automationSettings(scope: "COURSE" | "ASSIGNMENT", scopeId: string, courseId: string, options?: { signal?: AbortSignal }): Promise<{ items: AutomationSetting[] }> {
    return apiClient.get(`${BASE}/automation-settings`, { params: { scope, scopeId, courseId }, signal: options?.signal });
  },
  setAutomation(body: { scope: "COURSE" | "ASSIGNMENT"; scopeId: string; courseId: string; kind: SuggestionKind; enabled: boolean }): Promise<AutomationSetting> {
    return apiClient.put(`${BASE}/automation-settings`, body);
  },
  practiceJobs(courseId: string, options?: { signal?: AbortSignal }): Promise<{ items: PracticeJob[] }> {
    return apiClient.get(`${BASE}/instructor/courses/${courseId}/practice-jobs`, { signal: options?.signal });
  },
  startPracticeJob(courseId: string, body: { quizLessonId: string; count: number; topic?: string | null }): Promise<PracticeJob> {
    return apiClient.post(`${BASE}/instructor/courses/${courseId}/practice-jobs`, body);
  },
  /** With a placement, only the conversations that panel can continue (its persona; the learner's tutor or drawer). */
  sessions(options?: { signal?: AbortSignal; placement?: AssistantPlacement; courseId?: string; scopeId?: string; limit?: number }): Promise<{ items: AssistantSessionSummary[] }> {
    return apiClient.get(`${BASE}/sessions`, { params: { ...(options?.placement ? { placement: options.placement } : {}), ...(options?.scopeId ? { scopeId: options.scopeId } : {}), ...(options?.courseId ? { courseId: options.courseId } : {}), ...(options?.limit ? { limit: options.limit } : {}) }, signal: options?.signal });
  },
  sessionTurns(sessionId: string, options?: { signal?: AbortSignal }): Promise<{ session: AssistantSessionDetail; turns: AssistantTurn[] }> {
    return apiClient.get(`${BASE}/sessions/${sessionId}/messages`, { signal: options?.signal });
  },
  /** Fold the conversation's earlier turns into a summary now; 409 NOTHING_TO_COMPACT while it is still short. */
  compact(sessionId: string): Promise<AssistantCompaction> {
    // the summariser runs one model call, bounded at 60 s on the server (LLM_TIMEOUT_SECONDS)
    return apiClient.post(`${BASE}/sessions/${sessionId}/compact`, undefined, { timeout: 90_000 });
  },
  pendingActions<P>(params: { status?: PendingActionStatus; sessionId?: string } = {}, options?: { signal?: AbortSignal }): Promise<{ items: PendingAction<P>[] }> {
    return apiClient.get(`${BASE}/pending-actions`, { params, signal: options?.signal });
  },
  pendingAction<P>(actionId: string, options?: { signal?: AbortSignal }): Promise<PendingAction<P>> {
    return apiClient.get(`${BASE}/pending-actions/${actionId}`, { signal: options?.signal });
  },
  /** Start a draft by hand (no model runs); without sessionId the server opens a session for it. */
  createDraft<P>(body: { type: string; payload: P; sessionId?: string | null }): Promise<PendingAction<P>> {
    return apiClient.post(`${BASE}/pending-actions`, { ...body, sessionId: body.sessionId ?? null });
  },
  revisions<P>(actionId: string, options?: { signal?: AbortSignal }): Promise<{ items: ActionRevision<P>[] }> {
    return apiClient.get(`${BASE}/pending-actions/${actionId}/revisions`, { signal: options?.signal });
  },
  /** Edit a pending draft by hand; the server returns it at its next version. */
  revise<P>(actionId: string, body: { version: number; payload: P }): Promise<PendingAction<P>> {
    return apiClient.patch(`${BASE}/pending-actions/${actionId}`, body);
  },
  memoryConsent(options?: { signal?: AbortSignal }): Promise<{ granted: boolean }> {
    return apiClient.get(`${BASE}/memory-consent`, { signal: options?.signal });
  },
  grantMemoryConsent(): Promise<{ granted: true; grantedAt: string }> {
    return apiClient.put(`${BASE}/memory-consent`);
  },
  /** Withdrawing consent deletes every memory on the server. */
  revokeMemoryConsent(): Promise<{ granted: false; deleted: number }> {
    return apiClient.delete(`${BASE}/memory-consent`);
  },
  memories(options?: { signal?: AbortSignal }): Promise<{ items: LearnerMemory[] }> {
    return apiClient.get(`${BASE}/memories`, { signal: options?.signal });
  },
  editMemory(memoryId: string, body: { text?: string; kind?: MemoryKind }): Promise<LearnerMemory> {
    return apiClient.patch(`${BASE}/memories/${memoryId}`, body);
  },
  deleteMemory(memoryId: string): Promise<void> {
    return apiClient.delete(`${BASE}/memories/${memoryId}`);
  },
  deleteAllMemories(): Promise<{ deleted: number }> {
    return apiClient.delete(`${BASE}/memories`);
  },
  turn(turnId: string, options?: { signal?: AbortSignal }): Promise<AssistantTurnStatus> {
    return apiClient.get(`${BASE}/turns/${turnId}`, { signal: options?.signal });
  },
  /** The text of the material excerpts a turn read; the stream carries only where they are from. */
  getTurnMaterials(turnId: string, options?: { signal?: AbortSignal }): Promise<{ passages: MaterialPassage[] }> {
    return apiClient.get(`${BASE}/turns/${encodeURIComponent(turnId)}/materials`, { signal: options?.signal });
  },
  /** Stop a running turn on the server; leaving the page no longer does. 409 TURN_FINISHED once it ended. */
  cancelTurn(turnId: string): Promise<void> {
    return apiClient.post(`${BASE}/turns/${turnId}/cancel`);
  },
  approve<P>(actionId: string, version: number): Promise<PendingAction<P>> {
    return apiClient.post(`${BASE}/pending-actions/${actionId}/approve`, { version });
  },
  reject<P>(actionId: string, version: number, reason?: string): Promise<PendingAction<P>> {
    return apiClient.post(`${BASE}/pending-actions/${actionId}/reject`, { version, reason: reason ?? null });
  },
};

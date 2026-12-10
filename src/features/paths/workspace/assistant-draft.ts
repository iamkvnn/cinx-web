import { useQuery } from "@tanstack/react-query";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import type {
  AgentSessionSummary,
  LearningPathDraftPayload,
  LearningPathDraftType,
  LearningPathProposalResponse,
  PendingAction,
  ProposalItem,
  ProposalOperation,
} from "@/shared/types";
import type { CurriculumLesson } from "./workspace-data";

/**
 * The path workspace on the assistant (ui-spec WE, decision 13): the draft is a pending action, a manual edit is
 * a PATCH of its whole payload, and the commit bar approves it.
 */
export type DraftAction = PendingAction<LearningPathDraftPayload>;

export const draftKeys = {
  all: ["assistant", "path-drafts"] as const,
  session: (sessionId: string) => ["assistant", "path-drafts", "session", sessionId] as const,
  list: ["assistant", "path-drafts", "list"] as const,
};

const PATH_TYPES = new Set<string>(["learning_path.create", "learning_path.replace_items"]);

/** The session's newest path draft, whatever its state (PENDING to edit, EXPIRED to refresh, EXECUTED done). */
export function useSessionDraft(sessionId: string | null) {
  return useQuery({
    queryKey: draftKeys.session(sessionId ?? ""),
    queryFn: async ({ signal }) => {
      const { items } = await AssistantApi.pendingActions<LearningPathDraftPayload>({ sessionId: sessionId! }, { signal });
      return items.find((action) => PATH_TYPES.has(action.type)) ?? null;
    },
    enabled: Boolean(sessionId),
    retry: false,
  });
}

/** Pending path drafts in the shape the /learning-paths panel lists (it predates the assistant). */
export function usePathDrafts() {
  return useQuery({
    queryKey: draftKeys.list,
    queryFn: async ({ signal }): Promise<AgentSessionSummary[]> => {
      const { items } = await AssistantApi.pendingActions<LearningPathDraftPayload>({ status: "PENDING" }, { signal });
      return items.filter((a) => PATH_TYPES.has(a.type) && a.sessionId).map(toSummary);
    },
    staleTime: 15_000,
  });
}

function toSummary(action: DraftAction): AgentSessionSummary {
  const courseIds = [...new Set(action.payload.items.map((i) => i.courseId))];
  return {
    id: action.sessionId!,
    title: action.payload.title || null,
    source: action.origin === "ASSISTANT" ? "AI" : "MANUAL",
    mode: action.type === "learning_path.replace_items" ? "EDIT" : "CREATE",
    learningPathId: action.payload.pathId ?? null,
    turns: 0,
    proposal: { status: "PROPOSED", items: action.payload.items.length, courses: courseIds.length, courseIds },
    updatedAt: action.createdAt,
  };
}

/** The pending action as the proposal the canvas, the stages and the library were built on. */
export function toProposal(action: DraftAction, curricula: Map<string, CurriculumLesson[]>, courseTitles: Map<string, string>): LearningPathProposalResponse {
  const items: (ProposalItem & { phase?: string | null })[] = action.payload.items.map((item, index) => ({
    courseId: item.courseId,
    courseTitle: courseTitles.get(item.courseId) ?? "",
    lessonId: item.lessonId,
    lessonTitle: curricula.get(item.courseId)?.find((l) => l.lessonId === item.lessonId)?.title ?? "",
    orderIndex: index,
    isSuggested: false,
    phase: item.phase ?? null,
  }));
  return {
    proposalId: action.id,
    sessionId: action.sessionId ?? "",
    version: action.version,
    title: action.payload.title,
    description: action.payload.description ?? "",
    courseIds: [...new Set(items.map((i) => i.courseId))],
    candidateCourseIds: [],
    status: "PROPOSED",
    items,
  };
}

/** Course ids an operation needs the lessons of (adding a whole course). */
export function coursesNeeded(op: ProposalOperation): string[] {
  return op.operation === "ADD_COURSE" && "courseId" in op ? [op.courseId] : [];
}

/**
 * The workspace's edits, applied to the payload here instead of on the server: the result is PATCHed whole.
 * Lessons already in the draft are never added twice.
 */
export function applyOperation(payload: LearningPathDraftPayload, op: ProposalOperation, lessonsOf: (courseId: string) => CurriculumLesson[] | undefined): LearningPathDraftPayload {
  const items = [...payload.items];
  const has = new Set(items.map((i) => i.lessonId));
  const add = (courseId: string, lessonIds: string[]) => lessonIds.filter((id) => !has.has(id)).map((lessonId) => ({ courseId, lessonId }));
  switch (op.operation) {
    case "UPDATE_METADATA":
      return { ...payload, title: op.title, description: op.description || null };
    case "ADD_COURSE":
      if (!("courseId" in op)) return payload;
      return { ...payload, items: [...items, ...add(op.courseId, op.lessonIds ?? (lessonsOf(op.courseId) ?? []).map((l) => l.lessonId))] };
    case "ADD_LESSON":
      return { ...payload, items: [...items, ...add(op.courseId, "lessonIds" in op ? op.lessonIds : [op.lessonId])] };
    case "REMOVE_LESSON": {
      const gone = new Set("lessonIds" in op ? op.lessonIds : [op.lessonId]);
      return { ...payload, items: items.filter((i) => !gone.has(i.lessonId)) };
    }
    case "REMOVE_COURSE":
      return { ...payload, items: items.filter((i) => i.courseId !== op.courseId) };
    case "MOVE_LESSON": {
      const from = items.findIndex((i) => i.lessonId === op.lessonId);
      if (from < 0) return payload;
      const [moved] = items.splice(from, 1);
      items.splice(Math.max(0, Math.min(op.orderIndex, items.length)), 0, moved);
      return { ...payload, items };
    }
    default:
      return payload;
  }
}

/** Edits of the named phases. A phase is the run of consecutive lessons with the same name. */
export type PhaseOperation =
  | { operation: "RENAME_PHASE"; start: number; name: string }
  | { operation: "SPLIT_PHASE"; at: number; name: string }
  | { operation: "MERGE_PHASE_UP"; start: number };

/** The run of items from `start` that share its phase. */
function runOf(items: LearningPathDraftPayload["items"], start: number) {
  let end = start;
  while (end + 1 < items.length && items[end + 1].phase === items[start].phase) end++;
  return end;
}

export function applyPhaseOperation(payload: LearningPathDraftPayload, op: PhaseOperation): LearningPathDraftPayload {
  const items = payload.items.map((i) => ({ ...i }));
  const name = (raw: string) => raw.trim().slice(0, 60);
  switch (op.operation) {
    case "RENAME_PHASE": {
      if (!name(op.name)) return payload;
      for (let i = op.start, end = runOf(payload.items, op.start); i <= end; i++) items[i].phase = name(op.name);
      return { ...payload, items };
    }
    case "SPLIT_PHASE": {
      if (op.at <= 0 || !name(op.name)) return payload;
      for (let i = op.at, end = runOf(payload.items, op.at); i <= end; i++) items[i].phase = name(op.name);
      return { ...payload, items };
    }
    case "MERGE_PHASE_UP": {
      if (op.start <= 0) return payload;
      const into = items[op.start - 1].phase;
      for (let i = op.start, end = runOf(payload.items, op.start); i <= end; i++) items[i].phase = into;
      return { ...payload, items };
    }
  }
}

/** A lesson added or moved takes the phase of the lesson before it (the first one's, at the top). */
export function settlePhase(payload: LearningPathDraftPayload, lessonId: string): LearningPathDraftPayload {
  if (!payload.items.some((i) => i.phase)) return payload;
  const index = payload.items.findIndex((i) => i.lessonId === lessonId);
  if (index < 0) return payload;
  const neighbour = payload.items[index - 1] ?? payload.items[index + 1];
  const items = payload.items.map((i, k) => (k === index ? { ...i, phase: neighbour?.phase ?? i.phase } : i));
  return { ...payload, items };
}

/** A draft grouped by course gets phases: each run of one course's lessons becomes a phase named after the course. */
export function phasesFromCourses(payload: LearningPathDraftPayload, courseTitle: (courseId: string) => string): LearningPathDraftPayload {
  return { ...payload, items: payload.items.map((i) => ({ ...i, phase: (courseTitle(i.courseId) || i.courseId).slice(0, 60) })) };
}

/** In a phased draft, a lesson without a phase (a course or template added at the end) joins the phase before it. */
export function fillPhases(payload: LearningPathDraftPayload): LearningPathDraftPayload {
  if (!payload.items.some((i) => i.phase)) return payload;
  let last: string | null | undefined = payload.items.find((i) => i.phase)?.phase;
  return { ...payload, items: payload.items.map((i) => (i.phase ? ((last = i.phase), i) : { ...i, phase: last })) };
}

/** Every lesson of the given courses, in course order: a template or a course added as a whole. */
export function lessonsOfCourses(courseIds: string[], lessonsOf: (courseId: string) => CurriculumLesson[] | undefined) {
  return courseIds.flatMap((courseId) => (lessonsOf(courseId) ?? []).map((l) => ({ courseId, lessonId: l.lessonId })));
}

export function draftTypeOf(payload: LearningPathDraftPayload): LearningPathDraftType {
  return payload.pathId ? "learning_path.replace_items" : "learning_path.create";
}

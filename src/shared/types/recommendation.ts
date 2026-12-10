import type { CourseResponse } from "./course";

export interface AgentEnvelope<T = unknown> {
  type: string;
  messageId: string | null;
  runId: string | null;
  sessionId: string | null;
  seq: number;
  timestamp: string;
  data: T;
}

export interface Citation {
  sourceType?: string;
  title?: string;
  courseId?: string;
  sourceUrl?: string;
  score?: number;
}

export interface SuggestedAction {
  label: string;
  /** `type: "reply"` chips send `payload.message` as the next user message. */
  payload: { message: string };
  type?: string;
}

export interface ProposalItem {
  courseId: string;
  courseTitle: string;
  courseUrl?: string;
  lessonId: string;
  lessonTitle: string;
  orderIndex: number;
  isSuggested: boolean;
}

export interface LearningPathProposalResponse {
  proposalId: string;
  sessionId: string;
  version: number;
  title: string;
  description: string;
  courseIds: string[];
  candidateCourseIds: string[];
  status: "PROPOSED" | "CREATING" | "CREATED";
  items: ProposalItem[];
}

export interface AgentPart {
  partId: string;
  partType: "text" | "course_list" | "policy_result" | "learning_path" | "action_result" | "suggested_actions";
  status: "created" | "updated" | "done" | "error";
  title?: string;
  content?: string; // used for delta/text accumulation
  courses?: CourseResponse[]; // resolved full course responses
  proposal?: LearningPathProposalResponse;
  result?: unknown;
  error?: unknown;
  suggestedActions?: SuggestedAction[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  parts: AgentPart[];
  citations: Citation[];
  actions: SuggestedAction[];
  timestamp?: string;
}

export interface AgentChatState {
  sessionId: string | null;
  currentRunId: string | null;
  messages: ChatMessage[];
  activeMessageId: string | null;
  activeProposal: LearningPathProposalResponse | null;
  isStreaming: boolean;
  error: string | null;
}

// ── Workspace sessions (a session's proposal is the draft the page and the assistant both edit) ──

export interface SessionSeed {
  kind: "EMPTY" | "FEATURED_PATH" | "LEARNING_PATH";
  featuredPathId?: string;
  learningPathId?: string;
  /** LEARNING_PATH: EDIT saves back into that path; COPY creates a new one. */
  mode?: "EDIT" | "COPY";
}

export interface AiAccess {
  entitled: boolean;
  used: number;
  limit: number;
  /** ISO end of the quota period. */
  resetsOn: string | null;
}

export interface AgentSession {
  id: string;
  title: string | null;
  source: "AI" | "MANUAL";
  mode: "CREATE" | "EDIT";
  learningPathId: string | null;
  proposal: LearningPathProposalResponse | null;
  ai: AiAccess;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AgentSessionSummary {
  id: string;
  title: string | null;
  source: "AI" | "MANUAL";
  mode: "CREATE" | "EDIT";
  learningPathId: string | null;
  turns: number;
  proposal: { status: string | null; items: number; courses: number; courseIds: string[] };
  updatedAt: string | null;
}

export interface AgentSessionPage {
  items: AgentSessionSummary[];
  nextCursor: string | null;
}

/** One tool call of a turn: shown as a step ("Tìm khoá học → 9 khoá"). */
export interface AgentStep {
  callId: string | null;
  tool: string;
  summary: Record<string, unknown>;
  status: "run" | "done" | "error";
  error?: string | null;
}

export interface AgentHistoryMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  intent: string | null;
  createdAt: string | null;
  steps: AgentStep[];
}

export interface AgentMessagePage {
  items: AgentHistoryMessage[];
  nextBefore: string | null;
}

export type ProposalOperation =
  | { operation: "UPDATE_METADATA"; title: string; description: string; version: number }
  | { operation: "ADD_COURSE"; courseId: string; lessonIds?: string[]; version: number }
  | { operation: "ADD_LESSON"; courseId: string; lessonIds: string[]; version: number }
  | { operation: "REMOVE_LESSON"; lessonIds: string[]; version: number }
  | { operation: "ADD_COURSE"; query: string; version: number }
  | { operation: "REMOVE_COURSE"; courseId: string; version: number }
  | { operation: "ADD_LESSON"; courseId: string; lessonId: string; version: number }
  | { operation: "REMOVE_LESSON"; lessonId: string; version: number }
  | { operation: "MOVE_LESSON"; lessonId: string; orderIndex: number; version: number };

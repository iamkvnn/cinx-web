/** Types of the assistant service (/api/v1/assistant), mirroring cinx/assistant/app/api. */
import type { TemplateStyleRef } from "@/shared/api/endpoints/lesson-style-api";
import type { LayoutSet, LayoutVariant, LessonStyle } from "@/shared/types/lesson-style";

export type AssistantPlacement =
  | "home"
  | "course_page"
  | "lesson_player"
  | "lab_player"
  | "learning_path"
  | "instructor_studio"
  | "instructor_course"
  | "instructor_lesson_draft"
  | "instructor_qna"
  | "instructor_grading";

/** How the lesson tutor answers, picked with a chip; the server holds the model to each mode's rules. */
export type TutorMode = "EXPLAIN" | "GIVE_HINT" | "CHECK_UNDERSTANDING";

export type AnswerReportReason = "WRONG_CONTENT" | "WRONG_CITATION" | "NOT_WHAT_I_ASKED" | "OTHER";

export interface AnswerReport {
  id: string;
  turnId: string;
  reason: AnswerReportReason;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantPageContext {
  courseId?: string;
  lessonId?: string;
  submissionId?: string;
  positionMs?: number;
  learningPathId?: string;
  questionId?: string;
}

/** Something attached to a question with "@", beside the page itself; at most two per question. */
export interface AssistantContextRef {
  version?: 1;
  kind: "lesson" | "course" | "learning_path" | "study_plan" | "lab_excerpt";
  id: string;
  label: string;
  /** A lab excerpt's own lines, as the learner selected them (at most 4000 characters). */
  text?: string;
  /** Where a lab excerpt came from: the terminal, a file (with its path) or a task's check message. */
  source?: "terminal" | "file" | "check";
  /** A lab excerpt's file path, or the task or test its check belongs to. */
  ref?: string;
}

/** How full the model's context window was after a turn (tokens the next turn starts from, and the window). */
export interface AssistantContextUsage {
  warnAt?: number;
  compactAt?: number;
  tokens: number;
  limit: number;
}

/** A compacted conversation: its summary and how many earlier messages it replaced. */
export interface AssistantCompaction {
  warnAt?: number;
  compactAt?: number;
  summary: string;
  compactedMessages: number;
  /** The last folded turn: the thread shows the divider right after it. */
  summaryTurnId: string;
  contextTokens: number;
  contextLimit: number;
}

export interface MaterialSource {
  id: string;
  file: string;
  segment: number;
  total: number | null;
  locator: string | null;
}

export interface MaterialPassage {
  id: string;
  segment: number;
  text: string;
}

export interface CourseMaterial {
  id: string;
  courseId: string;
  fileName: string;
  contentType: string;
  status: "PENDING" | "READY" | "FAILED";
  error: string | null;
  units: number;
  createdAt: string;
}

export interface PracticeJob {
  id: string;
  courseId: string;
  quizLessonId: string;
  sessionId: string;
  topic: string | null;
  requested: number;
  produced: number;
  status: "QUEUED" | "RUNNING" | "DONE" | "STOPPED" | "FAILED";
  error: string | null;
  createdAt: string;
}

export interface AssistantCapability {
  id: string;
  title: string;
  description: string;
  writes: boolean;
}

export interface AssistantCapabilities {
  persona: string;
  policyAccepted: boolean;
  capabilities: AssistantCapability[];
}

export interface AssistantPolicy {
  currentVersion: number;
  accepted: boolean;
}

export interface AssistantUsage {
  limit: number | null;
  used: number;
  unlimited: boolean;
  unit: string | null;
  /** When the period ends and credits come back. */
  resetsAt: string;
}

export type PendingActionStatus = "PENDING" | "APPROVED" | "EXECUTING" | "EXECUTED" | "FAILED" | "REJECTED" | "EXPIRED";

export interface PendingAction<P = Record<string, unknown>> {
  /** Who wrote version 1; only the list carries it. */
  origin: "ASSISTANT" | "LEARNER" | null;
  id: string;
  type: string;
  version: number;
  status: PendingActionStatus;
  capabilityId: string;
  sessionId: string | null;
  preview: Record<string, unknown>;
  payload: P;
  approverRule: string;
  requiresMfa: boolean;
  result: Record<string, unknown> | null;
  errorCode: string | null;
  errorDetail: string | null;
  expiresAt: string;
  createdAt: string;
  decidedAt: string | null;
  /** What an executed write changed; empty until EXECUTED. */
  changed?: AgentChange[];
}

/** Where a turn stands, for a client that comes back after leaving it (GET /turns/{id}). */
export interface AssistantTurnStatus {
  id: string;
  sessionId: string;
  sessionTitle: string | null;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  errorCode: string | null;
  capabilityId: string | null;
  /** The last event's seq in the turn's log; null when nothing was logged. */
  lastSeq: number | null;
  /** What the turn left once it ended: a path draft it built, or just an answer. */
  result: { kind: "path_draft"; actionId: string; title: string | null; phases: number; lessons: number; complete: boolean } | { kind: "answer" } | null;
}

/** Payload of `learning_path.create`; `learning_path.replace_items` adds the path it rewrites. */
export interface LearningPathDraftPayload {
  title: string;
  description?: string | null;
  /** `phase`: the named phase the lesson belongs to (UI v2 proposal; the same for consecutive lessons). */
  items: { courseId: string; lessonId: string; phase?: string | null }[];
  pathId?: string;
  /** The phase names the agent announced before filling them, while it builds; absent on a finished draft. */
  outline?: string[] | null;
}

export type LearningPathDraftType = "learning_path.create" | "learning_path.replace_items";

export interface ActionRevision<P = Record<string, unknown>> {
  version: number;
  payload: P;
  preview: Record<string, unknown>;
  author: "ASSISTANT" | "LEARNER";
  createdAt: string;
}

export type MemoryKind = "GOAL" | "PREFERENCE" | "BACKGROUND";

/** Something the learner approved the assistant to remember. */
export interface LearnerMemory {
  id: string;
  kind: MemoryKind;
  text: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string;
}

/** The pendingAction an `action_required` event carries. */
export interface ProposedAction {
  id: string;
  type: string;
  version: number;
  preview: Record<string, unknown>;
  expiresAt: string;
}

/** Preview of `quiz.add_question`, a practice question waiting for the instructor. */
export interface QuizQuestionPreview {
  questionText: string;
  questionType: "SINGLE_CHOICE" | "MULTI_CHOICE";
  options: { optionText: string; isCorrect: boolean }[];
  explanation: string;
  source: string;
  /** A question of the same quiz, already in it or awaiting approval, that this one may repeat. */
  possibleDuplicateOf?: string | null;
}

/** instructor.grading_assist's draft grade: the grader fills it in, the instructor saves it. */
export interface GradingSuggestion {
  submissionId: string;
  criterionScores: { criterionId: string; points: number; reason: string }[];
  feedback: string;
  /** For the grader only, never saved with the grade. */
  instructorNote?: string;
}

/** The lesson learner.progress_coach recommends opening next. */
export interface LessonSuggestion {
  courseId: string;
  lessonId: string;
  courseTitle: string | null;
  lessonTitle: string | null;
}

/** One side of a `study_plan.replace` preview. */
export interface StudyPlanSide {
  source: "PATH" | "COURSES" | null;
  pathTitle?: string | null;
  courses: { courseId: string; title: string | null }[];
  /** ISO weekdays, 1 = Monday … 7 = Sunday */
  freeDays: number[];
  minutesPerDay: number | null;
  finishDate: string | null;
}

/** Preview of `study_plan.replace`: the plan now (null when there is none) and the one approving saves. */
export interface StudyPlanChangePreview {
  current: StudyPlanSide | null;
  proposed: StudyPlanSide;
  /** Approving re-plans from today and moves the baseline finish date. */
  resetsBaseline: boolean;
}

/** What the agent wrote: the `changed` event, also returned by an approved action. */
export interface AgentChange {
  entity: "learning_path" | "path_draft" | "study_plan" | "memory" | "practice_question" | "course" | "lesson_draft";
  id: string;
  op: "created" | "updated";
  /** The rows touched inside the entity (lesson ids of a path), when the server knows them. */
  keys?: string[];
}

/** A deep link the agent offers instead of navigating: open a path or its draft, or a lesson at a second. */
export interface AgentLink {
  kind: "path" | "workspace" | "lesson" | "course";
  thumbnail?: string | null;
  rating?: number | null;
  durationMin?: number | null;
  price?: number | null;
  enrolled?: boolean;
  title: string;
  subtitle?: string | null;
  pathId?: string;
  sessionId?: string;
  courseId?: string;
  lessonId?: string;
  seconds?: number | null;
}

/** `ask_user`: a question with 2 to 4 options; the answer comes back as the next user message. */
export interface AssistantQuestion {
  id: string;
  question: string;
  options: { label: string; hint?: string }[];
  step?: { n: number; total: number };
}

/** What a message answers, sent with it so the server binds the answer to its card (assistant `ChatRequest.answer`, `approve`). */
export interface AssistantCardReply {
  answer?: { questionId: string; option: number };
  /** the id of the outline the instructor approves */
  approve?: string;
}

/** `propose_scene_outline`: the scenes CozX will write, to approve first. */
export interface AssistantOutline {
  materialsOnly?: boolean;
  lessonLanguage?: "vi" | "en";
  /** The lesson the scenes are for; approving opens it. */
  lessonId?: string;
  id: string;
  title: string;
  items: { kind: "title" | "bullets" | "code" | "compare" | "takeaway"; title: string; seconds: number }[];
}

export type AssistantTodoState = "todo" | "doing" | "done" | "failed";

/** `report_progress` and the first-draft job: a todo card; the same id sent again updates it. */
export interface AssistantTodo {
  id: string;
  title: string;
  items: { label: string; state: AssistantTodoState; note?: string }[];
  percent?: number;
}

/** A lesson draft was created or changed status. */
export interface AssistantArtifact {
  kind: "lesson_draft";
  draftId: string;
  lessonId: string;
  title: string;
  status: "DRAFTING" | "OPEN" | "FAILED";
  version: number;
  sceneCount: number;
  seconds: number;
}

/** `lesson_draft_edit`: what CozX changed in the draft, scene by scene. */
export interface AssistantDraftChange {
  draftId: string;
  version: number;
  summary: string;
  scenes: { sceneId: string; heading: string; before?: string; after?: string }[];
}

/** `request_build`: CozX asks leave to build; only the instructor's button starts it (BR-AIC-28). */
export interface AssistantPermission {
  kind: "build_video";
  draftId: string;
  lessonId: string;
  seconds: number;
  voice: string;
}

/** `propose_course_styles`: three looks for the course's lessons; the template option carries a reference, not a spec (spec ai-lesson-styles, UC-AIS-03). */
export interface AssistantStyleOptions {
  id: string;
  options: { label: string; mood: string; style: LessonStyle | TemplateStyleRef }[];
}

/**
 * CozX changed how lessons look (UC-AIS-04, 07): the course's look or layout set before and after (`kind` absent for a look
 * change by words), the lesson's own layout set, or one scene's page. A lesson or scene change names its draft and the draft's
 * version after the change; `before` is what undo writes back, null meaning the level above (BR-AIS-29).
 */
export type AssistantStyleChanged =
  | { kind?: "layouts"; before: LessonStyle; after: LessonStyle }
  | { kind: "artDirection"; concept: string; before: LessonStyle; after: LessonStyle }
  | { kind: "components"; before: LessonStyle; after: LessonStyle }
  | { kind: "lessonLayouts"; draftId: string; version: number; before: LayoutSet | null; after: LayoutSet | null }
  | { kind: "scenePage"; draftId: string; version: number; sceneId: string; before: LayoutVariant | null; after: LayoutVariant | null };

/** A model the picker offers: `auto`, a model of Cinx's (`platform:<id>`, spends credits) or one on the user's own key (`own:<id>`). */
export interface AssistantModel {
  ref: string;
  /** Null on `auto`, which the UI names itself. */
  label: string | null;
  provider: "anthropic" | "openai" | "google" | "openai_compatible" | null;
  source: "credits" | "own_key";
  /** What the model costs against `auto`; only on `platform:` models. */
  weights?: { input: number; output: number };
  /** The reasoning levels the user may pick per message; only on a model that reasons (assistant `ModelCatalog._efforts`). */
  efforts?: string[];
  /** The level the model runs at when none is picked. */
  effort?: string;
}

/** GET /models: the first item is always `auto`; `selected` is the user's last pick. */
export interface AssistantModels {
  items: AssistantModel[];
  selected: string;
  /** False when the server cannot store keys, so "Dùng key của bạn" would lead nowhere. */
  keysAvailable: boolean;
}

/** The model a turn ran on, from the `session` event; `fellBack`: the asked one is gone and the turn ran on auto. */
export interface AssistantTurnModel {
  ref: string;
  label: string | null;
  source: "credits" | "own_key";
  fellBack?: true;
}

/** One SSE event of POST /api/v1/assistant/chat; `error` carries a problem-detail body. */
export type AssistantEvent =
  | { event: "session"; data: { sessionId: string; turnId: string; persona: string; model?: AssistantTurnModel } }
  | { event: "capability_selected"; data: { capabilityId: string; title: string } }
  | { event: "plan"; data: { steps: string[] } }
  | { event: "tool_start"; data: { callId: string; name: string; input: Record<string, unknown> } }
  | { event: "source_window"; data: { lessonId: string; first?: string; last?: string; truncated: boolean } }
  | { event: "material_sources"; data: { sources: MaterialSource[] } }
  | { event: "tool_result"; data: { callId: string; name: string; ok: boolean } }
  | { event: "text_delta"; data: { delta: string } }
  | { event: "text_reset"; data: Record<string, never> }
  | { event: "action_required"; data: { pendingAction: ProposedAction } }
  | { event: "grading_suggestion"; data: GradingSuggestion }
  | { event: "lesson_suggestion"; data: LessonSuggestion }
  | { event: "link"; data: AgentLink }
  | { event: "changed"; data: { changes: AgentChange[] } }
  | { event: "question"; data: AssistantQuestion }
  | { event: "outline"; data: AssistantOutline }
  | { event: "todo"; data: AssistantTodo }
  | { event: "artifact"; data: AssistantArtifact }
  | { event: "draft_change"; data: AssistantDraftChange }
  | { event: "permission"; data: AssistantPermission }
  | { event: "style_options"; data: AssistantStyleOptions }
  | { event: "style_changed"; data: AssistantStyleChanged }
  // the server's record that a message answered a card: which option, or which outline was approved
  | { event: "question_answered"; data: { id: string; option: number } }
  | { event: "outline_approved"; data: { id: string } }
  | { event: "compacted"; data: AssistantCompaction }
  | { event: "done"; data: { answer: string; capabilityId: string | null; credits: number; billing?: "credits" | "own_key"; context?: AssistantContextUsage } }
  | { event: "error"; data: { code: string; detail: string; retryAllowed?: boolean; retryable?: boolean; resetsAt?: string; status: number } };

export interface AssistantSessionSummary {
  scopeId?: string | null;
  id: string;
  persona: string;
  placement: string;
  title: string | null;
  /** The course an instructor conversation is about. */
  courseId?: string | null;
  updatedAt: string;
}

/** A conversation's header: its summary and how full the context was after the latest turn. */
export interface AssistantSessionDetail extends AssistantSessionSummary {
  warnAt?: number;
  compactAt?: number;
  summary: string | null;
  compactedMessages: number;
  summaryTurnId: string | null;
  contextTokens: number | null;
  contextLimit: number | null;
}

export interface AssistantTurn {
  errorCode?: string | null;
  retryOfTurnId?: string | null;
  id: string;
  message: string;
  answer: string | null;
  status: string;
  capabilityId: string | null;
  /** The `plan`, `action_required`, `lesson_suggestion` and card events (question, outline, todo, artifact, draft_change, permission, style_options, style_changed), kept so history can redraw them. */
  events: AssistantEvent[];
  /** Null on turns stored before the context was measured. */
  context: AssistantContextUsage | null;
  /** What the learner attached to the question; only lab excerpts are drawn again. */
  attachments?: AssistantContextRef[];
  createdAt: string;
}

export type SuggestionKind = "QNA_DRAFT" | "GRADING";
export type SuggestionStatus = "PENDING" | "READY" | "FAILED" | "SKIPPED";
export type SuggestionOutcome = "ACCEPTED" | "EDITED" | "DISMISSED";

/** A suggestion CozX made in the background from a domain event; payload holds the kind's result once READY. */
export interface Suggestion<P = unknown> {
  id: string;
  kind: SuggestionKind;
  subjectType: string;
  subjectId: string;
  status: SuggestionStatus;
  /** why a SKIPPED one was not made: QUOTA, NOT_IN_PLAN, DAILY_SHARE, SWITCHED_OFF, ANSWERED, … */
  skipReason: string | null;
  payload: P | null;
  outcome: SuggestionOutcome | null;
  createdAt: string;
  updatedAt: string;
}

export interface QnaDraftPayload {
  /** empty when the course does not cover the question; note says so */
  answer: string;
  citations: { label: string }[];
  note: string;
}

/** The grade CozX suggests for one submission, criterion by criterion; the instructor saves it themselves. */
export interface GradingSuggestionPayload {
  criterionScores: { criterionId: string; points: number; reason: string }[];
  feedback: string;
  /** For the grader only, never saved with the grade. */
  instructorNote?: string;
}

export interface AutomationSetting {
  kind: SuggestionKind;
  enabled: boolean;
  /** no one has set it: the kind's default */
  default: boolean;
}

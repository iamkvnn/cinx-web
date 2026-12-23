/**
 * LAB lessons, kind CODE graded by stdin/stdout. Mirrors learning's `lab` DTOs (`LabLearnerResponse`,
 * `LabAttemptResponse`, `LabAuthoringResponse`, …); dates are zone-less UTC, read with `serverDate`.
 */

import type { LabParam, LabValueType } from "@/shared/lib/lab-values";

export type { LabParam, LabValueType };

/** FUNCTION: the learner writes one function, a hidden driver reads the input and prints the result (LeetCode). PROGRAM: a whole program on stdin/stdout. */
export type LabMode = "FUNCTION" | "PROGRAM";

/** The function a FUNCTION-mode lab asks for; the server generates each language's stub and driver from it. */
export interface LabSignature {
  functionName: string;
  params: LabParam[];
  returnType: LabValueType;
}

export type LabRuntimeId = "python-3.12" | "node-22-js" | "node-22-ts" | "java-21" | "cpp-gcc14" | "postgres-16";
/** FUNCTION labs always compare by VALUE; PROGRAM labs pick one of the others. */
export type LabComparator = "VALUE" | "EXACT" | "TOKENS" | "FLOAT";
export type LabCaseStatus = "PASSED" | "WRONG_ANSWER" | "TIME_LIMIT" | "MEMORY_LIMIT" | "RUNTIME_ERROR" | "OUTPUT_LIMIT";
export type LabAttemptStatus = "QUEUED" | "RUNNING" | "DONE" | "ERROR";
export type LabAttemptPurpose = "RUN" | "SUBMIT";

export interface LabLanguage {
  runtimeId: LabRuntimeId;
  /** "Python 3.12" */
  label: string;
  /** "solution.py" */
  fileName: string;
  starterCode: string;
}

/** A case the learner may see whole: input and expected output. */
export interface LabVisibleCase {
  id: string;
  /** Null: the author gave no name and the test is shown as "Test N". */
  name: string | null;
  input: string;
  expected: string;
}

/** The released lab as a learner sees it: hidden cases are only counted. */
export interface LabView {
  /** Absent on a CODE lab (older servers); `PROJECT` labs answer with `LabProjectView`. */
  kind?: "CODE";
  lessonId: string;
  releaseId: string;
  /** Markdown */
  statement: string;
  mode: LabMode;
  /** FUNCTION mode only. A case's `input` is then one literal per parameter, one per line; `expected` the return value. */
  signature: LabSignature | null;
  estimatedMinutes: number;
  passScore: number;
  timeLimitMs: number;
  memoryLimitMb: number;
  comparator: LabComparator;
  languages: LabLanguage[];
  visibleCases: LabVisibleCase[];
  hiddenCaseCount: number;
  hints: string[];
  maxSubmissions: number | null;
  submissionsUsed: number;
  /** Best SUBMIT score, 0–10, null before the first one. */
  bestScore: number | null;
  passed: boolean;
  /** The learner's saved code per runtime. */
  workspace: Partial<Record<LabRuntimeId, string>>;
  lastRuntimeId: LabRuntimeId | null;
  runsLeftThisMonth: number | null;
}

export interface LabCaseResult {
  caseId: string;
  name: string | null;
  visible: boolean;
  status: LabCaseStatus;
  timeMs: number;
  memoryKb: number;
  weight: number;
  /** Only on visible cases and custom input. */
  input?: string;
  expected?: string;
  stdout?: string;
  stderr?: string;
}

export interface LabAttempt {
  id: string;
  lessonId: string;
  purpose: LabAttemptPurpose;
  runtimeId: LabRuntimeId;
  status: LabAttemptStatus;
  outcome: "OK" | "COMPILE_ERROR" | "INTERNAL_ERROR" | null;
  compileOutput: string | null;
  /** A run with custom input: what the program printed. */
  customInput: string | null;
  customOutput: string | null;
  /** The visible cases only; hidden cases count toward `score` and are never sent. */
  cases: LabCaseResult[];
  /** SUBMIT only, 0–10. */
  score: number | null;
  passed: boolean | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface LabAttemptSummary {
  id: string;
  purpose: LabAttemptPurpose;
  runtimeId: LabRuntimeId;
  status: LabAttemptStatus;
  score: number | null;
  passed: boolean | null;
  passedCases: number;
  totalCases: number;
  createdAt: string;
}

// ---------- authoring (Studio) ----------

/** A runtime the platform runs, from `GET /api/v1/courses/lab-runtimes`. */
export interface LabRuntime {
  id: LabRuntimeId;
  label: string;
  /** "python", "sql": the language the runtime runs. */
  language: string;
  fileName: string;
  /** The file of a PROGRAM lab when it differs (Java: Main.java); null otherwise. */
  programFileName?: string | null;
  /** The time limit is multiplied by this (Java 2, Python and Node 1.5, C++ 1). */
  timeFactor: number;
  /** False: only PROGRAM labs run on it (PostgreSQL). */
  functionMode: boolean;
  /** The function template and how value types are spelled in it; null or empty without a FUNCTION mode. */
  stub?: string | null;
  types?: Record<string, string>;
  byReference?: string[];
}

export interface LabDraftLanguage {
  runtimeId: LabRuntimeId;
  /** What learners start from; derived from the solution on every save unless `starterEdited`. */
  starterCode: string;
  /** The author edited the starter by hand: saves keep it instead of deriving it from the solution. */
  starterEdited?: boolean;
  /** Null: the language is offered without a model solution, and validation marks it "chưa kiểm". */
  solutionCode: string | null;
}

/** The API layer turns the server's null name and expected into "" (unnamed, not filled yet). */
export interface LabDraftCase {
  id: string;
  name: string;
  input: string;
  expected: string;
  visible: boolean;
  /** 1–10; a submission's score is the passed weight over the total, out of 10. */
  weight: number;
  /** The author typed `expected` themselves: saves no longer refill it from the reference solution. */
  expectedLocked?: boolean;
}

/** The instructor's working copy of a lab; every save replaces it whole and changes `contentHash`. */
export interface LabDraft {
  lessonId: string;
  kind: "CODE";
  grading: "IO";
  mode: LabMode;
  /** FUNCTION mode: starters are generated from it (no solution markers needed); PROGRAM mode: null. */
  signature: LabSignature | null;
  statement: string;
  estimatedMinutes: number;
  passScore: number;
  timeLimitMs: number;
  memoryLimitMb: number;
  comparator: LabComparator;
  /** Null: no limit. */
  maxSubmissions: number | null;
  languages: LabDraftLanguage[];
  /** The language whose solution fills every case's `expected`; the first language with a solution when unset. */
  referenceRuntimeId?: LabRuntimeId | null;
  cases: LabDraftCase[];
  hints: string[];
  contentHash: string;
  updatedAt: string;
}

export type LabCheckStatus = "QUEUED" | "RUNNING" | "PASSED" | "FAILED";

export type LabIssueCode = "NO_TESTS" | "NO_LANGUAGES" | "NO_REFERENCE_SOLUTION" | "REFERENCE_COMPILE_ERROR" | "REFERENCE_FAILED" | "RUNNER_ERROR" | "SUPERSEDED";

/** Why a check failed as a whole; `runtimeId`, `caseId` and `caseStatus` when they apply. */
export interface LabIssue {
  code: LabIssueCode;
  runtimeId: LabRuntimeId | null;
  caseId: string | null;
  caseStatus: LabCaseStatus | null;
  detail: string | null;
}

/** One run of a check: the starter or a solution on every test. */
export interface LabCheckResult {
  passed: number;
  total: number;
  ok: boolean;
  slowestMs: number;
  compileOutput: string | null;
  failures: { caseId: string; status: LabCaseStatus; stdout: string | null }[];
}

/** One language of a validation: its starter must fail at least one case, its solution must pass every case. Null results are still running (or, for `solution`, absent). */
export interface LabValidationLanguage {
  runtimeId: LabRuntimeId;
  hasSolution: boolean;
  starter: LabCheckResult | null;
  solution: LabCheckResult | null;
}

/** The check of the draft on the real runner; it is the current draft's only when `contentHash` equals the draft's. */
export interface LabValidation {
  id: string;
  contentHash: string;
  status: LabCheckStatus;
  issues: LabIssue[];
  languages: LabValidationLanguage[];
  startedAt: string;
  finishedAt: string | null;
}

/** A published (or since retired) version; learners who started on it keep it. */
export interface LabRelease {
  id: string;
  version: number;
  contentHash: string;
  status: "PUBLISHED" | "RETIRED" | "PENDING_REVIEW" | "REJECTED";
  createdAt: string;
  publishedAt: string | null;
  /** Learners with a run or a submission on this version. */
  learners: number;
  /** Environment labs only: a ROOT release waits for an admin (`PENDING_REVIEW`) and learners keep the previous version. */
  reviewStatus?: "NOT_REQUIRED" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";
  /** The admin's reason on REJECTED. */
  reviewReason?: string | null;
}

/** `GET|POST|PUT …/lab`: the draft, its latest check (null before the first) and the releases, newest first. */
export interface LabAuthoring {
  draft: LabDraft;
  validation: LabValidation | null;
  releases: LabRelease[];
}

/** A course material CozX wrote a draft from. */
export interface LabAiSource {
  materialId: string;
  file: string;
  locator: string | null;
}

/** What every CozX lab draft job carries, whatever the lab's kind. */
export interface LabAiJob {
  id: string;
  status: LabCheckStatus;
  /** Empty when no course material was used. */
  sources?: LabAiSource[];
  /** FAILED only: a code (VALIDATION_FAILED, QUOTA_EXCEEDED, CAPABILITY_DISABLED, TIMEOUT or an exception name) and what was wrong. */
  error?: string | null;
  reason?: string | null;
  courseId?: string;
  lessonId?: string;
  createdAt?: string;
}

/** `POST /api/v1/assistant/lab-drafts`; `fix` asks for a revision of the current draft from its check errors. */
export interface LabAiRequest {
  courseId: string;
  lessonId: string;
  prompt: string;
  kind?: "CODE" | "PROJECT" | "ENVIRONMENT";
  runtimeId?: LabRuntimeId;
  mode?: LabMode;
  stackId?: string;
  imageId?: string;
  fix?: { draft: object; errors: string };
}

/** CozX's proposal for a CODE lab; nothing is written until the author applies it. */
export interface LabAiDraft extends LabAiJob {
  mode: LabMode;
  signature: LabSignature | null;
  statement: string;
  runtimeId: LabRuntimeId;
  solutionCode: string;
  cases: { name: string; input: string; visible: boolean }[];
  hints: string[];
}

/** A lab template cinx ships (`GET /courses/lab-templates`); `count` is its tasks, tests or cases. */
export interface LabTemplate {
  id: string;
  kind: "CODE" | "PROJECT" | "ENVIRONMENT";
  title: string;
  summary: string;
  stack: string;
  count: number;
  minutes: number;
}

/** What an imported package would put in the draft (`POST …/lab/import?dryRun=true`). */
export interface LabImportPreview {
  kind: "CODE" | "PROJECT" | "ENVIRONMENT";
  imageId: string | null;
  profile: "STANDARD" | "ROOT" | null;
  stackId: string | null;
  items: number;
  services: string[];
  ports: number[];
  sessionMinutes: number | null;
}

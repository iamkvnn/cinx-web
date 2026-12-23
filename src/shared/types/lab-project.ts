import type { LabAiJob, LabAttemptPurpose, LabAttemptStatus, LabCheckStatus, LabRelease, LabView } from "./lab";
import type { LabEnvironmentView } from "./lab-environment";

/**
 * A LAB lesson of kind PROJECT (flow 2026-11-15-lab-c-project): a multi-file project in one stack, graded by the
 * stack's test framework at one point a test. Proposed shapes; learning builds to them (plan § Contract impact).
 */

export type LabKind = "CODE" | "PROJECT";

export type LabStackId =
  | "web-static"
  | "react-vite"
  | "node-api"
  | "python-pytest"
  | "python-fastapi"
  | "java-maven"
  | "java-spring-boot"
  | "sql-postgres";

/** EDITABLE: the learner edits it; READ_ONLY: shown, locked; VISIBLE_TEST: shown, runs on "Chạy thử"; HIDDEN_TEST: never sent to a learner; STACK: config the stack owns (locked for everyone). */
export type LabFileRole = "EDITABLE" | "READ_ONLY" | "VISIBLE_TEST" | "HIDDEN_TEST" | "STACK";

export type LabPreviewKind = "none" | "static" | "sandpack";

/** A stack from `GET /api/v1/courses/lab-stacks`. */
export interface LabStack {
  id: LabStackId;
  /** "Node 22 · Express API" */
  label: string;
  /** "Vitest" */
  testFramework: string;
  /** The fixed libraries baked into the image, e.g. "express 5.1", "supertest 7.1". */
  libraries: string[];
  preview: LabPreviewKind;
  /** Default limits for a run of the whole project. */
  timeLimitSec: number;
  memoryLimitMb: number;
  /** The tree a new lab starts from, as the author edits it: a template may ship a hidden test. */
  template: LabDraftFile[];
}

/** A file of the lab as the learner receives it. */
export interface LabProjectFile {
  path: string;
  role: Exclude<LabFileRole, "HIDDEN_TEST">;
  /** EDITABLE: the starter; the others: the file itself. */
  content: string;
}

/** The released project lab as a learner sees it (`GET /api/v1/assessments/labs/{lessonId}` when kind is PROJECT). */
export interface LabProjectView {
  lessonId: string;
  releaseId: string;
  kind: "PROJECT";
  statement: string;
  stack: Pick<LabStack, "id" | "label" | "testFramework" | "preview" | "libraries">;
  estimatedMinutes: number;
  passScore: number;
  timeLimitSec: number;
  memoryLimitMb: number;
  files: LabProjectFile[];
  /** Tests in the visible test files, by id; hidden tests are only counted. */
  visibleTests: LabTestRef[];
  hiddenTestCount: number;
  hints: string[];
  maxSubmissions: number | null;
  submissionsUsed: number;
  bestScore: number | null;
  passed: boolean;
  /** The learner's saved files: edited lab files and files they created, path → content. */
  workspace: Record<string, string>;
  runsLeftThisMonth: number | null;
  /** Limits on files the learner adds. */
  ownFiles: { maxCount: number; maxTotalKb: number };
}

/** What `GET /api/v1/assessments/labs/{lessonId}` answers: discriminate on `kind`; a missing `kind` is a CODE lab. */
export type LabLearnerView = LabView | LabProjectView | LabEnvironmentView;

export const isProjectView = (view: LabLearnerView): view is LabProjectView => view.kind === "PROJECT";

/** A test the learner can see: its id is "<file>::<name>" as the framework reports it. */
export interface LabTestRef {
  id: string;
  file: string;
  /** "trả 404 khi không có sách" or the function name */
  name: string;
}

export type LabTestStatus = "PASSED" | "FAILED" | "ERROR" | "SKIPPED" | "TIME_LIMIT";

export interface LabTestResult {
  testId: string;
  file: string;
  name: string;
  status: LabTestStatus;
  timeMs: number;
  /** RUN only: the assertion or error message, cut to 4 KB. A SUBMIT carries no text. */
  message: string | null;
}

/** One run or submission of a project (`GET /api/v1/assessments/lab-attempts/{id}`). */
export interface LabProjectAttempt {
  id: string;
  lessonId: string;
  purpose: LabAttemptPurpose;
  status: LabAttemptStatus;
  /** BUILD_ERROR: install, compile or test collection failed before any test ran. */
  outcome: "OK" | "BUILD_ERROR" | "TIME_LIMIT" | "INTERNAL_ERROR" | null;
  /** RUN only: the build and test log, the last 16 KB. */
  buildLog: string | null;
  /** RUN: the visible tests with messages. SUBMIT: the visible tests' status only. Hidden tests are never listed. */
  tests: LabTestResult[];
  /** SUBMIT only: passed and total over every test, hidden included. */
  passedTests: number | null;
  totalTests: number | null;
  score: number | null;
  passed: boolean | null;
  durationMs: number | null;
  createdAt: string;
  finishedAt: string | null;
}

/** One row of `GET …/labs/{lessonId}/attempts`: a past submission, counted over every test. */
export type LabProjectAttemptSummary = Pick<LabProjectAttempt, "id" | "purpose" | "status" | "score" | "passed" | "passedTests" | "totalTests" | "createdAt">;

// ---------- authoring (Studio) ----------

/** A file of the draft: the solution, and for an EDITABLE file the starter derived from its markers or written by hand. */
export interface LabDraftFile {
  path: string;
  role: LabFileRole;
  solution: string;
  /** EDITABLE only: what the learner starts from. */
  starter: string | null;
  starterEdited: boolean;
}

export interface LabProjectDraft {
  kind: "PROJECT";
  stackId: LabStackId;
  statement: string;
  estimatedMinutes: number;
  passScore: number;
  maxSubmissions: number | null;
  timeLimitSec: number;
  memoryLimitMb: number;
  hints: string[];
  files: LabDraftFile[];
  draftHash: string;
}

/** CozX's proposal for a project lab. */
export interface LabProjectAiDraft extends LabAiJob {
  statement: string;
  files: LabDraftFile[];
  hints: string[];
  estimatedMinutes: number;
}

/** The project check: the solution must pass every test, the starter must fail at least one. */
export interface LabProjectValidation {
  id: string;
  contentHash: string;
  status: LabCheckStatus;
  /** Each test the solution's run reported, with the file's role. */
  tests: { id: string; file: string; name: string; hidden: boolean; solution: LabTestStatus | null; starter: LabTestStatus | null; message: string | null }[];
  solutionOutcome: LabProjectAttempt["outcome"];
  starterOutcome: LabProjectAttempt["outcome"];
  /** The solution run's build and test log (last 16 KB), shown in the Studio's "Log build" tab. */
  buildLog: string | null;
  issues: { code: "NO_TESTS" | "NO_EDITABLE_FILE" | "SOLUTION_BUILD_ERROR" | "SOLUTION_FAILED" | "STARTER_PASSES" | "RUNNER_ERROR" | "SUPERSEDED"; file: string | null; testId: string | null; detail: string | null }[];
  durationMs: number | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface LabProjectAuthoring {
  draft: LabProjectDraft;
  validation: LabProjectValidation | null;
  releases: LabRelease[];
}

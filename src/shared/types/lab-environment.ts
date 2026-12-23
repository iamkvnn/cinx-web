import type { LabAiJob, LabAttemptPurpose, LabAttemptStatus, LabCheckStatus, LabRelease } from "./lab";
import type { LabLearnerView } from "./lab-project";

/**
 * A LAB lesson of kind ENVIRONMENT (flow 2026-11-15-lab-d-environment): a private Linux machine per learner session, a
 * browser terminal, a file editor and a web preview; tasks in any order, graded on submit by the instructor's check
 * scripts. The shapes of learning's `lab/api/dto` records and of the runner socket
 * (`cinx/contracts/labs/cinx-lab-session-socket.md`). Timestamps are UTC without an offset: read them with `serverTime`.
 */

export type LabEnvironmentId = "ubuntu-base" | "ubuntu-node" | "ubuntu-python" | "ubuntu-java" | "ubuntu-postgres";

/** A base image from `GET /api/v1/courses/lab-environments`. */
export interface LabEnvironmentImage {
  id: LabEnvironmentId;
  /** "Ubuntu 24.04 · Node 22" */
  label: string;
  /** What is installed, e.g. "git", "curl", "build-essential", "Node 22", "pnpm". */
  tools: string[];
  /** Hosts the machine may reach through the proxy, e.g. "archive.ubuntu.com", "registry.npmjs.org". */
  egress: string[];
  /** Machine size, the same for every image in v1. */
  cpus: number;
  memoryMb: number;
  diskMb: number;
}

/** How a machine is built and what the learner may do on it (D.2): STANDARD has no root for anyone, ROOT is a Studio-plan feature. */
export type LabMachineProfile = "STANDARD" | "ROOT";

/** What the instructor picks from the catalog to prepare a STANDARD machine; the runner applies it with its own script, never as instructor code. */
export interface LabRecipe {
  /** Allow-listed apt packages (`LabRecipeCatalog.packages`). */
  packages: string[];
  /**
   * Catalog service ids; `learnerEditable` lets the learner change the service's listed config paths, `boot` starts it with
   * the machine, `learnerRestarts` lets the learner `labctl reload|restart` it (all true when left out).
   */
  services: { id: string; learnerEditable: boolean; boot?: boolean; learnerRestarts?: boolean }[];
  /** Written into the work dir: a relative path with no "..". */
  files: { path: string; content: string; executable: boolean }[];
  /** Bash that runs as `learner` once, while the machine image is built. */
  learnerScript: string;
  /** The lab's own program, run as learner at boot (`labctl restart app`); null when the lab has none. */
  app?: LabRecipeApp | null;
}

export interface LabRecipeApp {
  /** One line, at most `limits.maxAppCommandChars`. */
  command: string;
  /** Relative to the work dir; empty is the work dir. */
  dir: string;
  port: number | null;
}

export type LabPackageCategory = "network" | "database" | "build" | "cli" | "web" | "monitor";

export interface LabRecipePackage {
  name: string;
  category: LabPackageCategory;
  description: string;
  /** The images that already carry it. */
  preinstalled: LabEnvironmentId[];
}

export interface LabRecipeService {
  id: string;
  label: string;
  description: string;
  /** The images that offer it; null means every image. */
  images: LabEnvironmentId[] | null;
  /** Config paths a learner may edit when the recipe allows it. */
  editable: string[];
  ports: number[];
  /** What checks its configuration before labctl reloads or restarts it. */
  test: string;
}

/** The catalog a recipe is built from, with its limits (`GET /api/v1/courses/lab-environments`, `recipe`). */
export interface LabRecipeCatalog {
  packages: string[];
  /** Each package's category, description and the images that carry it, for Studio's picker. */
  packageInfo: LabRecipePackage[];
  services: LabRecipeService[];
  limits: { maxPackages: number; maxFiles: number; maxFileBytes: number; maxLearnerScriptBytes: number; maxAppCommandChars: number };
}

/** The response of `GET /api/v1/courses/lab-environments`. */
export interface LabEnvironmentCatalog {
  images: LabEnvironmentImage[];
  recipe: LabRecipeCatalog;
}

/** A task as the learner sees it: never its check or solve script. */
export interface LabEnvironmentStep {
  id: string;
  title: string;
  /** Markdown. */
  body: string;
  hints: string[];
}

/** The released environment lab as a learner sees it (`GET /api/v1/assessments/labs/{lessonId}` when kind is ENVIRONMENT). */
export interface LabEnvironmentView {
  lessonId: string;
  releaseId: string;
  kind: "ENVIRONMENT";
  /** The introduction, Markdown. */
  statement: string;
  image: Pick<LabEnvironmentImage, "id" | "label" | "tools" | "egress" | "cpus" | "memoryMb" | "diskMb">;
  /** The services the recipe offers; the guide shows the `labctl` hint when this is not empty. */
  services: { id: string; label: string }[];
  /** False on a STANDARD machine: the learner has no root. */
  sudo: boolean;
  steps: LabEnvironmentStep[];
  estimatedMinutes: number;
  /** The length of one session, set by the instructor (default 60, max 120). */
  sessionMinutes: number;
  /** A session ends after this many idle minutes (15). */
  idleMinutes: number;
  /** The port the preview shows, when the lab has a web page. */
  /** Sent by servers before phase E only: the lab's one preview port. */
  previewPort?: number | null;
  /** The lab's labelled ports (at most 3), each a preview tab of its own. */
  previewPorts?: LabPreviewPort[];
  /** Whether CozX answers in this lab (the instructor's switch, on by default). */
  tutorEnabled?: boolean;
  /** Where the file editor's tree starts, e.g. "/home/learner/lab". */
  workDir: string;
  passScore: number;
  maxSubmissions: number | null;
  submissionsUsed: number;
  bestScore: number | null;
  passed: boolean;
  /** Machine minutes left this month (`learning.lab.environment-minutes`); null when unlimited. */
  minutesLeftThisMonth: number | null;
  /** The learner's newest session for this lab in any status, ENDED and FAILED included; null before the first. */
  session: LabSession | null;
}

/** A port the machine serves, with the instructor's name for it ("Trang web", "API"). */
export interface LabPreviewPort {
  port: number;
  label: string;
}

export type LabSessionStatus = "QUEUED" | "STARTING" | "READY" | "ENDED" | "FAILED";
export type LabSessionEndReason = "STOPPED" | "EXPIRED" | "IDLE" | "FAILED" | "REPLACED";

/**
 * `POST …/labs/{lessonId}/sessions` (a second call returns the live session), `GET|DELETE /api/v1/assessments/lab-sessions/{id}`.
 * Starting while another lab's session of the learner is live ends that one with `REPLACED`.
 */
export interface LabSession {
  id: string;
  lessonId: string;
  status: LabSessionStatus;
  /** QUEUED: 1-based place in the system-wide queue. */
  queuePosition: number | null;
  /** STARTING: what the runner is doing, for the boot stages. */
  stage: "PULLING" | "BOOTING" | "SETUP" | null;
  startedAt: string | null;
  /** READY: when the machine will be removed. */
  expiresAt: string | null;
  /** Ends sooner if nothing happens for this long. */
  idleMinutes: number;
  endedAt: string | null;
  endReason: LabSessionEndReason | null;
  /** Minutes held for this session (shortened to what was left this month). */
  minutesHeld: number;
  /** ENDED: the minutes actually charged; null while the session is live. */
  minutesUsed?: number | null;
}

export const isEnvironmentView = (view: LabLearnerView): view is LabEnvironmentView => view.kind === "ENVIRONMENT";

/** `POST /api/v1/assessments/lab-sessions/{id}/ticket` (400 unless the session is READY): the socket ticket is one-time, 60 s. */
export interface LabSessionTicket {
  /** wss://…/lab-sessions/{id}/socket?ticket=… */
  socketUrl: string;
  /** The runner's own origin with a signed path, valid until the session's end; null when the lab has no preview port. */
  previewUrl: string | null;
  /** One address per preview port, each with its own ticket (phase E); `previewUrl` is the first one's. */
  previews?: { port: number; label: string; url: string }[];
  /** When the socket ticket expires (an instant with an offset). */
  expiresAt: string;
}

/** One task's result in a submission. */
export interface LabStepResult {
  stepId: string;
  passed: boolean;
  /** The check script's stdout, first 500 characters; the instructor writes it for the learner. */
  message: string | null;
  timeMs: number;
}

/** A submission of an environment lab (`GET /api/v1/assessments/lab-attempts/{id}`). */
export interface LabEnvironmentAttempt {
  id: string;
  lessonId: string;
  sessionId: string;
  purpose: Extract<LabAttemptPurpose, "SUBMIT">;
  status: LabAttemptStatus;
  outcome: "OK" | "SESSION_GONE" | "INTERNAL_ERROR" | null;
  steps: LabStepResult[];
  score: number | null;
  passed: boolean | null;
  durationMs: number | null;
  createdAt: string;
  finishedAt: string | null;
}

export type LabEnvironmentAttemptSummary = Pick<LabEnvironmentAttempt, "id" | "status" | "score" | "passed" | "createdAt"> & { passedSteps: number; totalSteps: number };

// ---------- authoring (Studio) ----------

export interface LabDraftStep {
  id: string;
  title: string;
  body: string;
  /** Runs as root in the machine; exit 0 means done; stdout is the message the learner sees. */
  checkScript: string;
  /** Runs as root; brings a fresh machine to the done state of this task. */
  solveScript: string;
  hints: string[];
}

export interface LabEnvironmentDraft {
  kind: "ENVIRONMENT";
  imageId: LabEnvironmentId;
  statement: string;
  /** Runs as root once, before the learner enters; must be blank on a STANDARD machine (400 LAB_SETUP_NEEDS_ROOT). */
  setupScript: string;
  /** STANDARD by default; ROOT needs the instructor plan's `studio.lab.environment.root`. */
  profile: LabMachineProfile;
  recipe: LabRecipe;
  steps: LabDraftStep[];
  estimatedMinutes: number;
  sessionMinutes: number;
  /** At most three, each a preview tab named by its label; a save without the list keeps the stored ports. */
  previewPorts: LabPreviewPort[];
  /** Learners may ask CozX in this lab; live on the lesson, so no new check is needed after a change. */
  tutorEnabled: boolean;
  workDir: string;
  passScore: number;
  maxSubmissions: number | null;
  draftHash: string;
}

/** CozX's proposal for an environment lab (standard profile, no setup script); hints live in the steps. */
export interface LabEnvironmentAiDraft extends LabAiJob {
  statement: string;
  recipe: LabRecipe;
  steps: LabDraftStep[];
  estimatedMinutes: number;
}

/** "Kiểm tra": a fresh machine, setup, every check must fail, every solve script in order, every check must pass. */
export interface LabEnvironmentValidation {
  id: string;
  contentHash: string;
  status: LabCheckStatus;
  /** Where it got to: SETUP, BEFORE (checks on the fresh machine), SOLVE, AFTER. */
  phase: "SETUP" | "BEFORE" | "SOLVE" | "AFTER" | null;
  setup: { ok: boolean; log: string | null; timeMs: number } | null;
  steps: {
    stepId: string;
    /** Must be false: the check fails on a fresh machine. */
    before: boolean | null;
    beforeMessage: string | null;
    solveOk: boolean | null;
    solveLog: string | null;
    /** Must be true: the check passes after the solve scripts. */
    after: boolean | null;
    afterMessage: string | null;
  }[];
  issues: { code: "NO_STEPS" | "SETUP_FAILED" | "CHECK_PASSES_BEFORE" | "SOLVE_FAILED" | "CHECK_FAILS_AFTER" | "RUNNER_ERROR" | "SUPERSEDED"; stepId: string | null; detail: string | null }[];
  durationMs: number | null;
  startedAt: string;
  finishedAt: string | null;
}

export interface LabEnvironmentAuthoring {
  draft: LabEnvironmentDraft;
  validation: LabEnvironmentValidation | null;
  releases: LabRelease[];
  /** The instructor's test machine on this draft, if one is open (`POST …/lab/sessions`). */
  testSession: LabSession | null;
  /** The plan grants `studio.lab.environment.root`: the ROOT profile can be saved. */
  rootAllowed: boolean;
  /** Test-machine minutes left this month; null means unlimited. A new machine needs at least 5. */
  testMachineMinutesLeft: number | null;
}

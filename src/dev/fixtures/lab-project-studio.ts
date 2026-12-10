import { previewProposal } from "@/shared/config/preview";
import { deriveStarter } from "@/shared/lib/lab-markers";
import type { LabRelease } from "@/shared/types/lab";
import type { LabDraftFile, LabProjectAuthoring, LabProjectDraft, LabProjectValidation, LabStack, LabTestStatus } from "@/shared/types/lab-project";
import { ok, problem } from "./envelope";
import { BUILD_LOG, EXTRA_FILES, FAILED_MESSAGE, FAILED_TEST, HINTS, LAB_PROJECT_TITLE, LAB_STACKS, PROJECT_FILES, STARTER_MESSAGE, STATEMENT, TESTS } from "./lab-project-studio-data";
import type { FixtureContext, FixtureRoute } from "./types";

/**
 * The Studio side of a PROJECT lab (flow 2026-11-15-lab-c-project), in the shapes `lab-project.ts` of the types file
 * proposes: lesson `l-6-2` becomes "Lab: API tra cứu sách theo mã" (stack node-api, eight files, ten tests) while
 * `lab-project-studio` is set, on top of `lab-studio`. A save derives the starters from the markers and starts a check
 * that walks QUEUED, RUNNING, then its result, one step per poll. Default: v1 live, the draft changed since and
 * checked, ready to release v2. Flags: `sp-new` and `sp-kind` the lesson has no lab yet (GET answers 404 until a POST `{kind, stackId}` creates it from the stack's template); `sp-many-tabs` four more files, which the workspace opens as tabs; `sp-checking` a check still running;
 * `sp-failed` the solution fails one hidden test and the starter passes everything; `sp-released` the draft is what
 * v1 published; `open-lab` opens the workspace (read by the editor).
 */
export const LAB_PROJECT_LESSON = "l-6-2";
export { LAB_PROJECT_TITLE };

const flag = (name: string) => previewProposal(name);
const DAY = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const hashOf = (d: Omit<LabProjectDraft, "draftHash">) => {
  let h = 0;
  const s = JSON.stringify(d);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `sha256:${(h >>> 0).toString(16).padStart(8, "0")}`;
};
const stamp = (c: Omit<LabProjectDraft, "draftHash">): LabProjectDraft => ({ ...c, draftHash: hashOf(c) });

/** What the server does to every file it saves: an editable file's starter follows its markers unless it was written by hand. */
const derive = (f: LabDraftFile): LabDraftFile => (f.role !== "EDITABLE" ? { ...f, starter: null, starterEdited: false } : f.starterEdited && f.starter !== null ? f : { ...f, starter: deriveStarter(f.solution, f.path), starterEdited: false });

function seed(): Omit<LabProjectDraft, "draftHash"> {
  const base = { kind: "PROJECT" as const, stackId: "node-api" as const, estimatedMinutes: 40, passScore: 8, maxSubmissions: null, timeLimitSec: 120, memoryLimitMb: 1024 };
  const files = (flag("sp-many-tabs") ? [...PROJECT_FILES, ...EXTRA_FILES] : PROJECT_FILES).map(derive);
  return { ...base, statement: STATEMENT, hints: HINTS, files };
}

// ---------- the check ----------

type Outcome = "pass" | "fail";
const outcomeNow = (): Outcome => (flag("sp-failed") ? "fail" : "pass");

const pathsOfTests = (d: Omit<LabProjectDraft, "draftHash">) => d.files.filter((f) => f.role === "VISIBLE_TEST" || f.role === "HIDDEN_TEST");

/** The tests a draft's files hold: the lab's ten when it is the real one, else one placeholder per test file (a stack template). */
function testsOf(d: Omit<LabProjectDraft, "draftHash">) {
  if (d.files.some((f) => f.path === "tests/books.visible.test.js")) return TESTS;
  return pathsOfTests(d).map((f) => ({ file: f.path, name: "ví dụ đầu tiên", hidden: f.role === "HIDDEN_TEST", starter: false }));
}

function validationFor(d: LabProjectDraft, outcome: Outcome, at: string, step: "QUEUED" | "RUNNING" | "DONE", id = `v-${Math.random().toString(36).slice(2, 8)}`): LabProjectValidation {
  const finished = step === "DONE";
  const tests = testsOf(d).map((t) => {
    const key = `${t.file}::${t.name}`;
    if (!finished) return { id: key, file: t.file, name: t.name, hidden: t.hidden, solution: null, starter: null, message: null };
    const real = t.file.startsWith("tests/books.");
    const solution: LabTestStatus = outcome === "fail" && t.name === FAILED_TEST ? "FAILED" : "PASSED";
    const starter: LabTestStatus = outcome === "fail" || (real && t.starter) ? "PASSED" : "FAILED";
    const message = solution === "FAILED" ? FAILED_MESSAGE : starter === "FAILED" && real && !t.hidden ? STARTER_MESSAGE : null;
    return { id: key, file: t.file, name: t.name, hidden: t.hidden, solution, starter, message };
  });
  const issues: LabProjectValidation["issues"] = [];
  if (finished && !tests.length) issues.push({ code: "NO_TESTS", file: null, testId: null, detail: null });
  if (finished && outcome === "fail") {
    const bad = tests.find((t) => t.solution === "FAILED");
    if (bad) issues.push({ code: "SOLUTION_FAILED", file: bad.file, testId: bad.id, detail: bad.message });
    issues.push({ code: "STARTER_PASSES", file: d.files.find((f) => f.role === "EDITABLE")?.path ?? null, testId: null, detail: null });
  }
  const failed = issues.length > 0;
  return {
    id, contentHash: d.draftHash, status: !finished ? step : failed ? "FAILED" : "PASSED", tests, solutionOutcome: finished ? "OK" : null, starterOutcome: finished ? "OK" : null, buildLog: finished ? BUILD_LOG : null,
    issues, durationMs: finished ? 41_800 : null, startedAt: at, finishedAt: finished ? at : null,
  };
}

// ---------- the store: one lab per page load ----------

interface Job { id: string; polls: number; outcome: Outcome }

let state: LabProjectAuthoring | null = null;
let job: Job | null = null;

/** `sp-new` and `sp-kind`: the lesson has no lab until one is created from a stack. */
const unborn = () => flag("sp-new") || flag("sp-kind");

function authoring(): LabProjectAuthoring {
  if (state) return state;
  const draft = stamp(seed());
  const v1: LabRelease = { id: "r-1", version: 1, contentHash: "sha256:0b1d9e42", status: "PUBLISHED", createdAt: ago(12 * DAY), publishedAt: ago(12 * DAY), learners: 38 };
  if (flag("sp-checking")) return (state = { draft, validation: validationFor(draft, "pass", ago(30_000), "RUNNING"), releases: [v1] });
  if (flag("sp-failed")) return (state = { draft, validation: validationFor(draft, "fail", ago(20 * 60_000), "DONE"), releases: [v1] });
  if (flag("sp-released")) return (state = { draft, validation: validationFor(draft, "pass", ago(12 * DAY), "DONE"), releases: [{ ...v1, contentHash: draft.draftHash }] });
  return (state = { draft, validation: validationFor(draft, "pass", ago(2 * 60 * 60 * 1000), "DONE"), releases: [v1] });
}

type Sent = Omit<LabProjectDraft, "draftHash" | "kind">;

/** What a save does: starters are derived, the hash moves, the check starts. */
function save(sent: Sent, check: boolean): LabProjectAuthoring {
  const cur = authoring();
  const draft = stamp({ ...sent, kind: "PROJECT", files: sent.files.map(derive), hints: sent.hints.filter((h) => h.trim()) });
  if (!check) return (state = { ...cur, draft });
  const v = validationFor(draft, outcomeNow(), new Date().toISOString(), "QUEUED");
  job = { id: v.id, polls: 0, outcome: outcomeNow() };
  return (state = { ...cur, draft, validation: v });
}

const PATH = `/courses/c-db/lessons/${LAB_PROJECT_LESSON}/lab`;

export function labProjectStudioRoutes(_ctx: FixtureContext): FixtureRoute[] {
  if (!flag("lab-project-studio")) return [];
  return [
    { method: "GET", path: "/courses/lab-stacks", reply: () => ok<LabStack[]>(LAB_STACKS) },
    { method: "GET", path: PATH, reply: () => (!state && unborn() ? problem(404, "The lab does not exist yet") : ok(authoring())) },
    {
      method: "POST",
      path: PATH,
      reply: (req) => {
        const { kind, stackId } = req.body as { kind?: string; stackId?: string };
        const stack = LAB_STACKS.find((x) => x.id === stackId);
        if (state) return problem(409, "The lab already exists", "RESOURCE_ALREADY_EXISTS");
        if (kind !== "PROJECT" || !stack) return problem(400, "Only a project lab is created here", "VALIDATION_FAILED");
        const draft = stamp({ kind: "PROJECT", stackId: stack.id, statement: "", hints: [], estimatedMinutes: 40, passScore: 8, maxSubmissions: null, timeLimitSec: stack.timeLimitSec, memoryLimitMb: stack.memoryLimitMb, files: stack.template.map(derive) });
        const v = validationFor(draft, "pass", new Date().toISOString(), "QUEUED");
        job = { id: v.id, polls: 0, outcome: "pass" };
        state = { draft, validation: v, releases: [] };
        return { status: 201, body: { success: true, data: state } };
      },
    },
    { method: "PUT", path: PATH, reply: (req) => ok(save(req.body as Sent, req.query.get("check") !== "false")) },
    {
      method: "GET",
      path: `${PATH}/validation`,
      reply: () => {
        const cur = authoring();
        const v = cur.validation;
        if (!v || !job || job.id !== v.id) return ok(v);
        job.polls += 1;
        const done = job.polls >= 2;
        state = { ...cur, validation: validationFor(cur.draft, job.outcome, v.startedAt, done ? "DONE" : "RUNNING", v.id) };
        if (done) job = null;
        return ok(state.validation);
      },
    },
    { method: "GET", path: `${PATH}/releases`, reply: () => ok(authoring().releases) },
    {
      method: "POST",
      path: `${PATH}/releases`,
      reply: (req) => {
        const cur = authoring();
        const { contentHash } = req.body as { contentHash: string };
        if (contentHash !== cur.draft.draftHash) return problem(409, "The draft changed since this check", "EDIT_CONFLICT");
        if (cur.validation?.status !== "PASSED" || cur.validation.contentHash !== contentHash) return problem(409, "The check of this content has not passed", "LAB_CHECK_NOT_PASSED");
        const at = new Date().toISOString();
        const release: LabRelease = { id: `r-${cur.releases.length + 1}`, version: cur.releases.length + 1, contentHash, status: "PUBLISHED", createdAt: at, publishedAt: at, learners: 0 };
        state = { ...cur, releases: [release, ...cur.releases.map((r) => ({ ...r, status: "RETIRED" as const }))] };
        return { status: 201, body: { success: true, data: release } };
      },
    },
  ];
}

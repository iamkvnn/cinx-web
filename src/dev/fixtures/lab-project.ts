import { previewProposal } from "@/shared/config/preview";
import { CURRICULUM } from "@/dev/gallery/mocks/learner";
import type { LabProjectAttempt, LabProjectAttemptSummary, LabProjectView, LabTestRef, LabTestResult, LabTestStatus } from "@/shared/types/lab-project";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";
import {
  NODE_BROKEN_BOOKS, NODE_FILES, NODE_HINTS, NODE_OWN_FILE, NODE_SOLUTION_BOOKS, NODE_STACK, NODE_STATEMENT, NODE_TEST_FILE, NODE_TEST_NAMES, NODE_TITLE, NODE_WORK_BOOKS,
  REACT_FILES, REACT_HINTS, REACT_SOLUTION_CART, REACT_STACK, REACT_STATEMENT, REACT_TEST_FILE, REACT_TEST_NAMES, REACT_TITLE, REACT_WORK_CART,
} from "./lab-project-content";

/**
 * A PROJECT lab on the lesson `l8` of "React 19 thực chiến", in the shapes of `shared/types/lab-project.ts`.
 * Needs `lab` and `lab-project`. `lp-react` serves the React lab instead of the Node API one; the states: `lp-fresh` no
 * attempt yet, `lp-running` a run in flight, `lp-build` the run does not build, `lp-submit` the last attempt is a submission,
 * `lp-pass` passed, `lp-quota` no run left this month, `lp-unreleased` the lab has no released version (404).
 */
const LESSON = "l8";
const flag = (name: string) => previewProposal(name);
const react = () => flag("lp-react");
const fresh = () => flag("lp-fresh");
const passedState = () => flag("lp-pass");

const spec = () => (react()
  ? { stack: REACT_STACK, files: REACT_FILES, statement: REACT_STATEMENT, hints: REACT_HINTS, title: REACT_TITLE, testFile: REACT_TEST_FILE, names: REACT_TEST_NAMES, editable: "src/components/Cart.tsx", work: REACT_WORK_CART, solution: REACT_SOLUTION_CART, hidden: 6, lang: "tsx" }
  : { stack: NODE_STACK, files: NODE_FILES, statement: NODE_STATEMENT, hints: NODE_HINTS, title: NODE_TITLE, testFile: NODE_TEST_FILE, names: NODE_TEST_NAMES, editable: "src/routes/books.js", work: NODE_WORK_BOOKS, solution: NODE_SOLUTION_BOOKS, hidden: 6, lang: "js" });

// the Node lab's two failing tests; the React lab's one
const failing = () => (react() ? [3] : [2, 3]);

const MESSAGES: Record<string, string> = {
  "chấp nhận mã viết thường và có khoảng trắng thừa": `AssertionError: expected 404 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 404

 ❯ ${NODE_TEST_FILE}:24:24`,
  "lọc theo từ khoá, không phân biệt hoa thường": `AssertionError: expected [ { code: 'BK-001', …(4) }, …(5) ] to have a length of 2 but got 6

 ❯ ${NODE_TEST_FILE}:31:29`,
  "mã sai hiện thông báo lỗi": `TestingLibraryElementError: Unable to find an accessible element with the role "alert"

There are no accessible elements in the document with the role "alert"

 ❯ ${REACT_TEST_FILE}:27:19`,
};

const refs = (): LabTestRef[] => spec().names.map((name) => ({ id: `${spec().testFile}::${name}`, file: spec().testFile, name }));

const HIDDEN_PASSING = 4;

type Settle = "fail" | "pass" | "build";

function testsOf(purpose: "RUN" | "SUBMIT", settle: Settle): LabTestResult[] {
  if (settle === "build") return [];
  const bad = settle === "pass" ? [] : failing();
  return spec().names.map((name, i) => {
    const status: LabTestStatus = bad.includes(i) ? "FAILED" : "PASSED";
    return { testId: `${spec().testFile}::${name}`, file: spec().testFile, name, status, timeMs: 6 + i * 4 + (status === "FAILED" ? 9 : 0), message: purpose === "RUN" && status === "FAILED" ? MESSAGES[name] ?? null : null };
  });
}

const LOG_OK = (failed: number, total: number, file: string) => `$ npm ci
added 87 packages in 3.1s
$ npx vitest run --reporter=junit
 RUN  v3.2.4 /workspace
 ${failed ? "❯" : "✓"} ${file} (${total} tests${failed ? ` | ${failed} failed` : ""}) 118ms
 Test Files  ${failed ? "1 failed" : "1 passed"} (1)
      Tests  ${failed ? `${failed} failed | ${total - failed} passed` : `${total} passed`} (${total})
   Duration  1.24s (transform 96ms, collect 410ms, tests 118ms)`;

const LOG_BUILD = `$ npm ci
added 87 packages in 2.9s
$ npx vitest run --reporter=junit
 RUN  v3.2.4 /workspace
 FAIL  ${NODE_TEST_FILE} [ ${NODE_TEST_FILE} ]
Error: Failed to parse source for import analysis because the content contains invalid JS syntax.
  Plugin: vite:import-analysis
  File: /workspace/src/routes/books.js:15:92
  13 |    const book = books.find((b) => b.code === req.params.code);
  14 |    if (!book) return next(notFound("BOOK_NOT_FOUND", \`Không có sách với mã \${req.params.code}\`);
     |                                                                                ^
  15 |    res.json({ data: book });
SyntaxError: missing ) after argument list
 Test Files  1 failed (1)
      Tests  no tests
   Duration  0.62s`;

function attempt(id: string, purpose: "RUN" | "SUBMIT", settle: Settle, at = "2026-10-14T01:41:00"): LabProjectAttempt {
  const built = settle !== "build";
  const tests = testsOf(purpose, settle);
  const visiblePassed = tests.filter((t) => t.status === "PASSED").length;
  const total = spec().names.length + spec().hidden;
  const passedTests = settle === "pass" ? total : settle === "build" ? 0 : visiblePassed + (react() ? 5 : HIDDEN_PASSING);
  const failedCount = tests.length - visiblePassed;
  const score = purpose === "SUBMIT" ? Math.round((passedTests / total) * 100) / 10 : null;
  return {
    id, lessonId: LESSON, purpose, status: "DONE", outcome: built ? "OK" : "BUILD_ERROR",
    // a submission never carries text: its log, like its messages, could hold a hidden test's name or output
    buildLog: purpose === "RUN" ? (built ? LOG_OK(failedCount, tests.length, spec().testFile) : LOG_BUILD) : null,
    tests,
    passedTests: purpose === "SUBMIT" ? passedTests : null,
    totalTests: purpose === "SUBMIT" ? total : null,
    score, passed: purpose === "SUBMIT" ? (score ?? 0) >= 8 : null,
    durationMs: built ? 1980 : 910, createdAt: at, finishedAt: at,
  };
}

const settleNow = (): Settle => (flag("lp-build") ? "build" : passedState() ? "pass" : "fail");

// attempts a frame opens at once, so every state is one flag away
const READY: Record<string, () => LabProjectAttempt> = {
  "pv-run": () => attempt("pv-run", "RUN", "fail", "2026-10-14T01:52:00"),
  "pv-react": () => attempt("pv-react", "RUN", "fail", "2026-10-14T01:52:00"),
  "pv-build": () => attempt("pv-build", "RUN", "build", "2026-10-14T01:52:00"),
  "pv-submit": () => attempt("pv-submit", "SUBMIT", "fail", "2026-10-14T01:55:00"),
  "pv-pass": () => attempt("pv-pass", "SUBMIT", "pass", "2026-10-14T01:58:00"),
  "pv-running": () => ({ ...attempt("pv-running", "RUN", "fail"), status: "RUNNING", outcome: null, buildLog: null, tests: [], finishedAt: null, durationMs: null }),
};

let seq = 5;
const pending = new Map<string, { attempt: LabProjectAttempt; polls: number }>();

const summary = (a: LabProjectAttempt): LabProjectAttemptSummary => ({ id: a.id, purpose: a.purpose, status: a.status, score: a.score, passed: a.passed, passedTests: a.passedTests, totalTests: a.totalTests, createdAt: a.createdAt });

function history(): LabProjectAttemptSummary[] {
  if (fresh()) return [];
  const older: LabProjectAttemptSummary[] = [
    { id: "lpa-2", purpose: "SUBMIT", status: "DONE", score: 4, passed: false, passedTests: 4, totalTests: 10, createdAt: "2026-10-14T01:41:00" },
    { id: "lpa-1", purpose: "SUBMIT", status: "DONE", score: 2, passed: false, passedTests: 2, totalTests: 10, createdAt: "2026-10-14T01:22:00" },
  ];
  if (flag("lp-submit")) return [summary(READY["pv-submit"]()), ...older];
  if (passedState()) return [summary(READY["pv-pass"]()), ...older];
  return older;
}

const best = () => history().reduce<number | null>((m, h) => (h.score === null ? m : Math.max(m ?? 0, h.score)), null);

function view(): LabProjectView {
  const s = spec();
  const solved = passedState();
  const workspace: Record<string, string> = fresh() ? {} : { [s.editable]: flag("lp-build") ? NODE_BROKEN_BOOKS : s.work };
  if (!fresh() && !react()) workspace[NODE_OWN_FILE.path] = NODE_OWN_FILE.content;
  return {
    lessonId: LESSON, releaseId: "lr-4", kind: "PROJECT", statement: s.statement, stack: s.stack, estimatedMinutes: react() ? 40 : 35, passScore: 8, timeLimitSec: 120, memoryLimitMb: 1024,
    files: s.files, visibleTests: refs(), hiddenTestCount: s.hidden, hints: s.hints, maxSubmissions: null, submissionsUsed: history().length, bestScore: best(), passed: solved || (best() ?? 0) >= 8,
    workspace, runsLeftThisMonth: flag("lp-quota") ? 0 : 214, ownFiles: { maxCount: 20, maxTotalKb: 1024 },
  };
}

function start(purpose: "RUN" | "SUBMIT") {
  if (flag("lp-quota")) return problem(400, "Monthly lab runs used up", "QUOTA_EXCEEDED");
  const done = attempt(`lpa-${seq++}`, purpose, settleNow(), new Date().toISOString());
  const queued: LabProjectAttempt = { ...done, status: "QUEUED", outcome: null, buildLog: null, tests: [], passedTests: null, totalTests: null, score: null, passed: null, finishedAt: null, durationMs: null };
  pending.set(done.id, { attempt: done, polls: 0 });
  return ok(queued);
}

/** The learner's PROJECT lab: view with its files, runs and submissions that settle after two polls, history. */
export function labProjectRoutes(_ctx: FixtureContext): FixtureRoute[] {
  if (!flag("lab-project")) return [];
  return [
    {
      method: "GET",
      path: "/courses/c-react/curriculum",
      reply: () => ok({ ...CURRICULUM, sections: (CURRICULUM.sections ?? []).map((sec) => ({ ...sec, lessons: (sec.lessons ?? []).map((l) => (l.id === LESSON ? { ...l, title: spec().title, duration: react() ? 40 : 35, lessonType: "LAB" as const } : l)) })) }),
    },
    { method: "GET", path: `/assessments/labs/${LESSON}`, reply: () => (flag("lp-unreleased") ? problem(404, "This lab has no released version") : ok(view())) },
    { method: "PUT", path: `/assessments/labs/${LESSON}/workspace`, reply: () => ok(null) },
    { method: "POST", path: `/assessments/labs/${LESSON}/runs`, reply: () => start("RUN") },
    { method: "POST", path: `/assessments/labs/${LESSON}/submissions`, reply: () => start("SUBMIT") },
    {
      method: "GET",
      path: /^\/assessments\/lab-attempts\/([^/]+)$/,
      reply: (_req, m) => {
        const ready = READY[m![1]];
        if (ready) return ok(ready());
        const p = pending.get(m![1]);
        if (!p) return problem(404, "Attempt not found");
        p.polls += 1;
        const open = { ...p.attempt, outcome: null, buildLog: null, tests: [], passedTests: null, totalTests: null, score: null, passed: null, finishedAt: null, durationMs: null };
        if (p.polls === 1) return ok<LabProjectAttempt>({ ...open, status: "QUEUED" });
        if (p.polls === 2) return ok<LabProjectAttempt>({ ...open, status: "RUNNING" });
        return ok(p.attempt);
      },
    },
    { method: "GET", path: `/assessments/labs/${LESSON}/attempts`, reply: () => ok(history()) },
  ];
}

import { previewProposal } from "@/shared/config/preview";
import { CURRICULUM } from "@/dev/gallery/mocks/learner";
import type { LabEnvironmentAttempt, LabEnvironmentAttemptSummary, LabEnvironmentView, LabSession, LabStepResult } from "@/shared/types/lab-environment";
import { ok, problem } from "./envelope";
import { ENV_IMAGE, ENV_STATEMENT, ENV_STEPS, ENV_TITLE, FAIL_MESSAGES, PASS_MESSAGES } from "./lab-environment-content";
import type { FixtureContext, FixtureRoute } from "./types";

/**
 * An ENVIRONMENT lab on the lesson `l12` of "React 19 thực chiến". Needs `lab-env` (the board adds `lab`). The machine is
 * READY by default; states: `le-start` no session, `le-queued` (position 2), `le-starting`, `le-files` `le-preview` (screen
 * states, read by the page), `le-submitting` a submission in flight, `le-result` 3/4, `le-result-low` 1/4, `le-pass` 10/10,
 * `le-ended` EXPIRED with the best score kept, `le-quota` no minutes left, `le-warn` 8 minutes left,
 * `le-bad` 2 minutes left, `le-services` a STANDARD machine (no sudo) whose recipe offers nginx and Redis, `le-failed` the machine did not start, `le-unreleased` 404. A session started from `le-start`
 * advances QUEUED, STARTING (three stages) and READY over a few polls.
 */
const LESSON = "l12";
const flag = (name: string) => previewProposal(name);

const SESSION_MINUTES = 60;
const T0 = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();

/** Minutes the READY machine has left. */
const leftMinutes = () => (flag("le-bad") ? 2.4 : flag("le-warn") ? 8.2 : 47.2);

function base(id: string, status: LabSession["status"]): LabSession {
  return { id, lessonId: LESSON, status, queuePosition: null, stage: null, startedAt: null, expiresAt: null, idleMinutes: 15, endedAt: null, endReason: null, minutesHeld: SESSION_MINUTES, };
}

const ready = (id = "ls-ready"): LabSession => ({ ...base(id, "READY"), startedAt: iso(T0 - (SESSION_MINUTES - leftMinutes()) * 60_000), expiresAt: iso(T0 + leftMinutes() * 60_000) });
const queued = (id = "ls-queued", position = 2): LabSession => ({ ...base(id, "QUEUED"), queuePosition: position });
const starting = (id = "ls-starting", stage: LabSession["stage"] = "BOOTING"): LabSession => ({ ...base(id, "STARTING"), stage, startedAt: iso(T0) });
const ended = (id = "ls-ended"): LabSession => ({ ...base(id, "ENDED"), startedAt: iso(T0 - 61 * 60_000), endedAt: iso(T0 - 60_000), endReason: "EXPIRED", minutesUsed: 60 });
const failed = (id = "ls-failed"): LabSession => ({ ...base(id, "FAILED"), endedAt: iso(T0), endReason: "FAILED" });

/** The session a frame opens with, by flag. */
function openingSession(): LabSession | null {
  if (flag("le-start") || flag("le-quota")) return flag("le-ended") ? ended() : null;
  if (flag("le-queued")) return queued();
  if (flag("le-starting")) return starting();
  if (flag("le-ended")) return ended();
  if (flag("le-failed")) return failed();
  return ready();
}

// sessions this frame started: each answers the polls with the next step
const started = new Map<string, number>();
let seq = 5;

function advance(id: string): LabSession {
  const polls = (started.get(id) ?? 0) + 1;
  started.set(id, polls);
  if (polls <= 1) return queued(id, 1);
  if (polls === 2) return starting(id, "PULLING");
  if (polls === 3) return starting(id, "BOOTING");
  if (polls === 4) return starting(id, "SETUP");
  return { ...ready(id), expiresAt: iso(Date.now() + SESSION_MINUTES * 60_000), startedAt: iso(Date.now()) };
}

// ---------- attempts ----------

type Settle = "some" | "low" | "all";

function results(settle: Settle): LabStepResult[] {
  const bad = settle === "all" ? [] : settle === "low" ? ["st-2", "st-3", "st-4"] : ["st-3"];
  return ENV_STEPS.map((s, i) => {
    const passed = !bad.includes(s.id);
    return { stepId: s.id, passed, message: passed ? PASS_MESSAGES[s.id] : FAIL_MESSAGES[s.id], timeMs: 180 + i * 140 + (passed ? 0 : 420) };
  });
}

function attempt(id: string, settle: Settle, at = "2026-11-15T09:41:00"): LabEnvironmentAttempt {
  const steps = results(settle);
  const passedSteps = steps.filter((s) => s.passed).length;
  const score = (passedSteps / steps.length) * 10;
  return { id, lessonId: LESSON, sessionId: "ls-ready", purpose: "SUBMIT", status: "DONE", outcome: "OK", steps, score, passed: score >= 8, durationMs: 2840, createdAt: at, finishedAt: at };
}

const open = (a: LabEnvironmentAttempt): LabEnvironmentAttempt => ({ ...a, status: "RUNNING", outcome: null, steps: [], score: null, passed: null, durationMs: null, finishedAt: null });

const READY_ATTEMPTS: Record<string, () => LabEnvironmentAttempt> = {
  "pv-result": () => attempt("pv-result", "some", "2026-11-15T09:52:00"),
  "pv-low": () => attempt("pv-low", "low", "2026-11-15T09:52:00"),
  "pv-pass": () => attempt("pv-pass", "all", "2026-11-15T10:04:00"),
  "pv-running": () => open(attempt("pv-running", "some")),
};

const pending = new Map<string, { attempt: LabEnvironmentAttempt; polls: number }>();

const summary = (a: LabEnvironmentAttempt): LabEnvironmentAttemptSummary => ({ id: a.id, status: a.status, score: a.score, passed: a.passed, createdAt: a.createdAt, passedSteps: a.steps.filter((s) => s.passed).length, totalSteps: a.steps.length });

function history(): LabEnvironmentAttemptSummary[] {
  const older: LabEnvironmentAttemptSummary[] = [
    { id: "lea-2", status: "DONE", score: 5, passed: false, createdAt: "2026-11-15T09:30:00", passedSteps: 2, totalSteps: 4 },
    { id: "lea-1", status: "DONE", score: 2.5, passed: false, createdAt: "2026-11-15T09:12:00", passedSteps: 1, totalSteps: 4 },
  ];
  if (flag("le-pass")) return [summary(READY_ATTEMPTS["pv-pass"]()), { id: "lea-3", status: "DONE", score: 7.5, passed: false, createdAt: "2026-11-15T09:52:00", passedSteps: 3, totalSteps: 4 }, ...older];
  if (flag("le-result")) return [summary(READY_ATTEMPTS["pv-result"]()), ...older];
  if (flag("le-result-low")) return [summary(READY_ATTEMPTS["pv-low"]()), older[1]];
  if (flag("le-ended")) return [{ id: "lea-3", status: "DONE", score: 7.5, passed: false, createdAt: "2026-11-15T09:52:00", passedSteps: 3, totalSteps: 4 }, ...older];
  return [];
}

const best = () => history().reduce<number | null>((m, h) => (h.score === null ? m : Math.max(m ?? 0, h.score)), null);

function view(): LabEnvironmentView {
  const passed = flag("le-pass") || (best() ?? 0) >= 8;
  return {
    lessonId: LESSON, releaseId: "lr-7", kind: "ENVIRONMENT", statement: ENV_STATEMENT, image: ENV_IMAGE, steps: ENV_STEPS,
    services: flag("le-services") ? [{ id: "nginx", label: "nginx" }, { id: "redis", label: "Redis" }] : [], sudo: !flag("le-services"),
    estimatedMinutes: 45, sessionMinutes: SESSION_MINUTES, idleMinutes: 15,
    previewPorts: [{ port: 80, label: "Trang web" }, { port: 3000, label: "API sách" }], tutorEnabled: !flag("le-tutor-off"),
    workDir: "/home/learner/lab", passScore: 8, maxSubmissions: null,
    submissionsUsed: history().length, bestScore: best(), passed,
    minutesLeftThisMonth: flag("le-quota") ? 0 : 1080, session: openingSession(),
  };
}

const settleNow = (): Settle => (flag("le-pass") ? "all" : flag("le-result-low") ? "low" : "some");

function submit() {
  const done = attempt(`lea-${seq++}`, settleNow(), new Date().toISOString());
  pending.set(done.id, { attempt: done, polls: 0 });
  return ok({ ...open(done), status: "QUEUED" as const });
}

/** The learner's ENVIRONMENT lab: view, machine sessions that move to READY over a few polls, submissions, history. */
export function labEnvironmentRoutes(_ctx: FixtureContext): FixtureRoute[] {
  if (!flag("lab-env")) return [];
  return [
    {
      method: "GET",
      path: "/courses/c-react/curriculum",
      reply: () => ok({ ...CURRICULUM, sections: (CURRICULUM.sections ?? []).map((sec) => ({ ...sec, lessons: (sec.lessons ?? []).map((l) => (l.id === LESSON ? { ...l, title: ENV_TITLE, duration: 45, lessonType: "LAB" as const } : l)) })) }),
    },
    { method: "GET", path: `/assessments/labs/${LESSON}`, reply: () => (flag("le-unreleased") ? problem(404, "This lab has no released version") : ok(view())) },
    {
      method: "POST",
      path: `/assessments/labs/${LESSON}/sessions`,
      reply: () => {
        if (flag("le-quota")) return problem(400, "Monthly lab minutes used up", "QUOTA_EXCEEDED");
        const id = `ls-${seq++}`;
        started.set(id, 0);
        return ok(queued(id, 1));
      },
    },
    {
      method: "GET",
      path: /^\/assessments\/lab-sessions\/([^/]+)$/,
      reply: (_req, m) => {
        const id = m![1];
        if (started.has(id)) return ok(advance(id));
        const known = openingSession();
        return known && known.id === id ? ok(known) : problem(404, "Session not found");
      },
    },
    {
      method: "DELETE",
      path: /^\/assessments\/lab-sessions\/([^/]+)$/,
      reply: (_req, m) => ok({ ...ended(m![1]), endReason: "STOPPED" as const, minutesUsed: 13, endedAt: new Date().toISOString() }),
    },
    { method: "POST", path: /^\/assessments\/lab-sessions\/([^/]+)\/ticket$/, reply: () => ok({ socketUrl: "wss://runner.example/lab-sessions/ls/socket?ticket=fixture", previewUrl: null, expiresAt: iso(T0 + 60_000) }) },
    { method: "POST", path: `/assessments/labs/${LESSON}/submissions`, reply: () => submit() },
    {
      method: "GET",
      path: /^\/assessments\/lab-attempts\/([^/]+)$/,
      reply: (_req, m) => {
        const readyOne = READY_ATTEMPTS[m![1]];
        if (readyOne) return ok(readyOne());
        const p = pending.get(m![1]);
        if (!p) return problem(404, "Attempt not found");
        p.polls += 1;
        if (p.polls === 1) return ok({ ...open(p.attempt), status: "QUEUED" as const });
        if (p.polls === 2) return ok(open(p.attempt));
        return ok(p.attempt);
      },
    },
    { method: "GET", path: `/assessments/labs/${LESSON}/attempts`, reply: () => ok(history()) },
  ];
}

import { previewProposal } from "@/shared/config/preview";
import type { LabRelease } from "@/shared/types/lab";
import type { LabDraftStep, LabEnvironmentAuthoring, LabEnvironmentDraft, LabEnvironmentId, LabEnvironmentValidation, LabSession } from "@/shared/types/lab-environment";
import { ok, problem } from "./envelope";
import { LAB_TEMPLATES } from "./lab-templates";
import { BUGGY_GZIP_CHECK, EMPTY_RECIPE, ENV_IMAGES, FAIL_MESSAGES, LAB_ENV_TITLE, NGINX_RECIPE, RECIPE_CATALOG, ROOT_RECIPE, SETUP_LOG, SETUP_SCRIPT, SOLVE_LOGS, STATEMENT, standardTasks, TASKS } from "./lab-environment-studio-data";
import type { FixtureContext, FixtureRoute } from "./types";

/**
 * An ENVIRONMENT lab, Studio side (flow 2026-11-15-lab-d-environment), in the shapes of `lab-environment.ts` of the types
 * file. Needs `lab-studio` and `lab-env-studio`: lesson `l-6-2` becomes "Lab: Dựng nginx làm reverse proxy cho API Node"
 * (image ubuntu-node, four tasks). "Kiểm tra" walks SETUP, BEFORE, SOLVE, AFTER, one phase per poll, and judges the
 * draft's own scripts: a check that holds on port 3000 passes on a fresh machine, an empty solve script fails.
 * Default: v1 live, the draft changed since and checked. Flags: `se-kind` and `se-new` the lesson has no lab yet (`se-new`
 * also opens the image picker); `se-checking` a check mid-way; `se-failed` task 3's check passes on a fresh machine;
 * `se-released` the draft is what v1 published; `se-machine` a test machine is already open; `se-fullscreen` (read by
 * the dialog); `open-lab` opens the workspace (read by the editor).
 * D.2 (two machine profiles). The default is a ROOT lab on a Studio plan (`rootAllowed`), as the approved concept showed
 * it. `se-recipe` a STANDARD lab with the nginx recipe on a plan without root; `se-root-locked` the same, for the settings
 * tab where ROOT is locked; `se-root` a ROOT lab with a small recipe above its script; `se-review-pending` v2 waits for an
 * admin; `se-review-rejected` v2 was rejected with a reason; `se-quota` the test-machine minutes are spent. `se-setup` and
 * `se-settings` open the workspace on "Chuẩn bị máy" or on the settings tab (read by the editor).
 */
export const LAB_ENV_LESSON = "l-6-2";
export { LAB_ENV_TITLE };

const flag = (name: string) => previewProposal(name);

const REJECT_REASON = "Script chuẩn bị tải một tệp từ internet rồi chạy ngay bằng root (curl | bash). Hãy chuyển phần cài đặt sang công thức (gói và tệp của danh mục) rồi gửi lại.";
const DAY = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const later = (ms: number) => new Date(Date.now() + ms).toISOString();

type Body = Omit<LabEnvironmentDraft, "draftHash">;

const hashOf = (d: Body) => {
  let h = 0;
  const s = JSON.stringify(d);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `sha256:${(h >>> 0).toString(16).padStart(8, "0")}`;
};
const stamp = (c: Body): LabEnvironmentDraft => ({ ...c, draftHash: hashOf(c) });

/** A STANDARD lab: the plan has no root, or the frame asks for the recipe. */
const standard = () => flag("se-recipe") || flag("se-root-locked");

/** What the instructor's plan grants: root machines (Studio plan) and the test-machine minutes left this month. */
const account = () => ({ rootAllowed: !standard(), testMachineMinutesLeft: flag("se-quota") ? 0 : 480 });

function seed(): Body {
  const std = standard();
  const steps = (std ? standardTasks() : TASKS).map((t) => (flag("se-failed") && t.id === "t-gzip" ? { ...t, checkScript: BUGGY_GZIP_CHECK } : t));
  const recipe = std ? NGINX_RECIPE : flag("se-root") ? ROOT_RECIPE : EMPTY_RECIPE;
  return { kind: "ENVIRONMENT", imageId: "ubuntu-node", statement: STATEMENT, setupScript: std ? "" : SETUP_SCRIPT, profile: std ? "STANDARD" : "ROOT", recipe, steps, estimatedMinutes: 45, sessionMinutes: 60, previewPorts: [{ port: 80, label: "Trang web" }, { port: 3000, label: "API sách" }], tutorEnabled: true, workDir: "/home/learner/lab", passScore: 8, maxSubmissions: null };
}

// ---------- the check ----------

const PHASES = ["QUEUED", "SETUP", "BEFORE", "SOLVE", "AFTER", "DONE"] as const;
type Step = (typeof PHASES)[number];

/** What the fresh machine says to a script: only a check that holds on port 3000 passes before anything was done. */
const passesBefore = (s: LabDraftStep) => s.checkScript.includes("localhost:3000");
const solves = (s: LabDraftStep) => s.solveScript.trim() !== "";
const passesAfter = (s: LabDraftStep) => solves(s) && s.checkScript.trim() !== "";
const messageOf = (s: LabDraftStep) => /echo "([^"]+)"/.exec(s.checkScript)?.[1] ?? FAIL_MESSAGES[0];

function validationFor(d: LabEnvironmentDraft, at: string, step: Step, id = `v-${Math.random().toString(36).slice(2, 8)}`): LabEnvironmentValidation {
  const at_ = PHASES.indexOf(step);
  const done = step === "DONE";
  const issues: LabEnvironmentValidation["issues"] = [];
  const steps = d.steps.map((s) => {
    const before = at_ >= 3 ? passesBefore(s) : null;
    const solveOk = at_ >= 4 ? solves(s) : null;
    const after = done ? passesAfter(s) : null;
    if (done) {
      if (before) issues.push({ code: "CHECK_PASSES_BEFORE", stepId: s.id, detail: "Script kiểm đạt ngay trên máy mới, học viên sẽ được điểm không cần làm" });
      if (!solveOk) issues.push({ code: "SOLVE_FAILED", stepId: s.id, detail: "Script giải trống hoặc thoát với mã khác 0" });
      else if (!after) issues.push({ code: "CHECK_FAILS_AFTER", stepId: s.id, detail: messageOf(s) });
    }
    return {
      stepId: s.id,
      before,
      beforeMessage: before === null ? null : before ? null : messageOf(s),
      solveOk,
      solveLog: solveOk === null ? null : solveOk ? (SOLVE_LOGS[s.id] ?? "") : "bash: dòng 1: script trống",
      after,
      afterMessage: after === null || after ? null : messageOf(s),
    };
  });
  if (done && !d.steps.length) issues.push({ code: "NO_STEPS", stepId: null, detail: null });
  const failed = issues.length > 0;
  return {
    id,
    contentHash: d.draftHash,
    status: !done ? (step === "QUEUED" ? "QUEUED" : "RUNNING") : failed ? "FAILED" : "PASSED",
    phase: step === "QUEUED" ? null : done ? "AFTER" : step,
    setup: at_ >= 2 ? { ok: true, log: SETUP_LOG, timeMs: 18_000 } : null,
    steps,
    issues,
    durationMs: done ? (failed ? 39_000 : 42_000) : null,
    startedAt: at,
    finishedAt: done ? at : null,
  };
}

// ---------- the store: one lab per page load ----------

interface Job { id: string; polls: number; draft: LabEnvironmentDraft }

let state: LabEnvironmentAuthoring | null = null;
let job: Job | null = null;
let machine: { session: LabSession; polls: number } | null = null;

const unborn = () => flag("se-new") || flag("se-kind");

function readySession(startedAgo = 3 * 60_000): LabSession {
  return { id: "m-1", lessonId: LAB_ENV_LESSON, status: "READY", queuePosition: null, stage: null, startedAt: ago(startedAgo), expiresAt: later(2 * 60 * 60_000 - startedAgo), idleMinutes: 30, endedAt: null, endReason: null, minutesHeld: 0 };
}

function authoring(): LabEnvironmentAuthoring {
  if (state) return state;
  const draft = stamp(seed());
  const v1: LabRelease = { id: "r-1", version: 1, contentHash: "sha256:0b1d9e42", status: "PUBLISHED", createdAt: ago(12 * DAY), publishedAt: ago(12 * DAY), learners: 38, reviewStatus: draft.profile === "ROOT" ? "APPROVED" : "NOT_REQUIRED", reviewReason: null };
  const testSession = flag("se-machine") ? readySession() : null;
  if (flag("se-machine")) machine = { session: readySession(), polls: 9 };
  const base = { draft, testSession, ...account() };
  if (flag("se-review-pending")) {
    const v2: LabRelease = { id: "r-2", version: 2, contentHash: draft.draftHash, status: "PENDING_REVIEW", createdAt: ago(3 * 60 * 60 * 1000), publishedAt: null, learners: 0, reviewStatus: "PENDING_REVIEW", reviewReason: null };
    return (state = { ...base, validation: validationFor(draft, ago(3 * 60 * 60 * 1000), "DONE"), releases: [v2, v1] });
  }
  if (flag("se-review-rejected")) {
    const v2: LabRelease = { id: "r-2", version: 2, contentHash: draft.draftHash, status: "REJECTED", createdAt: ago(2 * DAY), publishedAt: null, learners: 0, reviewStatus: "REJECTED", reviewReason: REJECT_REASON };
    return (state = { ...base, validation: validationFor(draft, ago(2 * DAY), "DONE"), releases: [v2, v1] });
  }
  if (flag("se-checking")) return (state = { ...base, validation: validationFor(draft, ago(30_000), "SOLVE"), releases: [v1] });
  if (flag("se-failed")) return (state = { ...base, validation: validationFor(draft, ago(20 * 60_000), "DONE"), releases: [v1] });
  if (flag("se-released")) return (state = { ...base, validation: validationFor(draft, ago(12 * DAY), "DONE"), releases: [{ ...v1, contentHash: draft.draftHash }] });
  return (state = { ...base, validation: validationFor(draft, ago(2 * 60 * 60 * 1000), "DONE"), releases: [v1] });
}

type Sent = Omit<LabEnvironmentDraft, "draftHash" | "kind">;

/** A save moves the hash and never starts a check: the last result keeps the hash it was made for. */
function save(sent: Sent): LabEnvironmentAuthoring {
  const cur = authoring();
  const draft = stamp({ ...sent, kind: "ENVIRONMENT", setupScript: sent.profile === "STANDARD" ? "" : sent.setupScript, steps: sent.steps.map((s) => ({ ...s, hints: s.hints.filter((h) => h.trim()) })) });
  return (state = { ...cur, draft });
}

const PATH = `/courses/c-db/lessons/${LAB_ENV_LESSON}/lab`;
const SESSION = /^\/assessments\/lab-sessions\/([^/]+)$/;
const TICKET = /^\/assessments\/lab-sessions\/([^/]+)\/ticket$/;

export function labEnvironmentStudioRoutes(_ctx: FixtureContext): FixtureRoute[] {
  if (!flag("lab-env-studio")) return [];
  return [
    { method: "GET", path: "/courses/lab-environments", reply: () => ok({ images: ENV_IMAGES, recipe: RECIPE_CATALOG }) },
    { method: "GET", path: "/courses/lab-templates", reply: () => ok(LAB_TEMPLATES) },
    { method: "GET", path: `${PATH}/export`, reply: () => ok("format: cinx-lab-package\nversion: 1\nkind: ENVIRONMENT\nlab:\n  statement: …\n") },
    {
      method: "POST",
      path: `${PATH}/import`,
      reply: (req) => {
        if (flag("se-import-error")) {
          const bad = problem(400, "The lab package is not valid", "VALIDATION_FAILED");
          return { ...bad, body: { ...bad.body, errors: [
            { field: "profile", message: "Gói dùng máy có root (ROOT) nhưng gói Studio của bạn chưa có tính năng này." },
            { field: "recipe.packages[0]", message: "“docker.io” không có trong danh sách gói được phép." },
          ] } };
        }
        if (req.query.get("dryRun") === "true") {
          return ok({ kind: "ENVIRONMENT", imageId: "ubuntu-node", profile: "STANDARD", stackId: null, items: 2, services: ["nginx", "app"], ports: [80, 3000], sessionMinutes: 45 });
        }
        return ok(authoring());
      },
    },
    { method: "GET", path: PATH, reply: () => (!state && unborn() ? problem(404, "The lab does not exist yet") : ok(authoring())) },
    {
      method: "POST",
      path: PATH,
      reply: (req) => {
        const { kind, imageId } = req.body as { kind?: string; imageId?: LabEnvironmentId };
        if (state) return problem(409, "The lab already exists", "RESOURCE_ALREADY_EXISTS");
        if (kind !== "ENVIRONMENT" || !ENV_IMAGES.some((i) => i.id === imageId)) return problem(400, "Only an environment lab is created here", "VALIDATION_FAILED");
        const first: LabDraftStep = { id: "t-1", title: "Nhiệm vụ đầu tiên", body: "", checkScript: "#!/bin/bash\n# thoát 0 khi nhiệm vụ đã xong; in ra lời nhắn rồi thoát 1 khi chưa\nexit 1\n", solveScript: "#!/bin/bash\n", hints: [] };
        const draft = stamp({ kind: "ENVIRONMENT", imageId: imageId!, statement: "", setupScript: "", profile: "STANDARD", recipe: EMPTY_RECIPE, steps: [first], estimatedMinutes: 30, sessionMinutes: 60, previewPorts: [], tutorEnabled: true, workDir: "/home/learner/lab", passScore: 8, maxSubmissions: null });
        state = { draft, validation: null, releases: [], testSession: null, ...account() };
        return { status: 201, body: { success: true, data: state } };
      },
    },
    {
      method: "PUT",
      path: PATH,
      reply: (req) => {
        const sent = req.body as Sent;
        if (sent.profile === "ROOT" && !account().rootAllowed) return problem(403, "Your plan does not include root machines", "FEATURE_NOT_ENTITLED");
        return ok(save(sent));
      },
    },
    {
      method: "POST",
      path: `${PATH}/checks`,
      reply: (req) => {
        const cur = authoring();
        const { contentHash } = req.body as { contentHash: string };
        if (contentHash !== cur.draft.draftHash) return problem(409, "The draft changed since this save", "EDIT_CONFLICT");
        const v = validationFor(cur.draft, new Date().toISOString(), "QUEUED");
        job = { id: v.id, polls: 0, draft: cur.draft };
        state = { ...cur, validation: v };
        return { status: 202, body: { success: true, data: v } };
      },
    },
    {
      method: "GET",
      path: `${PATH}/validation`,
      reply: () => {
        const cur = authoring();
        const v = cur.validation;
        if (!v || !job || job.id !== v.id) return ok(v);
        job.polls += 1;
        const step = PHASES[Math.min(job.polls, PHASES.length - 1)];
        state = { ...cur, validation: validationFor(job.draft, v.startedAt, step, v.id) };
        if (step === "DONE") job = null;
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
        const root = cur.draft.profile === "ROOT";
        const version = Math.max(0, ...cur.releases.map((r) => r.version)) + 1;
        // a ROOT release waits for an admin and learners keep the live one; a STANDARD release publishes at once
        const release: LabRelease = { id: `r-${version}`, version, contentHash, status: root ? "PENDING_REVIEW" : "PUBLISHED", createdAt: at, publishedAt: root ? null : at, learners: 0, reviewStatus: root ? "PENDING_REVIEW" : "NOT_REQUIRED", reviewReason: null };
        state = { ...cur, releases: [release, ...(root ? cur.releases : cur.releases.map((r) => (r.status === "PUBLISHED" ? { ...r, status: "RETIRED" as const } : r)))] };
        return { status: 201, body: { success: true, data: release } };
      },
    },
    {
      method: "POST",
      path: `${PATH}/sessions`,
      reply: () => {
        if (account().testMachineMinutesLeft === 0) return problem(400, "No test-machine minutes left this month", "QUOTA_EXCEEDED");
        const session: LabSession = { ...readySession(0), status: "STARTING", stage: "PULLING", startedAt: null, expiresAt: null };
        machine = { session, polls: 0 };
        return { status: 201, body: { success: true, data: session } };
      },
    },
    {
      method: "GET",
      path: SESSION,
      reply: () => {
        if (!machine) return problem(404, "No such session");
        if (machine.session.status === "STARTING") {
          machine.polls += 1;
          const stage = (["PULLING", "BOOTING", "SETUP"] as const)[machine.polls - 1];
          machine.session = stage ? { ...machine.session, stage } : readySession(0);
        }
        return ok(machine.session);
      },
    },
    {
      method: "DELETE",
      path: SESSION,
      reply: () => {
        if (machine) machine.session = { ...machine.session, status: "ENDED", endReason: "STOPPED", endedAt: new Date().toISOString() };
        return ok(machine?.session ?? null);
      },
    },
    { method: "POST", path: TICKET, reply: () => ok({ socketUrl: "wss://fixtures.invalid/lab-sessions/m-1/socket", previewUrl: null, expiresAt: later(60_000) }) },
  ];
}

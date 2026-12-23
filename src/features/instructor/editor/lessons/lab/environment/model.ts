import type { TFunction } from "i18next";
import { localeOf } from "@/shared/i18n";
import { lineCount } from "@/shared/lib/lab-format";
import type { LabEnvironmentContent } from "@/shared/api/endpoints/lab-api";
import type { LabDraftStep, LabEnvironmentId, LabEnvironmentImage, LabEnvironmentValidation, LabRecipe, LabRecipeCatalog, LabRecipeService } from "@/shared/types/lab-environment";
import type { CheckKind } from "../project/model";
import type { LabEnvSession } from "./use-lab-env-studio";

export type T = TFunction<"studio">;
export type { CheckKind };
export type Content = LabEnvironmentContent;

export type ScriptKind = "check" | "solve";

/** What the list on the left has selected: the setup script, or one task. */
export type Sel = { kind: "setup" } | { kind: "task"; id: string };

/** Where a fix lives: the statement, the settings tab, the setup script, or a task (and its script). */
export type Target = { kind: "statement" } | { kind: "settings" } | { kind: "setup"; section?: "profile" | "scripts" } | { kind: "task"; id: string; script?: ScriptKind };

export interface Issue {
  key: string;
  text: string;
  /** what the check itself said */
  detail?: string;
  tone: "bad" | "warn";
  target: Target | null;
}

// ---------- the check, per task ----------

export type PhaseKey = "SETUP" | "BEFORE" | "SOLVE" | "AFTER";
export const PHASES: PhaseKey[] = ["SETUP", "BEFORE", "SOLVE", "AFTER"];

/** ok: failed before and passed after, as it must; bad: something is off; run: the check is still on it; none: no check of this content. */
export type TaskState = "ok" | "bad" | "run" | "none";

export interface TaskResult {
  state: TaskState;
  before: boolean | null;
  beforeMessage: string | null;
  solveOk: boolean | null;
  solveLog: string | null;
  after: boolean | null;
  afterMessage: string | null;
}

/** The check that is on screen (finished or running), else null: a check of older content says nothing about this draft. */
export const shownCheck = (s: LabEnvSession): LabEnvironmentValidation | null => (s.validation && s.checkState !== "stale" ? s.validation : null);

export function resultOf(s: LabEnvSession, stepId: string): TaskResult | null {
  const v = shownCheck(s);
  const r = v?.steps.find((x) => x.stepId === stepId);
  if (!v || !r) return null;
  const finished = v.status === "PASSED" || v.status === "FAILED";
  const bad = r.before === true || r.solveOk === false || r.after === false;
  return { state: bad ? "bad" : finished ? "ok" : "run", before: r.before, beforeMessage: r.beforeMessage, solveOk: r.solveOk, solveLog: r.solveLog, after: r.after, afterMessage: r.afterMessage };
}

export function setupState(s: LabEnvSession): TaskState {
  const v = shownCheck(s);
  if (!v) return "none";
  if (v.setup) return v.setup.ok ? "ok" : "bad";
  return v.status === "RUNNING" || v.status === "QUEUED" ? "run" : "none";
}

export const seconds = (ms: number) => `${Math.round(ms / 1000).toLocaleString(localeOf())}`;

// ---------- issues and the chip ----------

const stepName = (c: Content, id: string | null) => {
  const i = c.steps.findIndex((x) => x.id === id);
  return i < 0 ? "" : `${i + 1}. ${c.steps[i].title}`;
};

/** What stands between the draft and a release, in plain words, each with the place that fixes it: the check's findings first. */
export function issuesOf(s: LabEnvSession, t: T): Issue[] {
  const c = s.content;
  if (!c) return [];
  const out: Issue[] = [];
  const v = s.checkState === "failed" ? s.validation : null;
  for (const i of v?.issues ?? []) {
    const name = stepName(c, i.stepId);
    const id = i.stepId ?? "";
    if (i.code === "CHECK_PASSES_BEFORE") out.push({ key: `${i.code}-${id}`, tone: "bad", text: t("editor.labEnv.issue.passesBefore", { name }), target: { kind: "task", id, script: "check" } });
    else if (i.code === "SOLVE_FAILED") out.push({ key: `${i.code}-${id}`, tone: "bad", text: t("editor.labEnv.issue.solveFailed", { name }), target: { kind: "task", id, script: "solve" } });
    else if (i.code === "CHECK_FAILS_AFTER") out.push({ key: `${i.code}-${id}`, tone: "bad", text: t("editor.labEnv.issue.failsAfter", { name }), target: { kind: "task", id, script: "check" } });
    else if (i.code === "SETUP_FAILED") out.push({ key: i.code, tone: "bad", text: t("editor.labEnv.issue.setupFailed"), detail: i.detail ?? undefined, target: { kind: "setup", section: "scripts" } });
    else if (i.code === "RUNNER_ERROR") out.push({ key: i.code, tone: "warn", text: t("editor.labEnv.issue.runner"), target: null });
  }
  out.push(...recipeIssues(s, t));
  if (!c.statement.trim()) out.push({ key: "statement", tone: "warn", text: t("editor.labEnv.issue.statementEmpty"), target: { kind: "statement" } });
  if (!c.steps.length) out.push({ key: "steps", tone: "warn", text: t("editor.labEnv.issue.noSteps"), target: null });
  c.steps.forEach((x, i) => {
    if (!x.checkScript.trim()) out.push({ key: `blank-check-${x.id}`, tone: "warn", text: t("editor.labEnv.issue.blankCheck", { n: i + 1 }), target: { kind: "task", id: x.id, script: "check" } });
    if (!x.solveScript.trim() && !out.some((o) => o.key === `SOLVE_FAILED-${x.id}`)) out.push({ key: `blank-solve-${x.id}`, tone: "warn", text: t("editor.labEnv.issue.blankSolve", { n: i + 1 }), target: { kind: "task", id: x.id, script: "solve" } });
  });
  return out;
}

/** What the recipe form already knows will be refused on save: limits, a bad path, a service the image does not offer. */
function recipeIssues(s: LabEnvSession, t: T): Issue[] {
  const c = s.content!;
  const cat = s.recipeCatalog;
  const out: Issue[] = [];
  const r = recipeOf(c);
  const at: Target = { kind: "setup" };
  if (c.profile === "ROOT" && !s.rootAllowed) out.push({ key: "root-locked", tone: "bad", text: t("editor.labEnv.issue.rootLocked"), target: { kind: "settings" } });
  if (!cat) return out;
  if (r.packages.length > cat.limits.maxPackages) out.push({ key: "recipe-packages", tone: "bad", text: t("editor.labEnv.issue.recipePackages", { max: cat.limits.maxPackages }), target: at });
  for (const x of r.services) {
    const def = cat.services.find((d) => d.id === x.id);
    if (!def || !offeredOn(def, c.imageId)) out.push({ key: `recipe-service-${x.id}`, tone: "bad", text: t("editor.labEnv.issue.recipeService", { name: def?.label ?? x.id, image: s.image?.label ?? c.imageId }), target: at });
  }
  const paths = new Set<string>();
  r.files.forEach((f, i) => {
    const bad = filePathProblem(f.path, paths);
    paths.add(f.path);
    if (bad) out.push({ key: `recipe-file-${i}`, tone: "bad", text: t(`editor.labEnv.issue.file.${bad}`, { n: i + 1 }), target: at });
    else if (byteLength(f.content) > cat.limits.maxFileBytes) out.push({ key: `recipe-file-${i}`, tone: "bad", text: t("editor.labEnv.issue.file.big", { path: f.path }), target: at });
  });
  if (r.files.length > cat.limits.maxFiles) out.push({ key: "recipe-files", tone: "bad", text: t("editor.labEnv.issue.recipeFiles", { max: cat.limits.maxFiles }), target: at });
  if (byteLength(r.learnerScript) > cat.limits.maxLearnerScriptBytes) out.push({ key: "recipe-script", tone: "bad", text: t("editor.labEnv.issue.recipeScript"), target: at });
  return out;
}

/** The one status the header chip shows: saving, checking (and where), what is wrong, or checked. */
export function checkOf(s: LabEnvSession, issues: Issue[], t: T): { kind: CheckKind; text: string } {
  const c = s.content;
  if (!c) return { kind: "none", text: t("editor.labEnv.check.none") };
  if (s.saveState === "error" || s.saveState === "conflict") return { kind: "error", text: t("editor.labEnv.check.error") };
  if (s.pending || s.saveState === "saving") return { kind: "saving", text: t("editor.labEnv.check.saving") };
  if (s.checkState === "checking") {
    const phase = s.validation?.phase;
    return { kind: "checking", text: phase ? t("editor.labEnv.check.checkingPhase", { phase: t(`editor.labEnv.phase.${phase}`) }) : t("editor.labEnv.check.checking") };
  }
  if (issues.length) return { kind: "issues", text: issues.some((i) => i.tone === "bad") ? t("editor.labEnv.check.errors", { count: issues.filter((i) => i.tone === "bad").length }) : t("editor.labEnv.check.todo", { count: issues.length }) };
  if (s.checkState === "passed") return { kind: "passed", text: t("editor.labEnv.check.passed", { count: c.steps.length }) };
  if (s.checkState === "stale") return { kind: "unsaved", text: t("editor.labEnv.check.stale") };
  return { kind: "none", text: t("editor.labEnv.check.none") };
}

/** Why the release button sleeps, said in its tooltip. */
export function releaseBlock(s: LabEnvSession, kind: CheckKind, issues: Issue[], t: T): string | null {
  if (s.live && !s.changedSinceRelease) return t("editor.lab.release.block.same", { version: s.live.version });
  if (kind === "saving" || kind === "checking") return t("editor.lab.release.block.waiting");
  if (kind === "error") return t("editor.lab.release.block.unsaved");
  if (issues.length) return t(issues.some((i) => i.tone === "bad") ? "editor.lab.release.block.fixErrors" : "editor.lab.release.block.fixTasks", { count: issues.length });
  if (s.waiting) return t("editor.labEnv.release.waiting", { version: s.waiting.version });
  if (!s.canRelease) return t(s.checkState === "stale" ? "editor.labEnv.release.stale" : "editor.labEnv.release.never");
  return null;
}

// ---------- facts ----------

/** "Ubuntu 24.04 · Node 22 · 4 nhiệm vụ · phiên 60 phút · cổng 80": the facts line of the lesson page. */
export function factsOf(t: T, image: LabEnvironmentImage | undefined, c: Content): string[] {
  const out = [image?.label ?? c.imageId, t("editor.labEnv.count.tasks", { count: c.steps.length }), t("editor.labEnv.count.session", { count: c.sessionMinutes })];
  if (c.previewPorts.length) out.push(t("editor.labEnv.count.port", { port: c.previewPorts.map((p) => p.port).join(", ") }));
  return out;
}

export const machineLine = (t: T, image: LabEnvironmentImage | undefined) =>
  image ? t("editor.labEnv.image.spec", { cpus: image.cpus, memory: (image.memoryMb / 1024).toLocaleString(localeOf()), disk: (image.diskMb / 1024).toLocaleString(localeOf()) }) : "";

// ---------- tasks ----------

export const uid = () => `t-${Math.random().toString(36).slice(2, 8)}`;

const CHECK_TEMPLATE = "#!/bin/bash\n# thoát 0 khi nhiệm vụ đã xong; in lời nhắn cho học viên rồi thoát 1 khi chưa\necho \"Chưa xong.\"\nexit 1\n";
const SOLVE_TEMPLATE = "#!/bin/bash\n# đưa một máy mới tới trạng thái đã xong của nhiệm vụ này\n";

export const newTask = (title: string): LabDraftStep => ({ id: uid(), title, body: "", checkScript: CHECK_TEMPLATE, solveScript: SOLVE_TEMPLATE, hints: [] });

export const MAX_TASKS = 12;

export function moved<X>(list: X[], from: number, to: number): X[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = list.slice();
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

/** "Nhiệm vụ mới", then "Nhiệm vụ mới 2": a title no task has. */
export function freshTitle(steps: LabDraftStep[], base: string) {
  for (let n = 1; ; n++) {
    const title = n > 1 ? `${base} ${n}` : base;
    if (!steps.some((x) => x.title === title)) return title;
  }
}

// ---------- the recipe ----------

export const EMPTY_RECIPE: LabRecipe = { packages: [], services: [], files: [], learnerScript: "" };

/** A draft saved before D.2 has no recipe: read it as an empty one. */
export const recipeOf = (c: Content): LabRecipe => c.recipe ?? EMPTY_RECIPE;

export const byteLength = (text: string) => new Blob([text]).size;

/** The services of the catalog that the image offers. */
export const offeredOn = (service: LabRecipeService, imageId: LabEnvironmentId) => service.images === null || service.images.includes(imageId);
export const servicesFor = (catalog: LabRecipeCatalog | null, imageId: LabEnvironmentId) => (catalog?.services ?? []).filter((x) => offeredOn(x, imageId));

/** Why a file path is refused, as the key of its message; null when it is fine. `taken` holds the paths above it. */
export function filePathProblem(path: string, taken: ReadonlySet<string>): "empty" | "absolute" | "dots" | "dup" | null {
  const p = path.trim();
  if (!p) return "empty";
  if (p.startsWith("/")) return "absolute";
  if (p.split("/").includes("..")) return "dots";
  return taken.has(path) ? "dup" : null;
}

/** "2 gói · 1 dịch vụ · 1 tệp", or "" for an empty recipe. */
export function recipeLine(t: T, r: LabRecipe): string {
  const parts: string[] = [];
  if (r.packages.length) parts.push(t("editor.labEnv.recipe.count.packages", { count: r.packages.length }));
  if (r.services.length) parts.push(t("editor.labEnv.recipe.count.services", { count: r.services.length }));
  if (r.files.length) parts.push(t("editor.labEnv.recipe.count.files", { count: r.files.length }));
  if (r.learnerScript.trim()) parts.push(t("editor.labEnv.recipe.count.script"));
  return parts.join(" · ");
}

export { lineCount };

export const isBlank = (c: Content) => !c.statement.trim() && c.steps.length === 0;

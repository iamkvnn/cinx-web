import type { TFunction } from "i18next";
import { localeOf } from "@/shared/i18n";
import { kb, lineCount } from "@/shared/lib/lab-format";
import { deriveStarter } from "@/shared/lib/lab-markers";
import type { CodeLanguage } from "@/shared/ui/CodeEditor";
import type { LabProjectContent } from "@/shared/api/endpoints/lab-api";
import type { LabDraftFile, LabFileRole, LabProjectValidation, LabStack } from "@/shared/types/lab-project";
import type { LabProjectSession } from "./use-lab-project-studio";

export type T = TFunction<"studio">;
export type { LabProjectContent };

/** The order the roles are listed in, wherever they are. */
export const ROLE_ORDER: LabFileRole[] = ["EDITABLE", "READ_ONLY", "VISIBLE_TEST", "HIDDEN_TEST", "STACK"];

export type FileView = "solution" | "starter";

/** What a file's code is in the editor. */
export const isTest = (f: { role: LabFileRole }) => f.role === "VISIBLE_TEST" || f.role === "HIDDEN_TEST";

export function languageOf(path: string): CodeLanguage {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  if (["js", "jsx", "mjs", "cjs", "json"].includes(ext)) return "javascript";
  if (["ts", "tsx"].includes(ext)) return "typescript";
  if (ext === "py") return "python";
  if (ext === "java") return "java";
  if (ext === "sql") return "sql";
  return "plain";
}

/** What the learner sees of an editable file: the starter by hand, else derived from the markers on the spot. */
export const starterOf = (f: LabDraftFile) => (f.starterEdited ? (f.starter ?? "") : deriveStarter(f.solution, f.path));

/**
 * A new file's role from its path: `*.hidden.test.*` and `tests/hidden/**` are hidden tests, any other test path is a
 * sample test, the rest is for the learner to edit. The author can change it right after.
 */
export function roleOfPath(path: string): LabFileRole {
  if (/\.hidden\.(test|spec)\./.test(path) || /(^|\/)tests?\/hidden\//.test(path)) return "HIDDEN_TEST";
  if (/(^|\/)tests?\//.test(path) || /\.(test|spec)\./.test(path) || /(^|\/)test_[^/]*\.py$|_test\.(py|go)$/.test(path)) return "VISIBLE_TEST";
  return "EDITABLE";
}

/** The file after its role changed: only an editable file has a starter. */
export function withRole(f: LabDraftFile, role: LabFileRole): LabDraftFile {
  if (f.role === role) return f;
  return { ...f, role, starter: role === "EDITABLE" ? f.solution : null, starterEdited: false };
}

export const newFile = (path: string, role: LabFileRole = roleOfPath(path)): LabDraftFile => ({ path, role, solution: "", starter: role === "EDITABLE" ? "" : null, starterEdited: false });

/** A path the author typed, cleaned; null when it cannot be a project path. */
export function cleanPath(raw: string): string | null {
  const p = raw.trim().replaceAll("\\", "/").replace(/^\.?\//, "");
  if (!p || p.endsWith("/") || p.includes("..") || p.length > 120 || /[^\w./@-]/.test(p)) return null;
  return p;
}

// ---------- the tree ----------

export interface DirNode { kind: "dir"; name: string; path: string; children: TreeNode[] }
export interface FileNode { kind: "file"; name: string; path: string; file: LabDraftFile }
export type TreeNode = DirNode | FileNode;

/** The files as folders, folders first and each level in alphabetical order. */
export function treeOf(files: LabDraftFile[], extraDirs: string[] = []): TreeNode[] {
  const root: DirNode = { kind: "dir", name: "", path: "", children: [] };
  const dir = (path: string) => {
    let at = root;
    path.split("/").forEach((name, i, parts) => {
      const p = parts.slice(0, i + 1).join("/");
      let next = at.children.find((c): c is DirNode => c.kind === "dir" && c.path === p);
      if (!next) at.children.push((next = { kind: "dir", name, path: p, children: [] }));
      at = next;
    });
  };
  extraDirs.forEach(dir);
  for (const file of files) {
    const parts = file.path.split("/");
    let at = root;
    parts.slice(0, -1).forEach((name, i) => {
      const path = parts.slice(0, i + 1).join("/");
      let next = at.children.find((c): c is DirNode => c.kind === "dir" && c.path === path);
      if (!next) at.children.push((next = { kind: "dir", name, path, children: [] }));
      at = next;
    });
    at.children.push({ kind: "file", name: parts[parts.length - 1], path: file.path, file });
  }
  const sort = (n: DirNode) => {
    n.children.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "dir" ? -1 : 1));
    n.children.forEach((c) => c.kind === "dir" && sort(c));
  };
  sort(root);
  return root.children;
}

// ---------- the check ----------

export type CheckTest = LabProjectValidation["tests"][number];

/** The tests of the check that is on screen (finished or running), else none. */
export const testsOf = (s: LabProjectSession): CheckTest[] => (s.validation && s.checkState !== "unsaved" ? s.validation.tests : []);

export interface Tally { total: number; visible: number; hidden: number; solutionPassed: number; starterFailed: number; done: boolean }

export function tallyOf(tests: CheckTest[]): Tally {
  const done = tests.length > 0 && tests.every((t) => t.solution !== null);
  return {
    total: tests.length,
    visible: tests.filter((t) => !t.hidden).length,
    hidden: tests.filter((t) => t.hidden).length,
    solutionPassed: tests.filter((t) => t.solution === "PASSED").length,
    starterFailed: tests.filter((t) => t.starter !== null && t.starter !== "PASSED").length,
    done,
  };
}

/** "10 test (4 mẫu, 6 ẩn)" */
export const testsSummary = (t: T, total: number, visible: number) =>
  t("editor.labProject.count.summary", { total: t("editor.labProject.count.tests", { count: total }), visible: t("editor.labProject.count.sample", { count: visible }), hidden: t("editor.labProject.count.hidden", { count: total - visible }) });

/** "Node 22 · Express API · 8 tệp · 10 test (4 mẫu, 6 ẩn)": the facts line of the lesson page. */
export function factsOf(t: T, stack: LabStack | undefined, files: LabDraftFile[], tally: Tally): string[] {
  const out = [stack?.label ?? t("editor.labProject.stack.none"), t("editor.labProject.count.files", { count: files.length })];
  out.push(tally.total ? testsSummary(t, tally.total, tally.visible) : t("editor.labProject.count.testFiles", { count: files.filter(isTest).length }));
  return out;
}

export type Target = { kind: "statement" } | { kind: "file"; path: string; view?: FileView } | { kind: "test"; id: string; path: string };

export interface Issue {
  key: string;
  text: string;
  tone: "bad" | "warn";
  target: Target | null;
}

const testName = (v: LabProjectValidation | null, id: string | null) => v?.tests.find((x) => x.id === id)?.name ?? "";

/** What stands between the draft and a release, in plain words, each with the place that fixes it: the check's findings first. */
export function issuesOf(s: LabProjectSession, t: T): Issue[] {
  const c = s.content;
  if (!c || !c.files.length) return [];
  const out: Issue[] = [];
  const v = s.checkState === "failed" ? s.validation : null;
  for (const i of v?.issues ?? []) {
    if (i.code === "SOLUTION_FAILED") out.push({ key: `${i.code}-${i.testId}`, tone: "bad", text: t("editor.labProject.issue.solutionFailed", { name: testName(v, i.testId) }), target: i.testId && i.file ? { kind: "test", id: i.testId, path: i.file } : null });
    else if (i.code === "STARTER_PASSES") out.push({ key: i.code, tone: "bad", text: t("editor.labProject.issue.starterPasses"), target: i.file ? { kind: "file", path: i.file, view: "starter" } : null });
    else if (i.code === "SOLUTION_BUILD_ERROR") out.push({ key: i.code, tone: "bad", text: t("editor.labProject.issue.build"), target: null });
    else if (i.code === "NO_TESTS" || i.code === "NO_EDITABLE_FILE") continue;
    else if (i.code === "RUNNER_ERROR") out.push({ key: i.code, tone: "warn", text: t("editor.labProject.issue.runner"), target: null });
  }
  if (!c.statement.trim()) out.push({ key: "statement", tone: "warn", text: t("editor.labProject.issue.statementEmpty"), target: { kind: "statement" } });
  if (!c.files.some((f) => f.role === "EDITABLE")) out.push({ key: "editable", tone: "warn", text: t("editor.labProject.issue.noEditable"), target: null });
  if (!c.files.some((f) => f.role === "VISIBLE_TEST")) out.push({ key: "visible", tone: "warn", text: t("editor.labProject.issue.noVisible"), target: null });
  if (!c.files.some((f) => f.role === "HIDDEN_TEST")) out.push({ key: "hidden", tone: "warn", text: t("editor.labProject.issue.noHidden"), target: null });
  return out;
}

export type CheckKind = "error" | "saving" | "checking" | "issues" | "passed" | "none" | "unsaved";

/** The one status the header chip shows: saving, checking, what is wrong, or checked. */
export function checkOf(s: LabProjectSession, issues: Issue[], t: T): { kind: CheckKind; text: string } {
  const c = s.content;
  if (c && !c.files.length) return { kind: "none", text: t("editor.labProject.check.blank") };
  if (s.saveState === "error" || s.saveState === "conflict") return { kind: "error", text: t("editor.labProject.check.error") };
  if (s.saveState === "saving") return { kind: "saving", text: t("editor.labProject.check.saving") };
  if (s.pending) return { kind: "unsaved", text: t("editor.lab.check.dirty") };
  if (s.checkState === "checking") return { kind: "checking", text: t("editor.labProject.check.checking") };
  if (issues.length) return { kind: "issues", text: issues.some((i) => i.tone === "bad") ? t("editor.labProject.check.errors", { count: issues.length }) : t("editor.labProject.check.tasks", { count: issues.length }) };
  if (s.checkState === "passed") {
    const tally = tallyOf(s.validation?.tests ?? []);
    return { kind: "passed", text: t("editor.labProject.check.passed", { tests: testsSummary(t, tally.total, tally.visible) }) };
  }
  if (s.checkState === "unsaved") return { kind: "unsaved", text: t("editor.labProject.check.unsaved") };
  return { kind: "none", text: t("editor.labProject.check.none") };
}

/** Why the release button sleeps, said in its tooltip. */
export function releaseBlock(s: LabProjectSession, kind: CheckKind, issues: Issue[], t: T): string | null {
  if (s.live && !s.changedSinceRelease) return t("editor.lab.release.block.same", { version: s.live.version });
  if (kind === "saving" || kind === "checking") return t("editor.lab.release.block.waiting");
  if (kind === "error") return t("editor.lab.release.block.unsaved");
  if (kind === "unsaved") return t("editor.lab.release.block.notChecked");
  if (issues.length) return t(issues.some((i) => i.tone === "bad") ? "editor.lab.release.block.fixErrors" : "editor.lab.release.block.fixTasks", { count: issues.length });
  if (!s.canRelease) return t("editor.lab.release.block.notChecked");
  return null;
}

export const isBlank = (c: LabProjectContent) => c.files.length === 0;

export { kb, lineCount };
export const seconds = (sec: number) => `${sec.toLocaleString(localeOf())} s`;
export const MAX_FILES = 100;

/** The solution's result per test file, for the mark beside the file in the tree; null until a check has run. */
export type FileResults = Record<string, { passed: number; total: number }>;

export function resultsOf(tests: CheckTest[]): FileResults | null {
  if (!tests.length || tests.some((t) => t.solution === null)) return null;
  const out: FileResults = {};
  for (const t of tests) {
    const r = (out[t.file] ??= { passed: 0, total: 0 });
    r.total += 1;
    if (t.solution === "PASSED") r.passed += 1;
  }
  return out;
}

export const dirOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
export const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);

/** "books copy.js", then "books copy 2.js": a path no file has. */
export function copyPath(path: string, files: LabDraftFile[]): string {
  const dir = dirOf(path);
  const base = baseOf(path);
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : "";
  for (let n = 1; ; n++) {
    const candidate = join(dir, `${stem} copy${n > 1 ? ` ${n}` : ""}${ext}`);
    if (!files.some((f) => f.path === candidate)) return candidate;
  }
}

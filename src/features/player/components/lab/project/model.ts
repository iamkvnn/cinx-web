import type { CodeLanguage } from "@/shared/ui/CodeEditor";
import type { LabProjectAttempt, LabProjectFile, LabTestRef, LabTestResult, LabTestStatus } from "@/shared/types/lab-project";
import type { LabCaseStatus } from "@/shared/types/lab";

/** A file of the lab, or one the learner made. */
export interface ProjectFile {
  path: string;
  role: LabProjectFile["role"];
  own: boolean;
}

export const isEditable = (f: ProjectFile) => f.role === "EDITABLE";

export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const dirName = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

export function languageOfPath(path: string): CodeLanguage {
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  switch (ext) {
    case "js": case "mjs": case "cjs": case "json": return "javascript";
    case "jsx": return "jsx";
    case "ts": return "typescript";
    case "tsx": return "tsx";
    case "py": return "python";
    case "java": return "java";
    case "sql": return "sql";
    default: return "plain";
  }
}

export interface TreeNode {
  name: string;
  path: string;
  file: ProjectFile | null;
  children: TreeNode[];
}

/** Folders first, then files, each by name. */
export function buildTree(files: ProjectFile[], dirs: string[] = []): TreeNode[] {
  const root: TreeNode = { name: "", path: "", file: null, children: [] };
  const add = (path: string, f: ProjectFile | null) => {
    let at = root;
    const parts = path.split("/");
    parts.forEach((part, i) => {
      const here = parts.slice(0, i + 1).join("/");
      const isFile = f !== null && i === parts.length - 1;
      let next = at.children.find((c) => c.name === part && (c.file !== null) === isFile);
      if (!next) {
        next = { name: part, path: here, file: isFile ? f : null, children: [] };
        at.children.push(next);
      }
      at = next;
    });
  };
  for (const f of files) add(f.path, f);
  for (const d of dirs) add(d, null);
  const order = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => (a.file === null) === (b.file === null) ? a.name.localeCompare(b.name) : a.file === null ? -1 : 1);
    nodes.forEach((n) => order(n.children));
  };
  order(root.children);
  return root.children;
}

export type PathProblem = "empty" | "path" | "chars" | "long" | "ext" | "exists" | "conflict" | "limit";

export interface PathOptions {
  /** A folder: no extension is needed. */
  dir?: boolean;
  /** A path being renamed: it does not clash with itself. */
  ignore?: string;
}

const EXT = /\.(js|mjs|cjs|jsx|ts|tsx|json|css|html|md|txt|py|java|sql)$/i;

/** Why a learner's new file path is refused, or null. */
export function checkNewPath(raw: string, existing: string[], ownCount: number, maxOwn: number, opts: PathOptions = {}): PathProblem | null {
  const path = raw.trim();
  if (!path) return "empty";
  if (path.startsWith("/") || path.endsWith("/") || path.includes("..") || path.includes("//") || path.includes("\\")) return "path";
  if (!/^[A-Za-z0-9._\-/]+$/.test(path)) return "chars";
  if (path.length > 100) return "long";
  if (!opts.dir && !EXT.test(path)) return "ext";
  const lower = existing.filter((p) => p !== opts.ignore).map((p) => p.toLowerCase());
  if (lower.includes(path.toLowerCase())) return "exists";
  const parts = path.split("/");
  if (parts.some((_, i) => i < parts.length - 1 && lower.includes(parts.slice(0, i + 1).join("/").toLowerCase())) || lower.some((p) => p.startsWith(`${path.toLowerCase()}/`))) return "conflict";
  if (!opts.dir && !opts.ignore && ownCount >= maxOwn) return "limit";
  return null;
}

/** A test's verdict as the phase A dot draws it. */
export function dotOf(status: LabTestStatus | null): LabCaseStatus | "pending" {
  switch (status) {
    case "PASSED": return "PASSED";
    case "FAILED": return "WRONG_ANSWER";
    case "ERROR": return "RUNTIME_ERROR";
    case "TIME_LIMIT": return "TIME_LIMIT";
    default: return "pending";
  }
}

export interface TestRow {
  id: string;
  name: string;
  status: LabTestStatus | null;
  timeMs: number | null;
  message: string | null;
}

export interface TestGroup {
  file: string;
  rows: TestRow[];
  passed: number;
  failed: number;
  /** Every test of the file has a verdict. */
  settled: boolean;
}

/** The visible tests by file, in the order the lab lists them; a test without a result yet has no status. */
export function groupTests(refs: LabTestRef[], results: LabTestResult[] | undefined): TestGroup[] {
  const byId = new Map((results ?? []).map((r) => [r.testId, r]));
  const files: string[] = [];
  for (const r of refs) if (!files.includes(r.file)) files.push(r.file);
  return files.map((file) => {
    const rows = refs.filter((r) => r.file === file).map((r): TestRow => {
      const res = byId.get(r.id);
      return { id: r.id, name: r.name, status: res?.status ?? null, timeMs: res?.timeMs ?? null, message: res?.message ?? null };
    });
    const passed = rows.filter((r) => r.status === "PASSED").length;
    const settled = rows.every((r) => r.status !== null);
    return { file, rows, passed, failed: rows.filter((r) => r.status !== null && r.status !== "PASSED").length, settled };
  });
}

export const isSettled = (a: Pick<LabProjectAttempt, "status"> | null | undefined) => a?.status === "DONE" || a?.status === "ERROR";

export interface LogStep {
  /** The command that started the step, without "$ ". */
  command: string;
  lines: string[];
  failed: boolean;
}

/** The build log as the steps the runner went through: each `$ command` line opens one. */
export function logSteps(log: string): LogStep[] {
  const steps: LogStep[] = [];
  for (const line of log.split("\n")) {
    if (line.startsWith("$ ")) steps.push({ command: line.slice(2), lines: [], failed: false });
    else if (steps.length) steps[steps.length - 1].lines.push(line);
    else steps.push({ command: "", lines: [line], failed: false });
  }
  for (const s of steps) s.failed = s.lines.some((l) => /\bFAIL\b|\bError\b|failed|SyntaxError/.test(l));
  return steps;
}

/** Files the build log blames (`/workspace/src/routes/books.js:15:92`), so the tree can mark them. */
export function blamedFiles(log: string | null): string[] {
  if (!log) return [];
  return [...new Set([...log.matchAll(/\/workspace\/([\w./-]+?):\d+/g)].map((m) => m[1]))];
}

/** The line a build log points at in a file, when it does. */
export function blamedLine(log: string | null, path: string): number | null {
  const hit = log?.match(new RegExp(`/workspace/${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:(\\d+)`));
  return hit ? Number(hit[1]) : null;
}

export const roleKey = (f: ProjectFile) => (f.own ? "OWN" : f.role);

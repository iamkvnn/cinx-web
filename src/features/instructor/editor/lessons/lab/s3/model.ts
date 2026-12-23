import { useState } from "react";
import type { TFunction } from "i18next";
import { localeOf } from "@/shared/i18n";
import { kb, lineCount } from "@/shared/lib/lab-format";
import type { CodeLanguage } from "@/shared/ui/CodeEditor";
import { checkInput, exampleOf, parseValue, type LabInputIssue, type LabParam } from "@/shared/lib/lab-values";
import type { LabCaseStatus, LabDraftCase, LabRuntime, LabRuntimeId, LabSignature } from "@/shared/types/lab";
import { serverDate } from "@/shared/lib/server-date";
import { newCaseId, type LabContent } from "../lab-model";
import type { LabStudioSession } from "../use-lab-studio";
import { useWide as useSharedWide } from "@/shared/lib/use-wide";

export type T = TFunction<"studio">;

export const RUNTIME_SHORT: Record<LabRuntimeId, string> = {
  "python-3.12": "Python",
  "node-22-js": "JavaScript",
  "node-22-ts": "TypeScript",
  "java-21": "Java",
  "cpp-gcc14": "C++",
  "postgres-16": "SQL",
};

const CODE_LANGUAGE: Record<LabRuntimeId, CodeLanguage> = {
  "python-3.12": "python",
  "node-22-js": "javascript",
  "node-22-ts": "typescript",
  "java-21": "java",
  "cpp-gcc14": "cpp",
  "postgres-16": "sql",
};
export const codeLanguageOf = (id: LabRuntimeId) => CODE_LANGUAGE[id];

/** The runtime's catalog row, or a stand-in while the catalog loads. */
export const runtimeOf = (runtimes: LabRuntime[], id: LabRuntimeId): LabRuntime =>
  runtimes.find((r) => r.id === id) ?? { id, label: RUNTIME_SHORT[id], language: id, fileName: "solution", timeFactor: 1, functionMode: id !== "postgres-16" };

/** What a new language starts from before the author writes its solution. */
export const STARTER: Partial<Record<LabRuntimeId, string>> = {
  "python-3.12": "import sys\n\ndef main():\n    data = sys.stdin.read().split()\n    # TODO\n\nmain()\n",
  "node-22-js": 'const lines = require("fs").readFileSync(0, "utf8").trim().split("\\n");\n\n// TODO\n',
  "node-22-ts": 'import { readFileSync } from "fs";\n\nconst lines = readFileSync(0, "utf8").trim().split("\\n");\n\n// TODO\n',
  "java-21": "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        // TODO\n    }\n}\n",
  "cpp-gcc14": "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // TODO\n    return 0;\n}\n",
  "postgres-16": "-- TODO\nSELECT 1;\n",
};

const COMMENT: Record<LabRuntimeId, string> = { "python-3.12": "#", "node-22-js": "//", "node-22-ts": "//", "java-21": "//", "cpp-gcc14": "//", "postgres-16": "--" };
export const markerOf = (id: LabRuntimeId) => ({ begin: `${COMMENT[id]} BEGIN SOLUTION`, end: `${COMMENT[id]} END SOLUTION` });

/** How many lines sit between the solution markers (they become a TODO for the learner); null without markers. */
export function markedLines(code: string, id: LabRuntimeId): number | null {
  const { begin, end } = markerOf(id);
  const lines = code.split("\n");
  const a = lines.findIndex((l) => l.trim() === begin);
  const b = lines.findIndex((l, i) => i > a && l.trim() === end);
  return a < 0 || b < 0 ? null : b - a - 1;
}

/** The empty function learners start from, filled like the server's {@code LabStarters.function}; null without a template. */
export function functionStub(sig: LabSignature, rt: LabRuntime): string | null {
  const types = rt.types ?? {};
  if (!rt.stub || !Object.keys(types).length) return null;
  const spell = (type: string, parameter: boolean) => {
    const depth = type.endsWith("[][]") ? 2 : type.endsWith("[]") ? 1 : 0;
    const base = type.replaceAll("[]", "");
    let out = types[base] ?? base;
    for (let d = 0; d < depth; d++) out = (types.list ?? "{t}[]").replace("{t}", out);
    return parameter && rt.byReference?.includes(depth ? "list" : base) ? `${out}&` : out;
  };
  const nameFirst = rt.language === "python" || rt.language === "typescript";
  const fill: Record<string, string> = {
    "{fn}": sig.functionName,
    "{paramDocs}": sig.params.map((p) => ` * @param {${spell(p.type, true)}} ${p.name}`).join("\n"),
    "{params}": sig.params.map((p) => (nameFirst ? `${p.name}: ${spell(p.type, true)}` : `${spell(p.type, true)} ${p.name}`)).join(", "),
    "{names}": sig.params.map((p) => p.name).join(", "),
    "{ret}": spell(sig.returnType, false),
  };
  return Object.entries(fill).reduce((text, [key, value]) => text.replaceAll(key, () => value), rt.stub);
}

/** What a language shows before the author types: the function in FUNCTION mode, else the program skeleton. */
export const templateOf = (c: LabContent, rt: LabRuntime): string =>
  (c.mode === "FUNCTION" ? functionStub(c.signature ?? DEFAULT_SIGNATURE, rt) : null) ?? STARTER[rt.id] ?? "";

export const hasSolution = (l: { solutionCode: string | null }) => l.solutionCode !== null && l.solutionCode.trim() !== "";
export const referenceOf = (c: LabContent) => c.languages.find((l) => l.runtimeId === c.referenceRuntimeId && hasSolution(l)) ?? c.languages.find(hasSolution) ?? null;

/** A lab nothing has been written into yet: the workspace opens on the CozX start. */
export const isBlank = (c: LabContent) => !c.statement.trim() && !c.languages.some(hasSolution) && c.cases.length === 0;

/** Where a jump from the check's list lands. */
export type Target = { kind: "statement" } | { kind: "solution"; runtimeId: LabRuntimeId; view: CodeView } | { kind: "case"; caseId: string } | { kind: "cases" };
export type CodeView = "solution" | "starter";

export interface Issue {
  key: string;
  text: string;
  tone: "bad" | "warn";
  status?: LabCaseStatus;
  target: Target | null;
}

const verb = (t: T, status: LabCaseStatus) => t(`editor.lab.verb.${status}`);
export const statusLabel = (t: T, status: LabCaseStatus) => t(`editor.lab.status.${status}`);

/** "10 test · 3 test mẫu, 7 test ẩn" */
export const casesSummary = (t: T, total: number, visible: number) =>
  t("editor.lab.count.summary", { total: t("editor.lab.count.tests", { count: total }), visible: t("editor.lab.count.sample", { count: visible }), hidden: t("editor.lab.count.hidden", { count: total - visible }) });

/** What stands between the draft and a release, in plain words, each with the place that fixes it: the check's failures first. */
export function issuesOf(s: LabStudioSession, t: T): Issue[] {
  const c = s.content;
  if (!c) return [];
  const out: Issue[] = [];
  const n = (id: string) => c.cases.findIndex((k) => k.id === id) + 1;
  if (s.checkState === "failed" && s.validation) {
    for (const l of s.validation.languages) {
      const name = RUNTIME_SHORT[l.runtimeId];
      for (const f of l.solution?.failures ?? []) {
        if (!n(f.caseId)) continue;
        out.push({ key: `${l.runtimeId}-${f.caseId}`, tone: "bad", status: f.status, text: t("editor.lab.issue.solutionFailed", { language: name, verb: verb(t, f.status), n: n(f.caseId) }), target: { kind: "case", caseId: f.caseId } });
      }
      if (l.solution?.compileOutput) {
        out.push({ key: `${l.runtimeId}-compile`, tone: "bad", status: "RUNTIME_ERROR", text: t("editor.lab.issue.compile", { language: name }), target: { kind: "solution", runtimeId: l.runtimeId, view: "solution" } });
      }
      if (l.starter && !l.starter.ok && l.starter.total > 0) {
        out.push({ key: `${l.runtimeId}-starter`, tone: "bad", status: "WRONG_ANSWER", text: t("editor.lab.issue.starter", { language: name }), target: { kind: "solution", runtimeId: l.runtimeId, view: "starter" } });
      }
    }
  }
  if (s.checkState === "failed" && s.validation) {
    for (const i of s.validation.issues) {
      const name = i.runtimeId ? RUNTIME_SHORT[i.runtimeId] : "";
      if (i.code === "REFERENCE_COMPILE_ERROR") out.push({ key: `ref-compile-${i.runtimeId}`, tone: "bad", text: t("editor.lab.issue.refCompile", { language: name }), target: i.runtimeId ? { kind: "solution", runtimeId: i.runtimeId, view: "solution" } : null });
      if (i.code === "REFERENCE_FAILED") out.push({ key: `ref-failed-${i.runtimeId}-${i.caseId}`, tone: "bad", status: i.caseStatus ?? "RUNTIME_ERROR", text: i.caseId && n(i.caseId) ? t("editor.lab.issue.refFailedAt", { language: name, verb: verb(t, i.caseStatus ?? "RUNTIME_ERROR"), n: n(i.caseId) }) : t("editor.lab.issue.refFailed", { language: name }), target: i.caseId && n(i.caseId) ? { kind: "case", caseId: i.caseId } : null });
      if (i.code === "RUNNER_ERROR") out.push({ key: `runner-${i.runtimeId}-${i.caseId}`, tone: "warn", text: t("editor.lab.issue.runner"), target: null });
    }
  }
  // what the server refused in the last save, on the row or language it names
  for (const f of s.fieldErrors) {
    const row = f.caseId ? n(f.caseId) : 0;
    if (row) out.push({ key: `field-${f.field}`, tone: "bad", text: t("editor.lab.issue.caseLine", { n: row, message: f.message }), target: { kind: "case", caseId: f.caseId! } });
    else if (f.runtimeId) out.push({ key: `field-${f.field}`, tone: "bad", text: t("editor.lab.issue.labelLine", { label: RUNTIME_SHORT[f.runtimeId], message: f.message }), target: { kind: "solution", runtimeId: f.runtimeId, view: "solution" } });
    else out.push({ key: `field-${f.field}`, tone: "bad", text: t("editor.lab.issue.labelLine", { label: f.field, message: f.message }), target: f.field.startsWith("signature") && c.languages[0] ? { kind: "solution", runtimeId: c.languages[0].runtimeId, view: "solution" } : null });
  }
  for (const p of s.problems) {
    if (p.code === "STATEMENT_EMPTY") out.push({ key: p.code, tone: "warn", text: t("editor.lab.issue.statementEmpty"), target: { kind: "statement" } });
    if (p.code === "NO_LANGUAGE") out.push({ key: p.code, tone: "warn", text: t("editor.lab.issue.noLanguage"), target: null });
    if (p.code === "NO_SOLUTION") out.push({ key: p.code, tone: "warn", text: t("editor.lab.issue.noSolution"), target: c.languages[0] ? { kind: "solution", runtimeId: c.languages[0].runtimeId, view: "solution" } : null });
    if (p.code === "NO_VISIBLE_CASE") out.push({ key: p.code, tone: "warn", text: t("editor.lab.issue.noVisible"), target: { kind: "cases" } });
    if (p.code === "NO_HIDDEN_CASE") out.push({ key: p.code, tone: "warn", text: t("editor.lab.issue.noHidden"), target: { kind: "cases" } });
    if (p.code === "EXPECTED_EMPTY") {
      const first = p.caseIds[0];
      out.push({ key: p.code, tone: "warn", text: p.caseIds.length === 1 ? t("editor.lab.issue.expectedOne", { n: n(first) }) : t("editor.lab.issue.expectedMany", { count: p.caseIds.length }), target: { kind: "case", caseId: first } });
    }
  }
  if (c.mode === "FUNCTION") {
    const sig = signatureErrors(c.signature, t);
    if (sig.length) out.push({ key: "SIGNATURE", tone: "warn", text: c.signature ? t("editor.lab.issue.signature", { error: sig[0] }) : t("editor.lab.issue.noSignature"), target: c.languages[0] ? { kind: "solution", runtimeId: c.languages[0].runtimeId, view: "solution" } : null });
    else {
      const wrong = c.cases.filter((k) => caseIssues(c, k, t).length);
      if (wrong.length === 1) out.push({ key: "INPUT", tone: "warn", text: t("editor.lab.issue.caseLine", { n: n(wrong[0].id), message: caseIssues(c, wrong[0], t)[0] }), target: { kind: "case", caseId: wrong[0].id } });
      else if (wrong.length) out.push({ key: "INPUT", tone: "warn", text: t("editor.lab.issue.badValues", { count: wrong.length }), target: { kind: "case", caseId: wrong[0].id } });
    }
  }
  return out;
}

export type CheckKind = "error" | "saving" | "checking" | "issues" | "passed" | "none" | "unsaved";

/** The one status the header chip shows: saving, checking, what is wrong, or checked. */
export function checkOf(s: LabStudioSession, pending: boolean, issues: Issue[], t: T): { kind: CheckKind; text: string } {
  const c = s.content;
  if (s.saveState === "error" || s.saveState === "conflict") return { kind: "error", text: t("editor.lab.check.error") };
  if (s.saveState === "saving") return { kind: "saving", text: t("editor.lab.check.saving") };
  if (pending) return { kind: "unsaved", text: t("editor.lab.check.dirty") };
  if (s.checkState === "checking") return { kind: "checking", text: t("editor.lab.check.checking") };
  if (issues.length) return { kind: "issues", text: issues.some((i) => i.tone === "bad") ? t("editor.lab.check.errors", { count: issues.length }) : t("editor.lab.check.tasks", { count: issues.length }) };
  if (s.checkState === "passed" && c) return { kind: "passed", text: t("editor.lab.check.passed", { languages: t("editor.lab.count.languages", { count: c.languages.length }), cases: t("editor.lab.count.tests", { count: c.cases.length }) }) };
  if (s.checkState === "unsaved") return { kind: "unsaved", text: t("editor.lab.check.unsaved") };
  return { kind: "none", text: t("editor.lab.check.none") };
}

/** Why the release button sleeps, said in its tooltip. */
export function releaseBlock(s: LabStudioSession, kind: CheckKind, issues: Issue[], t: T): string | null {
  if (s.live && !s.changedSinceRelease) return t("editor.lab.release.block.same", { version: s.live.version });
  if (kind === "saving" || kind === "checking") return t("editor.lab.release.block.waiting");
  if (kind === "error") return t("editor.lab.release.block.unsaved");
  if (issues.length) return t(issues.some((i) => i.tone === "bad") ? "editor.lab.release.block.fixErrors" : "editor.lab.release.block.fixTasks", { count: issues.length });
  if (!s.canRelease) return t("editor.lab.release.block.notChecked");
  return null;
}

/** The verdict of one test case across every language with a solution, for its row's dot. */
export function verdictOf(s: LabStudioSession, caseId: string): { status: LabCaseStatus | "pending"; who: string } | null {
  if (s.checkState === "checking") return { status: "pending", who: "" };
  if ((s.checkState !== "passed" && s.checkState !== "failed") || !s.validation) return null;
  for (const l of s.validation.languages) {
    const f = l.solution?.failures.find((x) => x.caseId === caseId);
    if (f) return { status: f.status, who: RUNTIME_SHORT[l.runtimeId] };
  }
  return s.validation.languages.some((l) => l.hasSolution && l.solution) ? { status: "PASSED", who: "" } : null;
}

/**
 * The draft as the last save left it. A save changes `contentHash`; until the next one, any difference from that
 * baseline is unsaved. Also reports which expected outputs the last save filled, so the table can play them in.
 */
export function useSaved(s: LabStudioSession) {
  const c = s.content;
  const json = c ? JSON.stringify(c) : null;
  const [base, setBase] = useState({ hash: s.contentHash, json, c, tick: 0, filled: [] as string[] });
  let cur = base;
  if (base.hash !== s.contentHash) {
    // render-time adjustment: the baseline moves with the save, no effect
    const filled = base.c && c ? c.cases.filter((k) => !k.expectedLocked && k.expected && base.c!.cases.find((x) => x.id === k.id)?.expected !== k.expected).map((k) => k.id) : [];
    cur = { hash: s.contentHash, json, c, tick: base.tick + 1, filled };
    setBase(cur);
  }
  return {
    pending: json !== null && cur.json !== null && json !== cur.json,
    savedInput: (id: string) => cur.c?.cases.find((k) => k.id === id)?.input,
    fill: { tick: cur.tick, ids: cur.filled },
  };
}

const WIDE = "(min-width: 48rem)";
/** From md the workspace writes; below it, it shows the lab's state only. */
export const useWide = () => useSharedWide(WIDE);

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A motion token's length in ms, read from the theme so WAAPI plays what the CSS would. */
export function tokenMs(name: "fast" | "base" | "slow") {
  const v = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--duration-${name}`));
  return Number.isFinite(v) ? v : name === "fast" ? 120 : name === "base" ? 180 : 320;
}

/** "12 ngày trước", "6 phút trước", "vừa xong"; the exact time goes in a tooltip. */
export function ago(iso: string, now: number, t: T) {
  const at = serverDate(iso);
  const min = Math.round(Math.max(0, now - at.getTime()) / 60000);
  const exact = at.toLocaleString(localeOf(), { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
  const rel = min < 1 ? t("editor.lab.versions.ago.now") : min < 60 ? t("editor.lab.versions.ago.minutes", { count: min }) : min < 1440 ? t("editor.lab.versions.ago.hours", { count: Math.round(min / 60) }) : min < 2880 ? t("editor.lab.versions.ago.yesterday") : min < 10080 ? t("editor.lab.versions.ago.days", { count: Math.round(min / 1440) }) : at.toLocaleDateString(localeOf(), { day: "2-digit", month: "2-digit", year: "numeric" });
  return { rel, exact };
}

/** "2 s", "1,5 s" */
export const seconds = (ms: number) => `${(ms / 1000).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} s`;
export { kb, lineCount };
export const overLimit = (text: string) => new Blob([text]).size > 64 * 1024;

export const isTyping = (target: EventTarget) => Boolean((target as HTMLElement).closest("input, textarea, select, [contenteditable=true]"));
export const inCode = (target: EventTarget) => Boolean((target as HTMLElement).closest(".cm-editor"));

/** A short stable key for a text, so a read-only editor remounts when the server derives new text for it. */
export function textKey(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.codePointAt(i)!) | 0;
  return (h >>> 0).toString(36);
}

export const MAX_CASES = 50;

/** A new test case: no name (the table numbers them), the first three shown to learners. */
export const newCase = (index: number, input = "", expected: string | null = null): LabDraftCase => ({
  id: newCaseId(), name: "", input, expected: expected ?? "", visible: index < 3, weight: 1, expectedLocked: expected !== null || undefined,
});

/** Brings an element fully into the workspace's one scroller by hand; scrollIntoView would also move the clipped dialog. */
export function keepInView(el: HTMLElement) {
  const box = el.closest<HTMLElement>("[data-s3-scroller]");
  if (!box) return;
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  if (r.top < b.top) box.scrollTop -= b.top - r.top + 12;
  else if (r.bottom > b.bottom) box.scrollTop += Math.min(r.bottom - b.bottom + 12, r.top - b.top - 12);
}

// ---------- FUNCTION mode: the signature and the values of a test case ----------

/** What a lab switched to function mode starts from. */
export const DEFAULT_SIGNATURE: LabSignature = { functionName: "solve", params: [{ name: "nums", type: "int[]" }], returnType: "int" };

export const isIdent = (s: string) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);

/** What is wrong with a signature, in the author's words; empty when it is usable. */
export function signatureErrors(s: LabSignature | null, t: T): string[] {
  if (!s) return [t("editor.lab.signature.error.none")];
  const out: string[] = [];
  if (!isIdent(s.functionName)) out.push(t("editor.lab.signature.error.name"));
  if (!s.params.length) out.push(t("editor.lab.signature.error.noParams"));
  s.params.forEach((p, i) => {
    if (!isIdent(p.name)) out.push(t("editor.lab.signature.error.paramName", { n: i + 1 }));
    else if (s.params.findIndex((x) => x.name === p.name) !== i) out.push(t("editor.lab.signature.error.duplicate", { name: p.name }));
  });
  return out;
}

/** "Dòng 2 (k): cần số nguyên (int)": one problem of an input text, by line and parameter. */
export function lineIssue(i: LabInputIssue, t: T) {
  const msg = i.param && i.message.startsWith(`${i.param}: `) ? i.message.slice(i.param.length + 2) : i.message;
  return i.param && !i.missing ? t("editor.lab.issue.line", { line: i.line, param: i.param, message: msg }) : t("editor.lab.issue.lineOnly", { line: i.line, message: msg });
}

/** The problems of one test case in function mode: its input against the parameters, a typed expected against the return type. */
export function caseIssues(c: LabContent, k: LabDraftCase, t: T): string[] {
  if (c.mode !== "FUNCTION" || !c.signature) return [];
  const out = checkInput(k.input, c.signature.params).map((i) => lineIssue(i, t));
  if (k.expectedLocked && k.expected.trim()) {
    const r = parseValue(k.expected, c.signature.returnType);
    if (!r.ok) out.push(t("editor.lab.cases.expectedError", { error: r.error }));
  }
  return out;
}

/** The input's lines one per parameter, empty where missing; the field editor writes them back joined by newlines. */
export const valuesOf = (input: string, params: LabParam[]) => {
  const lines = input.split("\n");
  return params.map((_, i) => lines[i] ?? "");
};

/** A test case written as text for this signature: one example per parameter line, then `===` and an example result. */
export const exampleCase = (s: LabSignature) => `${s.params.map((p) => exampleOf(p.type)).join("\n")}\n===\n${exampleOf(s.returnType)}`;

/** "topBooks(codes, k)" */
export const callOf = (s: LabSignature) => `${s.functionName}(${s.params.map((p) => p.name).join(", ")})`;

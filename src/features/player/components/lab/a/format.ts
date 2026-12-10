import { CircleCheck, CircleX, FileWarning, MemoryStick, Timer, TriangleAlert, type LucideIcon } from "lucide-react";
import type { LabAttempt, LabCaseStatus, LabComparator, LabMode, LabView } from "@/shared/types/lab";
import { checkInput } from "@/shared/lib/lab-values";
import { serverDate } from "@/shared/lib/server-date";
import i18n, { localeOf } from "@/shared/i18n";
import type { TFunction } from "i18next";

/** "7,0" — scores read on a 0–10 scale with one decimal. */
export const score1 = (n: number) => n.toLocaleString(localeOf(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "7", "7,5": a score in the current language, no trailing ",0". */
export const short = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString(localeOf(), { maximumFractionDigits: 1 }));

/** "41 ms", "1,2 s" */
export const ms = (n: number) => (n < 1000 ? `${n} ms` : `${(n / 1000).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} s`);

/** "9,2 MB" from kilobytes. */
export const mb = (kb: number) => `${(kb / 1024).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} MB`;

/** "0,7 s" for a stage of the run pipeline. */
export const secs = (n: number) => `${(n / 1000).toLocaleString(localeOf(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

/** Relative under 7 days ("19 phút trước"), else the date; `exact` goes in a tooltip. */
export function when(t: TFunction<"player">, iso: string, now: number) {
  const at = serverDate(iso);
  const diff = Math.max(0, now - at.getTime());
  const min = Math.round(diff / 60000);
  const exact = at.toLocaleString(localeOf(), { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
  let rel: string;
  if (min < 1) rel = t("lab.time.now");
  else if (min < 60) rel = t("lab.time.minutes", { count: min });
  else if (min < 24 * 60) rel = t("lab.time.hours", { count: Math.round(min / 60) });
  else if (min < 48 * 60) rel = t("lab.time.yesterday");
  else if (min < 7 * 24 * 60) rel = t("lab.time.days", { count: Math.round(min / 1440) });
  else rel = at.toLocaleDateString(localeOf(), { day: "2-digit", month: "2-digit", year: "numeric" });
  return { rel, exact };
}

export interface StatusLook {
  icon: LucideIcon;
  /** icon and fill colour */
  tone: string;
  /** tinted cell */
  cell: string;
  /** text on a tint */
  text: string;
}

export const STATUS: Record<LabCaseStatus, StatusLook> = {
  PASSED: { icon: CircleCheck, tone: "text-ok", cell: "bg-ok-subtle text-ok-strong", text: "text-ok-strong" },
  WRONG_ANSWER: { icon: CircleX, tone: "text-bad", cell: "bg-bad-subtle text-bad-strong", text: "text-bad-strong" },
  TIME_LIMIT: { icon: Timer, tone: "text-warn", cell: "bg-warn-subtle text-warn-strong", text: "text-warn-strong" },
  MEMORY_LIMIT: { icon: MemoryStick, tone: "text-warn", cell: "bg-warn-subtle text-warn-strong", text: "text-warn-strong" },
  RUNTIME_ERROR: { icon: TriangleAlert, tone: "text-bad", cell: "bg-bad-subtle text-bad-strong", text: "text-bad-strong" },
  OUTPUT_LIMIT: { icon: FileWarning, tone: "text-warn", cell: "bg-warn-subtle text-warn-strong", text: "text-warn-strong" },
};

/** The verdict's name in the current language. */
export const statusLabel = (t: TFunction<"player">, status: LabCaseStatus) => t(`lab.status.${status}`);

/** How a lab compares answers, worded for what the learner hands in: a return value in FUNCTION mode, printed text otherwise. */
export function compareOf(t: TFunction<"player">, view: { mode: LabMode; comparator: LabComparator }) {
  if (view.mode === "FUNCTION" && view.comparator !== "FLOAT") return { short: t("lab.compare.VALUE.short"), long: t("lab.compare.VALUE.long") };
  if (view.mode === "FUNCTION") return { short: t("lab.compare.FLOAT.short"), long: t("lab.compare.FLOAT_RETURN.long") };
  return { short: t(`lab.compare.${view.comparator}.short`), long: t(`lab.compare.${view.comparator}.long`) };
}

/** The first day of next month, when the monthly runs come back ("01/11", "Nov 1"). */
export function nextMonth(now: number) {
  const d = new Date(now);
  const first = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  if (i18n.language === "en") return first.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `01/${String(first.getMonth() + 1).padStart(2, "0")}`;
}

/** Side-by-side line diff: the two sides line up by index; a line differs when its tokens differ. */
export function lineDiff(expected: string, actual: string) {
  const a = expected.replace(/\s+$/, "").split("\n");
  const b = actual.replace(/\s+$/, "").split("\n");
  const n = Math.max(a.length, b.length);
  const norm = (s: string | undefined) => (s ?? "").trim().split(/\s+/).join(" ");
  return Array.from({ length: n }, (_, i) => ({ expected: a[i], actual: b[i], same: a[i] !== undefined && b[i] !== undefined && norm(a[i]) === norm(b[i]) }));
}

/**
 * What "Hỏi CozX" attaches about an attempt (a lab_excerpt of source check): the compile output, or each visible case that
 * failed with what was expected and what came out. Hidden cases are never in an attempt the learner holds.
 */
export function excerptOf(t: TFunction<"player">, a: LabAttempt) {
  if (a.outcome === "COMPILE_ERROR") return a.compileOutput ?? "";
  return a.cases.filter((c) => c.status !== "PASSED").map((c) => [
    `${c.name ?? t("lab.ask.failedCase", { n: a.cases.indexOf(c) + 1, status: "" }).trim()} · ${statusLabel(t, c.status)}`,
    c.expected !== undefined ? `expected: ${c.expected}` : null,
    c.stdout !== undefined ? `actual: ${c.stdout}` : null,
    c.stderr ? `stderr: ${c.stderr}` : null,
  ].filter(Boolean).join("\n")).join("\n\n");
}

/** FUNCTION mode: whether the custom input holds one valid literal per parameter. PROGRAM mode: whether it holds anything. */
export function customReady(view: LabView, custom: string) {
  if (view.mode === "FUNCTION" && view.signature) return checkInput(custom, view.signature.params).length === 0;
  return custom.trim() !== "";
}

export interface Piece {
  text: string;
  differs: boolean;
}

export interface ValueDiff {
  same: boolean;
  /** Both sides are arrays: their top-level elements, each marked when it differs from the other side's. */
  want: Piece[] | null;
  got: Piece[] | null;
  /** How many top-level elements differ, arrays only. */
  differing: number;
}

function parse(text: string): { ok: true; v: unknown } | { ok: false } {
  try { return { ok: true, v: JSON.parse(text) }; } catch { return { ok: false }; }
}

const norm = (s: string) => s.trim().split(/\s+/).join(" ");

/** Compares the expected value with the returned one; arrays are compared element by element. */
export function valueDiff(expected: string, actual: string | undefined): ValueDiff {
  if (actual === undefined) return { same: false, want: null, got: null, differing: 0 };
  const a = parse(expected.trim());
  const b = parse(actual.trim());
  if (a.ok && b.ok && Array.isArray(a.v) && Array.isArray(b.v)) {
    const A = a.v.map((x) => JSON.stringify(x));
    const B = b.v.map((x) => JSON.stringify(x));
    const want = A.map((t, i) => ({ text: t, differs: t !== B[i] }));
    const got = B.map((t, i) => ({ text: t, differs: t !== A[i] }));
    const differing = Math.max(want.filter((p) => p.differs).length, got.filter((p) => p.differs).length);
    return { same: differing === 0 && A.length === B.length, want, got, differing };
  }
  const same = a.ok && b.ok ? JSON.stringify(a.v) === JSON.stringify(b.v) : norm(expected) === norm(actual);
  return { same, want: null, got: null, differing: 0 };
}

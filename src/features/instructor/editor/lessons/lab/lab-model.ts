import type { LabContent } from "@/shared/api/endpoints/lab-api";
import type { LabValidation } from "@/shared/types/lab";

export type { LabContent };

/** Which kind of lab the lesson has (null before it exists); filled once by the editor and again when a lab is created. */
export const labKindKey = (courseId: string, lessonId: string) => ["studio", "editor", courseId, "lab-kind", lessonId] as const;

export const labAuthoringKeys = {
  lab: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "lab", lessonId] as const,
  runtimes: ["studio", "lab-runtimes"] as const,
};

/** What still stands between this draft and a release. */
export type LabProblem =
  | { code: "STATEMENT_EMPTY" }
  | { code: "NO_LANGUAGE" }
  | { code: "NO_SOLUTION" }
  | { code: "NO_VISIBLE_CASE" }
  | { code: "NO_HIDDEN_CASE" }
  | { code: "EXPECTED_EMPTY"; caseIds: string[] }
  | { code: "NOT_VALIDATED" }
  | { code: "VALIDATION_STALE" }
  | { code: "VALIDATION_FAILED" };

export function problemsOf(d: LabContent, validation: LabValidation | null, contentHash: string | null, dirty: boolean): LabProblem[] {
  const out: LabProblem[] = [];
  if (!d.statement.trim()) out.push({ code: "STATEMENT_EMPTY" });
  if (!d.languages.length) out.push({ code: "NO_LANGUAGE" });
  else if (!d.languages.some((l) => l.solutionCode !== null && l.solutionCode.trim())) out.push({ code: "NO_SOLUTION" });
  if (!d.cases.some((c) => c.visible)) out.push({ code: "NO_VISIBLE_CASE" });
  if (!d.cases.some((c) => !c.visible)) out.push({ code: "NO_HIDDEN_CASE" });
  const empty = d.cases.filter((c) => !c.expected.trim()).map((c) => c.id);
  if (empty.length) out.push({ code: "EXPECTED_EMPTY", caseIds: empty });
  if (!validation) out.push({ code: "NOT_VALIDATED" });
  else if (dirty || validation.contentHash !== contentHash) out.push({ code: "VALIDATION_STALE" });
  else if (validation.status === "FAILED") out.push({ code: "VALIDATION_FAILED" });
  return out;
}

let seq = 0;
/** A new case's id, unique in this session; the server keeps it. */
export const newCaseId = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`;

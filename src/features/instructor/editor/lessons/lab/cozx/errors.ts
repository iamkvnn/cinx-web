import type { LabContent } from "@/shared/api/endpoints/lab-api";
import type { LabValidation } from "@/shared/types/lab";
import type { LabDraftStep, LabEnvironmentValidation } from "@/shared/types/lab-environment";
import type { LabProjectValidation } from "@/shared/types/lab-project";

/** The assistant refuses more than this many characters of errors. */
export const MAX_ERROR_CHARS = 8000;
const PART = 1500;

/** The end of a long log: the failure is there. */
const tail = (text: string | null | undefined) => (text ? (text.length > PART ? `…${text.slice(-PART)}` : text) : "");

const joined = (lines: (string | false | null | undefined)[]) => lines.filter(Boolean).join("\n").slice(0, MAX_ERROR_CHARS);

/** A check the machine could not run says nothing about the lab: there is nothing to fix. */
const broken = (v: { issues: { code: string }[] }) => v.issues.some((i) => i.code === "RUNNER_ERROR");

function caseLabel(c: LabContent, id: string | null) {
  const i = c.cases.findIndex((k) => k.id === id);
  if (i < 0) return "";
  const name = c.cases[i].name ? ` (${c.cases[i].name})` : "";
  return `test ${i + 1}${name}, input: ${tail(c.cases[i].input)}`;
}

/** What the reference solution and the starter did in each language that did not pass. */
function languageLines(c: LabContent, l: LabValidation["languages"][number]) {
  const lines: string[] = [];
  for (const [who, r] of [["solution", l.solution], ["starter", l.starter]] as const) {
    if (!r || r.ok) continue;
    lines.push(`${l.runtimeId} ${who}: passed ${r.passed}/${r.total}`);
    if (r.compileOutput) lines.push(tail(r.compileOutput));
    if (who === "solution") lines.push(...r.failures.slice(0, 5).map((f) => failureLine(c, f)));
  }
  return lines;
}

function failureLine(c: LabContent, f: { status: string; caseId: string | null; stdout?: string | null }) {
  const output = f.stdout ? ` · output: ${tail(f.stdout)}` : "";
  return `${f.status} · ${caseLabel(c, f.caseId)}${output}`;
}

export function codeErrors(c: LabContent, v: LabValidation | null): string {
  if (!v || broken(v)) return "";
  const issues = v.issues.map((i) => [i.code, i.runtimeId, caseLabel(c, i.caseId), i.caseStatus, tail(i.detail)].filter(Boolean).join(" · "));
  return joined([...issues, ...v.languages.flatMap((l) => languageLines(c, l))]);
}

export function projectErrors(v: LabProjectValidation | null): string {
  if (!v || broken(v)) return "";
  return joined([
    ...v.issues.map((i) => [i.code, i.file, v.tests.find((x) => x.id === i.testId)?.name, tail(i.detail)].filter(Boolean).join(" · ")),
    ...v.tests.filter((x) => x.solution !== null && x.solution !== "PASSED").map((x) => `${x.solution} · ${x.file} · ${x.name}${x.message ? `\n${tail(x.message)}` : ""}`),
    v.buildLog ? `build log:\n${tail(v.buildLog)}` : null,
  ]);
}

export function environmentErrors(steps: LabDraftStep[], v: LabEnvironmentValidation | null): string {
  if (!v || broken(v)) return "";
  const nameOf = (id: string | null) => {
    const i = steps.findIndex((x) => x.id === id);
    return i < 0 ? "" : `task ${i + 1} (${steps[i].title})`;
  };
  return joined([
    ...v.issues.map((i) => [i.code, nameOf(i.stepId), tail(i.detail)].filter(Boolean).join(" · ")),
    v.setup && !v.setup.ok ? `setup:\n${tail(v.setup.log)}` : null,
    ...v.steps.flatMap((r) => [
      r.before === true && `${nameOf(r.stepId)}: check passes on a fresh machine\n${tail(r.beforeMessage)}`,
      r.solveOk === false && `${nameOf(r.stepId)}: solve script failed\n${tail(r.solveLog)}`,
      r.after === false && `${nameOf(r.stepId)}: check fails after solving\n${tail(r.afterMessage)}`,
    ]),
  ]);
}

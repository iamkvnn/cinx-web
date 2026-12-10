import type { LabProjectAttempt } from "@/shared/types/lab-project";

/**
 * What "Hỏi CozX" attaches about an attempt (a lab_excerpt of source check): the build log, or each failed test with the
 * message a run shows. A submission carries no message, and never a hidden test.
 */
export function excerptOf(a: LabProjectAttempt) {
  if (a.outcome === "BUILD_ERROR") return a.buildLog ?? "";
  return a.tests.filter((x) => x.status !== "PASSED" && x.status !== "SKIPPED")
    .map((x) => [`${x.file} › ${x.name} · ${x.status}`, x.message].filter(Boolean).join("\n")).join("\n\n");
}

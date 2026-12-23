import { describe, expect, it } from "vitest";
import type { LabProjectValidation } from "@/shared/types/lab-project";
import { MAX_ERROR_CHARS, projectErrors } from "./errors";

const validation = (message: string, count: number): LabProjectValidation => ({
  id: "v", contentHash: "h", status: "FAILED", solutionOutcome: "OK", starterOutcome: "OK", buildLog: null, issues: [], durationMs: null, startedAt: "", finishedAt: null,
  tests: Array.from({ length: count }, (_, i) => ({ id: `t${i}`, file: "a.test.js", name: `n${i}`, hidden: false, solution: "FAILED" as const, starter: null, message })),
});

describe("projectErrors", () => {
  it("names the failing test and stays within the limit", () => {
    expect(projectErrors(validation("boom", 1))).toContain("FAILED · a.test.js · n0\nboom");
    expect(projectErrors(validation("x".repeat(5000), 20)).length).toBe(MAX_ERROR_CHARS);
    expect(projectErrors(null)).toBe("");
  });

  it("has nothing to fix when the check machine failed", () => {
    expect(projectErrors({ ...validation("boom", 1), issues: [{ code: "RUNNER_ERROR", file: null, testId: null, detail: null }] })).toBe("");
  });
});

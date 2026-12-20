import { describe, expect, it } from "vitest";
import type { LabContent } from "./lab-model";
import { problemsOf } from "./lab-model";
import type { LabValidation } from "@/shared/types/lab";

const draft = {
  statement: "Đề bài",
  languages: [{ runtimeId: "python", starterCode: "", solutionCode: "print(1)" }],
  cases: [
    { id: "c1", name: "", input: "", expected: "1", visible: true, weight: 1 },
    { id: "c2", name: "", input: "2", expected: "2", visible: false, weight: 1 },
  ],
} as unknown as LabContent;
const validation = (status: "PASSED" | "FAILED", contentHash = "h1") => ({ status, contentHash }) as unknown as LabValidation;

describe("problemsOf (TC-LAB-02-01)", () => {
  it("TC-LAB-02-01 a solution that fails its checks is a problem that blocks release", () => {
    expect(problemsOf(draft, validation("FAILED"), "h1", false)).toEqual([{ code: "VALIDATION_FAILED" }]);
    expect(problemsOf(draft, validation("PASSED"), "h1", false)).toEqual([]);
  });
});

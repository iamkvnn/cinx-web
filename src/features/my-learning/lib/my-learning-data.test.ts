import { describe, expect, it } from "vitest";
import { stateOf } from "./my-learning-data";
import type { MyCourse } from "@/shared/types/my-learning";

const course = (over: Partial<MyCourse>) => ({ completed: false, completedItems: 0, lastActivityAt: null, ...over }) as MyCourse;

describe("stateOf (TC-LRN-03-02)", () => {
  it("TC-LRN-03-02 a finished course is done, whatever else it holds", () => {
    expect(stateOf(course({ completed: true, completedItems: 0 }))).toBe("done");
  });
  it("TC-LRN-03-02.1 a course with no lesson done and no activity is new", () => {
    expect(stateOf(course({}))).toBe("new");
  });
  it("TC-LRN-03-02.2 any activity or any lesson done makes it in progress", () => {
    expect(stateOf(course({ completedItems: 1 }))).toBe("doing");
    expect(stateOf(course({ lastActivityAt: "2026-12-01T00:00:00Z" }))).toBe("doing");
  });
});

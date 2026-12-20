import { describe, expect, it } from "vitest";
import { DEFAULT_THRESHOLDS, cueIssues, type Cue } from "./subtitle-cues";

const cue = (over: Partial<Cue>): Cue => ({ key: "k", start: 0, end: 2, text: "Xin chào", settings: "", ...over });

describe("cueIssues (TC-STU-05-05)", () => {
  it("TC-STU-05-05 each readability rule warns on its own cue and a cue within the limits does not", () => {
    const fast = cue({ start: 0, end: 1, text: "a".repeat(30) });
    const long = cue({ start: 0, end: 4, text: "b".repeat(53) });
    const exact = cue({ start: 0, end: 4, text: "c".repeat(52) });
    const short = cue({ start: 0, end: 0.5, text: "Ngắn" });
    const overlapping = cue({ start: 1.5, end: 4, text: "Chồng" });
    const clean = cue({ start: 0, end: 2, text: "Bình thường" });

    expect(cueIssues([fast], DEFAULT_THRESHOLDS)[0].warnings).toEqual(["CPS_HIGH"]);
    expect(cueIssues([long], DEFAULT_THRESHOLDS)[0].warnings).toEqual(["LINE_TOO_LONG"]);
    expect(cueIssues([exact], DEFAULT_THRESHOLDS)[0].warnings).toEqual([]);
    expect(cueIssues([short], DEFAULT_THRESHOLDS)[0].warnings).toEqual(["CUE_TOO_SHORT"]);
    expect(cueIssues([clean, overlapping], DEFAULT_THRESHOLDS)[1].warnings).toEqual(["OVERLAP"]);
    expect(cueIssues([clean], DEFAULT_THRESHOLDS)[0].warnings).toEqual([]);
  });
});

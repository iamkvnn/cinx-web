import { describe, expect, it } from "vitest";
import { parsePeriod, periodRange } from "./overview-data";

// a fixed "today" so the ranges do not move with the clock
const TODAY = new Date(2026, 11, 20);

describe("studio overview periods", () => {
  // TC-STU-10-01 the overview period 7, 30, 90 days or 12 months gives the range the metrics are read over
  it("TC-STU-10-01 7, 30 and 90 days end today and count both ends; 12 months starts on the first of the month eleven months back", () => {
    expect(periodRange("7d", TODAY)).toEqual({ from: "2026-12-14", to: "2026-12-20", days: 7, byMonth: false });
    expect(periodRange("30d", TODAY)).toEqual({ from: "2026-11-21", to: "2026-12-20", days: 30, byMonth: false });
    expect(periodRange("90d", TODAY)).toEqual({ from: "2026-09-22", to: "2026-12-20", days: 90, byMonth: false });
    expect(periodRange("12m", TODAY)).toEqual({ from: "2026-01-01", to: "2026-12-20", days: 354, byMonth: true });
    // the twelve months roll over the year: in February 2027 they start in March 2026
    expect(periodRange("12m", new Date(2027, 1, 15))).toMatchObject({ from: "2026-03-01", to: "2027-02-15", byMonth: true });
  });

  it("TC-STU-10-01.1 an unknown or missing period in the address falls back to 30 days", () => {
    expect(parsePeriod(null)).toBe("30d");
    expect(parsePeriod("365d")).toBe("30d");
    expect(parsePeriod("90d")).toBe("90d");
  });
});

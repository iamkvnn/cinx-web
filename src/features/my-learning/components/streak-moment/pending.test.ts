import { describe, expect, it } from "vitest";
import { pendingMoment } from "./pending";
import type { UserStreakResponse } from "@/shared/types";

const streak = (over: Partial<UserStreakResponse>) => ({ currentStreak: 0, highestStreak: 0, celebratedMilestone: 0, lostStreak: null, ...over }) as UserStreakResponse;

describe("pendingMoment (TC-GAM-04-01.3, TC-GAM-04-01.1)", () => {
  // the 3-day floor (LOST_MIN) is applied by the server; the page shows what it reports
  it("TC-GAM-04-01.3 a lost streak the server reports is a lost moment with that count", () => {
    expect(pendingMoment(streak({ currentStreak: 0, lostStreak: 4 }))).toEqual({ kind: "lost", days: 4 });
  });

  it("TC-GAM-04-01.4 a milestone already celebrated is not shown again, and a loss shows once it is not", () => {
    expect(pendingMoment(streak({ currentStreak: 7, celebratedMilestone: 7 }))).toBeNull();
    expect(pendingMoment(streak({ currentStreak: 0, celebratedMilestone: 7, lostStreak: 9 }))).toEqual({ kind: "lost", days: 9 });
  });

  it("TC-GAM-04-01.1 the highest unseen milestone wins, and it beats a loss", () => {
    expect(pendingMoment(streak({ currentStreak: 31, celebratedMilestone: 7 }))).toEqual({ kind: "level", from: 7, to: 30 });
    expect(pendingMoment(streak({ currentStreak: 7, celebratedMilestone: 0, lostStreak: 5 }))).toEqual({ kind: "level", from: 3, to: 7 });
  });

  it("TC-GAM-04-01.2 no streak from the server means no moment", () => {
    expect(pendingMoment(null)).toBeNull();
  });
});

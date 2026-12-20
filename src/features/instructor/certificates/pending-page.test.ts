import { expect, it } from "vitest";
import { pendingPage, selectedVisibleIds } from "./pending-page";

const rows = Array.from({ length: 120 }, (_, index) => ({
  id: String(index),
  checks: {
    eligible: index < 100, completionPercent: 100, lessonsDone: 1, lessonsTotal: 1,
    minQuizScore: null, failingQuiz: null, minAssignmentScore: null, failingAssignment: null,
  },
}));

it("filters the full pending queue before paging", () => {
  const page = pendingPage(rows, { status: "PENDING", view: "review", dir: "asc", page: 2, size: 10 });
  expect(page.total).toBe(20);
  expect(page.pages).toBe(2);
  expect(page.eligibleCount).toBe(100);
  expect(page.rows[0].id).toBe("110");
});

it("never submits preselected certificates hidden by the current view", () => {
  expect(selectedVisibleIds(rows.slice(100), new Set(["0", "1", "100"]))).toEqual(["100"]);
});

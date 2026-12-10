import { test } from "@playwright/test";

/**
 * Ôn tập. A question missed in a quiz (L-04) is stored as a review item due in one day (learning
 * `LeitnerSchedule`: box 1 = +1 day), and nothing in the stack moves the clock or the due date, so /review
 * has nothing due on the day the quiz was taken; no seeded learner has a due item either.
 */
test.skip("L-07 Ôn tập: a question missed in L-04 is due and the session completes (by design the item is due tomorrow, not today; no clock hook)", () => {});

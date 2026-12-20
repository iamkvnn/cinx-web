import { expect, test, type Page } from "@playwright/test";
import { flow, ok, type Call } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (spaced review, US-REV-02..06).

const REVIEW_PATH = "/learning/reviews/r1/attempts";
const tomorrowVn = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(Date.now() + 86_400_000);

const item = {
  reviewItemId: "r1",
  courseId: "c1",
  courseTitle: "Khoá thử",
  lessonId: "l1",
  lessonTitle: "Bài một",
  box: 2,
  questionId: "q1",
  questionText: "Câu hỏi một?",
  questionType: "SINGLE_CHOICE",
  scoringMethod: "ALL_OR_NOTHING",
  options: [
    { id: "o1", optionText: "Đáp án A", side: null },
    { id: "o2", optionText: "Đáp án B", side: null },
    { id: "o3", optionText: "Đáp án C", side: null },
  ],
};

/** Answers the one review item as correct, back on box 3 for tomorrow. */
function answerCorrect(explanation: string | null = "Vì đáp án B là đúng.") {
  return {
    correct: true,
    score: 1,
    correctAnswer: JSON.stringify(["o2"]),
    explanation,
    box: 3,
    nextDueOn: tomorrowVn(),
    graduated: false,
  };
}

async function openQueue(page: Page, api: Awaited<ReturnType<typeof flow>>, items: unknown[]) {
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/learning/reviews/today", ok({ dueTotal: items.length, dailyCap: 20, items }));
  api.quietGets();
  await page.goto("/review");
}

test("TC-REV-02-03 an empty queue shows the empty state and a way back to My Learning", async ({ page }) => {
  const api = await flow(page, "learner");
  await openQueue(page, api, []);

  await expect(page.getByRole("heading", { name: "Hôm nay không có câu nào cần ôn" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Về Hôm nay" })).toHaveAttribute("href", "/my-learning");
  expect(api.to("GET", "/learning/reviews/today")).toHaveLength(1);
  api.done();
});

test("TC-REV-03-01.1 after a check the learner sees the verdict, the explanation and the next day", async ({ page }) => {
  const api = await flow(page, "learner");
  await openQueue(page, api, [item]);
  api.on("POST", REVIEW_PATH, ok(answerCorrect()));

  await page.getByText("Đáp án B", { exact: true }).click();
  await page.getByRole("button", { name: "Kiểm tra" }).click();

  await expect(page.getByText("Vì đáp án B là đúng.")).toBeVisible();
  await expect(page.getByText("Đúng", { exact: true })).toBeVisible();
  await expect(page.getByText("Lên hộp 3")).toBeVisible();
  const sent = api.to("POST", REVIEW_PATH)[0] as Call;
  expect((sent.body as { userAnswer: string }).userAnswer).toBe(JSON.stringify(["o2"]));
  expect(sent.headers["idempotency-key"]).toBeTruthy();
  api.done();
});

test("TC-REV-03-04 finishing the visit shows the score, the boxes and the day each card returns", async ({ page }) => {
  const api = await flow(page, "learner");
  await openQueue(page, api, [item]);
  api.on("POST", REVIEW_PATH, ok(answerCorrect()));

  await page.getByText("Đáp án B", { exact: true }).click();
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await page.getByRole("button", { name: "Xong buổi ôn" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Xong buổi ôn" })).toBeVisible();
  await expect(page.getByText("1/1 câu đúng")).toBeVisible();
  await expect(page.getByText("Hộp 3", { exact: true })).toBeVisible();
  await expect(page.getByText("Ngày mai", { exact: true })).toBeVisible();
  await expect(page.getByText("1 câu", { exact: true })).toBeVisible();
  api.done();
});

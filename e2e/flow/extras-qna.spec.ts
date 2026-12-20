import { expect, test, type Page } from "@playwright/test";
import { flow, ok, page as paged, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (course Q&A, US-QNA-02 and US-QNA-04).
// The Q&A sits in the lesson's "Hỏi đáp" tab on the player page.

const COURSE = { id: "c1", title: "Khoá thử", hasCertificate: false, images: [] };
const lesson = (id: string, title: string) => ({ id, title, lessonType: "ARTICLE", isPreview: false, orderIndex: 0 });
const CURRICULUM = ok({
  courseId: "c1",
  sections: [{ id: "s1", title: "Chương 1", lessons: [lesson("l1", "Bài một"), lesson("l2", "Bài hai"), lesson("l3", "Bài ba")] }],
});

/** The lesson page of a course the learner owns: the articles carry no file, so no iframe. Copied from the player set-up. */
function course(api: Awaited<ReturnType<typeof flow>>) {
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/courses/c1", ok(COURSE));
  api.on("GET", "/courses/c1/curriculum", CURRICULUM);
  api.on("GET", "/learning/course-progress/c1", ok({ courseId: "c1", totalItems: 3, completedItems: 0, isCompleted: false }));
  api.on("GET", "/learning/course-progress/c1/items", ok(["l1", "l2", "l3"].map((id) => ({ itemId: id, isCompleted: false, isPassed: false }))));
  api.on("GET", "/learning/course-progress/c1/locks", ok({ locks: {} }));
  api.on("GET", /^\/courses\/c1\/lessons\/[^/]+\/articles$/, ok(null));
  api.on("GET", "/learning/activity/last", ok({ courseId: "c1", lessonId: "l1", lastActivityAt: "2026-12-19T10:00:00Z" }));
  api.on("GET", /^\/community\/qna\/answers\/[^/]+\/replies$/, paged([]));
  api.quietGets();
}

async function openQnA(page: Page) {
  await page.goto("/learning/c1");
  await page.getByRole("tab", { name: /Hỏi đáp/ }).click();
}

const SUGGESTED = {
  id: "q9", courseId: "c1", lessonId: "l1", userId: "u-2",
  user: { id: "u-2", name: "Lê Văn Bình" },
  title: "Vì sao video bài này không chạy?", content: "Mình bấm phát nhưng không thấy hình.",
  upvoteCount: 2, answersCount: 1, createdAt: "2026-12-18T09:00:00Z",
};
const ANSWER = {
  id: "a1", questionId: "q9", userId: "u-3", user: { id: "u-3", name: "Thầy Minh" },
  content: "Bạn thử xoá cache trình duyệt rồi tải lại nhé.", isInstructorAnswer: true, upvoteCount: 1, createdAt: "2026-12-18T10:00:00Z",
};

test("TC-QNA-02-02 opening a suggested question shows its thread with the answers", async ({ page }) => {
  const api = await flow(page, "learner");
  course(api);
  api.on("GET", "/community/qna/questions", paged([]));
  api.on("GET", "/community/qna/questions/similar", ok([SUGGESTED]));
  api.on("GET", "/community/qna/questions/q9/answers", paged([ANSWER]));
  await openQnA(page);

  await page.getByRole("button", { name: /Đặt câu hỏi về bài này/ }).click();
  await page.getByRole("textbox", { name: "Câu hỏi" }).fill("Video bài này không chạy");
  await expect(page.getByText("Có thể đã có người hỏi")).toBeVisible();
  await page.getByRole("button", { name: /Vì sao video bài này không chạy/ }).click();

  await expect(page.getByRole("heading", { level: 3, name: "Vì sao video bài này không chạy?" })).toBeVisible();
  await expect(page.getByText("Bạn thử xoá cache trình duyệt rồi tải lại nhé.")).toBeVisible();
  expect(api.to("GET", "/community/qna/questions/similar")[0].query.get("text")).toBe("Video bài này không chạy");
  expect(api.to("GET", "/community/qna/questions/q9/answers")).toHaveLength(1);
  api.done();
});

test("TC-QNA-01-02.1 a learner who is not enrolled sees the enrol invitation with a link to the course, not the question list", async ({ page }) => {
  const api = await flow(page, "learner");
  course(api);
  api.on("GET", "/community/qna/questions", problem(403, "NOT_ENROLLED_IN_COURSE"));
  await openQnA(page);

  await expect(page.getByText("Ghi danh để xem và đặt câu hỏi")).toBeVisible();
  await expect(page.getByRole("link", { name: "Xem khoá học" })).toHaveAttribute("href", "/courses/c1");
  await expect(page.getByRole("button", { name: /Đặt câu hỏi về bài này/ })).toHaveCount(0);
  expect(api.to("GET", "/community/qna/questions").length).toBeGreaterThanOrEqual(1);
  api.done();
});

import { expect, test } from "@playwright/test";
import { flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (campus). The link from a lesson lives in
// the player's header (StudyAtCampusLink); the campus room itself is not driven here (it needs a live room).

const COURSE = { id: "c1", title: "Khoá thử", hasCertificate: false, images: [], instructor: { id: "u-instructor", name: "Nguyễn Thu Hà" } };
const CURRICULUM = ok({
  courseId: "c1",
  sections: [{ id: "s1", title: "Chương 1", lessons: [{ id: "l1", title: "Bài một", lessonType: "ARTICLE", isPreview: false, orderIndex: 0 }] }],
});

test("TC-CMP-11-04 from a lesson, \"Học cùng ở campus\" goes to the zone of the course's instructor with the course and lesson to pin", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/courses/c1", ok(COURSE));
  api.on("GET", "/courses/c1/curriculum", CURRICULUM);
  api.on("GET", "/learning/course-progress/c1", ok({ courseId: "c1", totalItems: 1, completedItems: 0, isCompleted: false }));
  api.on("GET", "/learning/course-progress/c1/items", ok([{ itemId: "l1", isCompleted: false, isPassed: false }]));
  api.on("GET", "/learning/course-progress/c1/locks", ok({ locks: {} }));
  api.on("GET", "/courses/c1/lessons/l1/articles", ok(null));
  api.on("GET", "/learning/activity/last", problem(404, "NOT_FOUND"));
  // two zones: the instructor's (open, may enter) and another one the link must not pick
  api.on("GET", "/campus/zones", ok([
    { id: "z-instructor", title: "Khu của Thu Hà", ownerId: "u-instructor", open: true, canEnter: true, online: 2, kind: "zone" },
    { id: "z-other", title: "Khu khác", ownerId: "u-other", open: true, canEnter: true, online: 0, kind: "zone" },
  ]));
  api.on("GET", "/campus/clubs", ok([]));
  // the room is stubbed: the campus page asks to join a zone and is refused, the URL is what this case checks
  api.on("POST", /^\/campus\/matchmake\/.*/, problem(503, "ROOM_UNAVAILABLE"));
  api.quietGets();
  await page.goto("/learning/c1?lessonId=l1");

  const link = page.getByRole("link", { name: "Học cùng ở campus", exact: true });
  await expect(link).toBeVisible();
  await link.click();

  await expect(page).toHaveURL(/\/campus\?zone=z-instructor&course=c1&lesson=l1$/);
  api.done();
});

import type { Page } from "@playwright/test";
import { flow, ok, problem, type Api } from "./support";

// Shared answers for the instructor Studio: a draft course with one video lesson, as the editor reads it on load.
export const COURSE_ID = "c-1";
export const LESSON_ID = "l-1";

export const ROW = {
  id: COURSE_ID, title: "Khoá thử", description: "Mô tả", thumbnailUrl: null, categoryName: "Lập trình", lifecycle: "DRAFT",
  hasPendingChanges: false, myRole: "OWNER", ownerId: "u-instructor", ownerName: "Nguyễn Thu Hà", lessonCount: 1,
};
export const COURSE = { id: COURSE_ID, title: "Khoá thử", description: "Mô tả", price: 199000, status: "DRAFT", images: [], instructor: { id: "u-instructor", name: "Nguyễn Thu Hà" } };
export const CURRICULUM = { courseId: COURSE_ID, sections: [{ id: "s-1", title: "Chương 1", orderIndex: 1, lessons: [{ id: LESSON_ID, title: "Bài 1", lessonType: "VIDEO", orderIndex: 1 }] }] };

/** Starts a signed-in instructor on the lesson's editor with the course, curriculum and readiness answered. */
export async function openLesson(page: Page, extra?: (api: Api) => unknown): Promise<Api> {
  const api = await flow(page, "instructor");
  api.quietGets(problem(404, "NOT_FOUND"));
  api.on("GET", "/profiles/me", ok({ id: "u-instructor", name: "Nguyễn Thu Hà", email: "thuha@example.com", roles: ["LEARNER", "INSTRUCTOR"] }));
  api.on("GET", `/learning/instructor/courses/${COURSE_ID}`, ok(ROW));
  api.on("GET", `/courses/${COURSE_ID}/draft`, ok(COURSE));
  api.on("GET", `/courses/${COURSE_ID}/draft/curriculum`, ok(CURRICULUM));
  api.on("GET", `/courses/${COURSE_ID}/readiness`, ok({ ready: false, totalLessons: 1, readyLessons: 0, problems: [] }));
  api.on("GET", `/courses/${COURSE_ID}/collaborators`, ok([]));
  api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/videos`, problem(404, "NOT_FOUND"));
  api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/videos/questions`, ok([]));
  await extra?.(api);
  await page.goto(`/instructor/courses/${COURSE_ID}/edit?lesson=${LESSON_ID}`);
  return api;
}

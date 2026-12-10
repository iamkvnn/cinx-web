import type { APIRequestContext, Page } from "@playwright/test";
import { accounts, api, signIn } from "../support/live";

export const learners = accounts("agent2-learning");

export type LessonKind = "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT";
export type Found = { courseId: string; courseTitle: string; lessonId: string; title: string };
export type Api = Awaited<ReturnType<typeof api>>;

/** Signs in as the n-th learner of this agent's range and returns a gateway client for data lookups. */
export async function learnerSession(page: Page, request: APIRequestContext, n: number, path = "/week") {
  const email = learners.learners[n];
  await signIn(page, email, learners.password, { path });
  return { email, a: await api(page, request) };
}

const json = async (r: { json: () => Promise<any> }) => (await r.json()).data;

/**
 * The first lesson of `kind` the learner can open and has not finished, over their unfinished courses.
 * Videos must be READY without in-video questions (the backend completes those at 80% watched alone);
 * assignments must have no submission yet.
 */
export async function findLesson(api: Api, kind: LessonKind, accept?: (courseId: string, lessonId: string) => Promise<boolean>): Promise<Found> {
  // the shared stack is busy while other specs run: one retry on a timeout
  const a = { get: async (path: string) => api.get(path).catch(() => api.get(path)) };
  const courses: any[] = await json(await a.get("/learning/my-courses"));
  for (const course of courses.filter((c) => !c.completed)) {
    const curriculum = await json(await a.get(`/courses/${course.courseId}/curriculum`));
    const items = new Map<string, any>(((await json(await a.get(`/learning/course-progress/${course.courseId}/items`))) ?? []).map((i: any) => [i.itemId, i]));
    const locks = (await json(await a.get(`/learning/course-progress/${course.courseId}/locks`)))?.locks ?? {};
    for (const section of curriculum.sections) {
      for (const lesson of section.lessons) {
        if (lesson.lessonType !== kind || items.get(lesson.id)?.isCompleted || locks[lesson.id]) continue;
        if (kind === "VIDEO") {
          const v = await json(await a.get(`/courses/${course.courseId}/lessons/${lesson.id}/videos`));
          if (v?.status !== "READY" || v.hasQuestions) continue;
        }
        if (kind === "ASSIGNMENT" && (await a.get(`/assessments/assignment-submissions?assignmentId=${lesson.id}`)).status() === 200) continue;
        if (accept && !(await accept(course.courseId, lesson.id))) continue;
        return { courseId: course.courseId, courseTitle: course.title, lessonId: lesson.id, title: lesson.title };
      }
    }
  }
  throw new Error(`no open ${kind} lesson for this learner`);
}

export const lessonUrl = (f: Found) => `/learning/${f.courseId}?lessonId=${f.lessonId}`;

/** Whether the learner may still start the quiz: a failed quiz stays unfinished, but each one allows `maxAttempt` tries. */
export async function hasAttemptLeft(a: Api, courseId: string, lessonId: string) {
  const quiz = await json(await a.get(`/courses/${courseId}/lessons/${lessonId}/quizzes`));
  if (quiz?.maxAttempt == null) return true;
  const sessions = await (await a.get(`/assessments/lessons/${lessonId}/quiz-sessions?size=1`)).json();
  return (sessions.meta?.totalElements ?? 0) < quiz.maxAttempt;
}

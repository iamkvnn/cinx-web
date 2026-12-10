import { expect, test as base, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { WEB, accounts, api, signIn } from "../support/live";

export const me = accounts("agent5-admin");

type State = Awaited<ReturnType<BrowserContext["storageState"]>>;
let adminState: Promise<State> | undefined;

/** One real admin sign-in (with OTP) per worker; the other cases reuse its browser storage so the OTP turn is paid once. */
export function adminSession(browser: Browser): Promise<State> {
  adminState ??= (async () => {
    // A parallel sign-in of the shared admin can burn the TOTP step first; a second try takes the next free one.
    for (let attempt = 1; ; attempt++) {
      const context = await browser.newContext();
      try {
        const page = await context.newPage();
        await signIn(page, me.admin, me.password, { app: "admin" });
        return await context.storageState();
      } catch (error) {
        if (attempt >= 3) throw error;
      } finally {
        await context.close();
      }
    }
  })();
  return adminState;
}

export function rememberAdmin(state: State) {
  adminState = Promise.resolve(state);
}

/** `page` is already signed in to the admin app as the platform admin. */
export const test = base.extend<{ admin: Page }>({
  admin: async ({ browser }, provide) => {
    const context = await browser.newContext({ storageState: await adminSession(browser) });
    const page = await context.newPage();
    await provide(page);
    await context.close();
  },
});
export { expect };

/** Signs an instructor into the web app, creates a course with one lesson through the gateway and submits it for review. */
export async function submitCourseAsInstructor(page: Page, request: APIRequestContext, title: string) {
  const gw = await api(page, request, "cinx-web");
  const cats = await (await gw.get("/courses/categories")).json();
  const categoryId = cats.data[0].id as string;
  const created = await gw.post("/courses", {
    title, description: "Khóa học do e2e tạo để kiểm tra quy trình duyệt.", categoryId,
    price: 100000, isInSubscription: false, hasCertificate: false,
  });
  expect(created.status(), await created.text()).toBe(200);
  const course = (await created.json()).data as { id: string };
  const image = await gw.post(`/courses/${course.id}/images`, { images: [{ fileKey: `courses/images/${course.id}-cover.jpg` }] });
  expect(image.status(), await image.text()).toBe(200);
  const section = await gw.post(`/courses/${course.id}/sections`, { title: "Phần 1" });
  expect(section.status(), await section.text()).toBe(200);
  const sectionId = (await section.json()).data.id as string;
  const lesson = await gw.post(`/courses/${course.id}/sections/${sectionId}/lessons`, { title: "Bài 1", lessonType: "ARTICLE", isPreview: false, duration: 60 });
  expect(lesson.status(), await lesson.text()).toBe(200);
  const lessonId = (await lesson.json()).data.id as string;
  const article = await gw.post(`/courses/${course.id}/lessons/${lessonId}/articles`, {
    fileKey: `courses/articles/${course.id}.pdf`, fileName: "bai-1.pdf", fileType: "application/pdf", fileSize: 1024,
  });
  expect(article.status(), await article.text()).toBe(200);
  const submit = await gw.post(`/courses/${course.id}/submit`);
  expect(submit.status(), await submit.text()).toBe(200);
  const profile = await (await gw.get("/profiles/me")).json();
  return { id: course.id, title, instructorName: (profile.data?.name ?? profile.data?.fullName ?? "") as string };
}

/** A signed-in web page of one of this agent's instructors, in its own browser context. */
export async function instructorPage(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, email, me.password, { app: "web", path: "/instructor" });
  return { context, page };
}

export async function archiveCourse(page: Page, request: APIRequestContext, courseId: string) {
  const gw = await api(page, request, "cinx-web");
  await gw.post(`/courses/${courseId}/archive`);
}

export { WEB };

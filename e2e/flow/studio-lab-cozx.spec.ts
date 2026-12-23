import { expect, test, type Page } from "@playwright/test";
import { ok, problem } from "./support";
import { COURSE_ID, LESSON_ID, openLesson } from "./studio-fixtures";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const LAB_LESSON = { id: LESSON_ID, title: "Bài 1", lessonType: "LAB", orderIndex: 1 };
const RUNTIMES = [{ id: "python-3.12", label: "Python 3.12", language: "python", fileName: "main.py", timeFactor: 1.5, functionMode: true }];
/** An empty CODE lab: the Start panel shows, with CozX's button. */
const EMPTY_LAB = {
  draft: {
    lessonId: LESSON_ID, kind: "CODE", grading: "IO", mode: "PROGRAM", signature: null, statement: "", estimatedMinutes: 10, passScore: 6,
    timeLimitMs: 2000, memoryLimitMb: 256, comparator: "TOKENS", maxSubmissions: null, languages: [], cases: [], hints: [],
    contentHash: "h0", updatedAt: "2026-12-20T09:00:00Z",
  },
  validation: null,
  releases: [],
};
/** CozX's button shows only to an instructor entitled to the assistant; the shared test token carries no entitlement. */
async function entitle(page: Page) {
  await page.addInitScript(() => {
    const session = JSON.parse(localStorage.getItem("cinx.auth.session") ?? "null");
    if (!session) return;
    const [head, payload, tail] = session.accessToken.split(".");
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    const next = btoa(JSON.stringify({ ...claims, name: undefined, entitlements: ["assistant.agent.use.instructor"] })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    localStorage.setItem("cinx.auth.session", JSON.stringify({ ...session, accessToken: `${head}.${next}.${tail}` }));
  });
}

/** Opens the lab's editor; the lesson is a LAB and the draft is empty. */
async function openEmptyLab(page: Page) {
  const api = await openLesson(page, async (api) => {
    await entitle(page);
    api.on("GET", `/courses/${COURSE_ID}/draft/curriculum`, ok({ courseId: COURSE_ID, sections: [{ id: "s-1", title: "Chương 1", orderIndex: 1, lessons: [LAB_LESSON] }] }));
    api.on("GET", "/courses/lab-runtimes", ok(RUNTIMES));
    api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab`, ok(EMPTY_LAB));
    api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab/validation`, problem(404, "NOT_FOUND"));
    api.on("GET", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab/releases`, ok([]));
  });
  await page.getByRole("button", { name: "Mở trình soạn", exact: true }).click();
  return api;
}

test("TC-LAB-03-01 asking CozX for a draft puts the request in the chat, unsent, and writes nothing to the lab", async ({ page }) => {
  const api = await openEmptyLab(page);
  await page.getByRole("button", { name: "CozX viết nháp" }).click();

  await expect(page.getByRole("button", { name: "Đóng CozX" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /CozX/ })).toHaveValue(/\S/);
  expect(api.to("POST", "/assistant/chat")).toHaveLength(0);
  expect(api.to("PUT", `/courses/${COURSE_ID}/lessons/${LESSON_ID}/lab`)).toHaveLength(0);
  api.done();
});

import { expect, test, type Page } from "@playwright/test";
import { created, flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (ai-lesson-authoring.md). The draft panel of CozX
// in the course editor runs on the real app; every /api/v1 request is answered here.

const b64 = (json: unknown) => Buffer.from(JSON.stringify(json)).toString("base64url");
const CLAIMS = { sub: "u-instructor", name: "Nguyễn Thu Hà", email: "thuha@example.com", roles: ["LEARNER", "INSTRUCTOR"] };
const SESSION_KEY = "cinx.auth.session";
const FILE = "Giáo trình CSDL nâng cao.pdf";

type Scene = {
  id: string; kind: string; heading: string; lines: string[]; code: null; columns: null; narration: string; layout: null; page: null;
  illustration: null; label: null; icons: null; cues: null; steps: null; seconds: number; origin: "ai" | "instructor";
  sources: { materialId: string; file: string; locator: string; quote: string }[];
};
type Build = { id: string; kind: string; status: string; percent: number; draftId: string; draftVersion: number; estimatedSeconds: number; durationSeconds: number | null; heldMinutes: number; chargedMinutes: number | null; files: Record<string, string>; error: string | null; createdAt: string; finishedAt: string | null };
type Allowance = { slidesAllowed: boolean; videoAllowed: boolean; videoMinutesLeft: number | null; videoMinutesTotal: number | null; maxVideoMinutes: number | null; resetsAt: string | null };

const STUDIO: Allowance = { slidesAllowed: true, videoAllowed: true, videoMinutesLeft: 20, videoMinutesTotal: 30, maxVideoMinutes: 15, resetsAt: "2027-01-01T00:00:00+07:00" };
const FREE: Allowance = { slidesAllowed: false, videoAllowed: false, videoMinutesLeft: null, videoMinutesTotal: null, maxVideoMinutes: null, resetsAt: null };
const SOURCED: Scene["sources"] = [{ materialId: "m1", file: FILE, locator: "trang 12", quote: "B-tree" }];

function scene(id: string, heading: string, over: Partial<Scene> = {}): Scene {
  return {
    id, kind: "bullets", heading, lines: ["Khoá đi từ gốc"], code: null, columns: null, narration: "Chỉ mục giúp tìm nhanh.", layout: null, page: null,
    illustration: null, label: null, icons: null, cues: null, steps: null, seconds: 30, origin: "ai", sources: SOURCED, ...over,
  };
}

/** A CozX token with the instructor assistant entitlement, which opens the column in the editor. */
function instructorToken() {
  const claims = { ...CLAIMS, iat: 1, exp: 4_000_000_000, entitlements: ["assistant.agent.use.instructor"] };
  return `${b64({ alg: "none", typ: "at+jwt" })}.${b64(claims)}.flow`;
}

type Setup = { lessonType?: "VIDEO" | "ARTICLE"; scenes?: Scene[]; allowance?: Allowance };

/**
 * The editor of course c-1 with lesson l-1 and its draft d1 (version 3). `state` is what the mock serves now:
 * a PATCH changes the draft, a build start adds to the builds, so a reload reads what the test changed.
 */
async function editor(page: Page, setup: Setup = {}) {
  await page.addInitScript(([key, session]) => localStorage.setItem(key, session), [SESSION_KEY, JSON.stringify({
    accessToken: instructorToken(), refreshToken: "flow", expiresAt: Date.now() + 365 * 86_400_000, sessionId: "s-flow",
    user: { id: CLAIMS.sub, email: CLAIMS.email, name: CLAIMS.name, roles: CLAIMS.roles },
  })] as const);
  const api = await flow(page, "guest");
  api.quietGets(problem(404, "NOT_FOUND"));
  const lessonType = setup.lessonType ?? "VIDEO";
  const state = {
    draft: {
      id: "d1", courseId: "c-1", lessonId: "l-1", lessonType, status: "OPEN", brief: "Chỉ mục", language: "vi", targetMinutes: 5, voice: null,
      version: 3, scenes: setup.scenes ?? [scene("sc1", "Chỉ mục B-tree")], seconds: 30, unsourcedCount: 0, changed: [] as string[], progress: null,
      error: null, reason: null, createdBy: CLAIMS.sub, createdAt: "2026-12-19T10:00:00Z", updatedAt: "2026-12-19T10:00:00Z",
    },
    allowance: setup.allowance ?? STUDIO,
    builds: [] as Build[],
    nextBuild: null as Build | null,
  };
  const summary = () => ({ id: "d1", lessonId: "l-1", lessonType, status: "OPEN", version: state.draft.version, sceneCount: state.draft.scenes.length, seconds: state.draft.seconds, progress: null, updatedAt: state.draft.updatedAt });

  api.on("GET", "/profiles/me", ok({ id: CLAIMS.sub, name: CLAIMS.name, email: CLAIMS.email }));
  api.on("GET", "/learning/instructor/courses/c-1", ok({ id: "c-1", title: "Khoá thử", description: "Mô tả", thumbnailUrl: null, categoryName: "Lập trình", lifecycle: "DRAFT", hasPendingChanges: false, myRole: "OWNER", ownerId: CLAIMS.sub, ownerName: CLAIMS.name, lessonCount: 1 }));
  api.on("GET", "/courses/c-1/draft", ok({ id: "c-1", title: "Khoá thử", description: "Mô tả", price: 199000, status: "DRAFT", images: [], instructor: { id: CLAIMS.sub, name: CLAIMS.name } }));
  api.on("GET", "/courses/c-1/draft/curriculum", ok({ courseId: "c-1", sections: [{ id: "s-1", title: "Chương 1", orderIndex: 1, lessons: [{ id: "l-1", title: "Bài 1", lessonType, orderIndex: 1 }] }] }));
  api.on("GET", "/courses/c-1/readiness", ok({ ready: false, totalLessons: 1, readyLessons: 0, problems: [] }));
  api.on("GET", "/courses/c-1/lessons/l-1/videos", problem(404, "NOT_FOUND"));
  api.on("GET", /^\/courses\/c-1\/lessons\/l-1\/videos\/questions$/, ok([]));
  api.on("GET", "/courses/categories", ok([]));
  api.on("GET", "/learning/instructor/courses/c-1/lesson-style", ok(null));
  // the assistant's reads for the column: raw bodies, as the draft endpoints answer them
  api.on("GET", "/assistant/capabilities", { body: { persona: "instructor", policyAccepted: true, capabilities: [] } });
  api.on("GET", "/assistant/ai-policy", { body: { currentVersion: 1, accepted: true } });
  api.on("GET", "/assistant/usage", { body: { limit: 100, used: 10, unlimited: false, unit: "credit", resetsAt: "2027-01-01T00:00:00+07:00" } });
  api.on("GET", "/assistant/sessions", { body: { items: [] } });
  // handlers are functions: the answer is the draft as it is when the page asks, not as it was at set-up
  api.on("GET", "/assistant/instructor/lesson-drafts", () => ({ body: { item: state.draft } }));
  api.on("GET", "/assistant/instructor/courses/c-1/lesson-drafts", () => ({ body: { items: [summary()] } }));
  api.on("GET", "/assistant/instructor/lesson-drafts/d1", () => ({ body: state.draft }));
  api.on("PATCH", "/assistant/instructor/lesson-drafts/d1", (call) => {
    const body = call.body as { version: number; ops: { op: string; sceneId: string; narration?: string }[] };
    for (const op of body.ops) {
      const hit = state.draft.scenes.find((s) => s.id === op.sceneId);
      if (op.op === "update" && hit && op.narration !== undefined) hit.narration = op.narration;
    }
    state.draft = { ...state.draft, version: state.draft.version + 1 };
    return { body: state.draft };
  });
  api.on("GET", "/courses/c-1/lessons/l-1/ai-builds", () => ok({ allowance: state.allowance, builds: state.builds }));
  api.on("POST", "/courses/c-1/lessons/l-1/ai-builds", (call) => {
    const kind = (call.body as { kind: string }).kind;
    const build: Build = { id: "b1", kind, status: "RUNNING", percent: 0, draftId: "d1", draftVersion: state.draft.version, estimatedSeconds: 30, durationSeconds: null, heldMinutes: 1, chargedMinutes: null, files: {}, error: null, createdAt: "2026-12-20T09:00:00Z", finishedAt: null };
    state.builds = [build, ...state.builds];
    return created(build);
  });
  api.on("POST", "/courses/c-1/lessons/l-1/ai-builds/b1/attach", () => {
    const b = state.builds.find((x) => x.id === "b1")!;
    const attached: Build = { ...b, status: "ATTACHED" };
    state.builds = [attached];
    return ok(attached);
  });
  return { api, state };
}

/** Opens the draft panel of lesson l-1 from its banner, as the instructor does. */
async function openPanel(page: Page) {
  await page.goto("/instructor/courses/edit/c-1?lesson=l-1");
  await page.getByRole("button", { name: "Mở bản nháp", exact: true }).first().click();
}

test("TC-AIC-01-03 a scene drawn from a document shows the file name and the page", async ({ page }) => {
  const { api } = await editor(page);
  await openPanel(page);

  await expect(page.getByText(FILE, { exact: true })).toBeVisible();
  await expect(page.getByText("trang 12", { exact: true })).toBeVisible();
  api.done();
});

test("TC-AIC-01-05 the export review shows how many scenes have no source before it is confirmed", async ({ page }) => {
  const scenes = [scene("sc1", "Chỉ mục B-tree"), scene("sc2", "Bảng băm", { sources: [] }), scene("sc3", "Khoá ngoại", { sources: [] })];
  const { api } = await editor(page, { lessonType: "ARTICLE", scenes });
  await openPanel(page);
  await page.getByRole("button", { name: "Tạo bài đọc", exact: true }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("2 cảnh chưa có nguồn")).toBeVisible();
  expect(api.to("POST", "/courses/c-1/lessons/l-1/ai-builds")).toHaveLength(0);
  api.done();
});

test("TC-AIC-03-01 an edit to a scene's words is saved to the draft and the preview shows it at once", async ({ page }) => {
  const { api, state } = await editor(page);
  await openPanel(page);
  await page.getByRole("tab", { name: "Kịch bản", exact: true }).click();

  await page.getByRole("textbox", { name: "Lời giảng · Chỉ mục B-tree" }).fill("Chỉ mục giúp tìm đúng dòng nhanh hơn.");
  await expect.poll(() => api.to("PATCH", "/assistant/instructor/lesson-drafts/d1").length).toBe(1);
  const sent = api.to("PATCH", "/assistant/instructor/lesson-drafts/d1")[0].body as { version: number; ops: { op: string; sceneId: string; narration: string }[] };
  expect(sent.version).toBe(3);
  expect(sent.ops).toEqual([{ op: "update", sceneId: "sc1", narration: "Chỉ mục giúp tìm đúng dòng nhanh hơn." }]);

  await page.getByRole("tab", { name: "Xem thử", exact: true }).click();
  await expect(page.getByText("Chỉ mục giúp tìm đúng dòng nhanh hơn.")).toBeVisible();
  // the minutes a video would hold do not move with a word edit
  await expect(page.getByRole("button", { name: "Dựng video · giữ 1 phút" })).toBeVisible();
  expect(state.draft.scenes[0].narration).toBe("Chỉ mục giúp tìm đúng dòng nhanh hơn.");
  api.done();
});

test("TC-AIC-03-01.1 an edit made in the preview survives a reload", async ({ page }) => {
  const { api } = await editor(page);
  await openPanel(page);
  await page.getByRole("tab", { name: "Kịch bản", exact: true }).click();
  await page.getByRole("textbox", { name: "Lời giảng · Chỉ mục B-tree" }).fill("Bản sửa trước khi tải lại.");
  await expect.poll(() => api.to("PATCH", "/assistant/instructor/lesson-drafts/d1").length).toBe(1);
  // let the save answer before the page is left
  await page.waitForTimeout(1500);

  // a fresh load of the same editor address reads the draft again from the API
  await page.goto("/instructor/courses/edit/c-1?lesson=l-1", { waitUntil: "domcontentloaded" });
  await openPanel(page);
  await page.getByRole("tab", { name: "Kịch bản", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Lời giảng · Chỉ mục B-tree" })).toHaveValue("Bản sửa trước khi tải lại.");
  api.done();
});

test("TC-AIC-03-02 the scenes CozX changed in its last turn are marked on the draft", async ({ page }) => {
  const scenes = [scene("sc1", "Chỉ mục B-tree"), scene("sc2", "Bảng băm")];
  const { api, state } = await editor(page, { scenes });
  state.draft.changed = ["sc2"];
  await openPanel(page);
  await page.getByRole("tab", { name: "Kịch bản", exact: true }).click();

  const changed = page.getByRole("article").filter({ hasText: "Bảng băm" });
  await expect(changed.getByText("CozX vừa sửa", { exact: true })).toBeVisible();
  await expect(page.getByRole("article").filter({ hasText: "Chỉ mục B-tree" }).getByText("CozX vừa sửa")).toHaveCount(0);
  api.done();
});

test("TC-AIC-03-03 a save from a stale copy is refused with a conflict notice and nothing is overwritten", async ({ page }) => {
  const { api, state } = await editor(page);
  // the other editor saved first: the first PATCH from this tab is answered as a stale version
  api.on("PATCH", "/assistant/instructor/lesson-drafts/d1", problem(409, "CONFLICT", "stale version"));
  await openPanel(page);
  await page.getByRole("tab", { name: "Kịch bản", exact: true }).click();
  await page.getByRole("textbox", { name: "Lời giảng · Chỉ mục B-tree" }).fill("Bản của tôi.");

  await expect(page.getByText("Bản nháp vừa được sửa ở nơi khác")).toBeVisible();
  await expect(page.getByRole("button", { name: "Giữ nội dung của tôi" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tải lại" })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(api.to("PATCH", "/assistant/instructor/lesson-drafts/d1")).toHaveLength(1);
  expect(state.draft.version).toBe(3);
  api.done();
});

test("TC-AIC-04-01 an article draft exported as a reading is attached to the lesson, which then carries the AI label", async ({ page }) => {
  const { api, state } = await editor(page, { lessonType: "ARTICLE" });
  await openPanel(page);
  await page.getByRole("button", { name: "Tạo bài đọc", exact: true }).click();
  const dialog = page.getByRole("dialog");
  // the build finishes on its next read, with the PDF it made
  api.on("GET", "/courses/c-1/lessons/l-1/ai-builds", () => ok({ allowance: state.allowance, builds: state.builds.map((b) => (b.status === "RUNNING" ? { ...b, status: "READY", percent: 100, files: { pdfUrl: "https://files.flow.test/reading.pdf" } } : b)) }));
  await dialog.getByRole("button", { name: "Tạo bài đọc", exact: true }).click();

  // a reading closes the dialog once attached and says so in a notice
  await expect(page.getByText("Đã gắn bài đọc vào bài.")).toBeVisible();
  const start = api.to("POST", "/courses/c-1/lessons/l-1/ai-builds");
  expect(start).toHaveLength(1);
  expect(start[0].body).toEqual({ kind: "READING_PDF", draftId: "d1" });
  const attach = api.to("POST", "/courses/c-1/lessons/l-1/ai-builds/b1/attach");
  expect(attach).toHaveLength(1);
  expect(attach[0].body).toEqual({ replace: true });
  await expect(page.getByText("Tệp của bài này do CozX tạo · có AI hỗ trợ")).toBeVisible();
  api.done();
});

test("TC-AIC-04-02 a Studio course exports slides, which attach as a reading and offer a PPTX download", async ({ page }) => {
  const { api, state } = await editor(page, { lessonType: "ARTICLE", allowance: STUDIO });
  await openPanel(page);
  await page.getByRole("button", { name: "Tạo slides", exact: true }).click();
  const dialog = page.getByRole("dialog");
  api.on("GET", "/courses/c-1/lessons/l-1/ai-builds", () => ok({ allowance: state.allowance, builds: state.builds.map((b) => (b.status === "RUNNING" ? { ...b, status: "READY", percent: 100, files: { pdfUrl: "https://files.flow.test/slides.pdf", pptxUrl: "https://files.flow.test/slides.pptx" } } : b)) }));
  api.on("POST", "/courses/c-1/lessons/l-1/ai-builds/b1/attach", () => ok({ ...state.builds[0], status: "ATTACHED", files: { pdfUrl: "https://files.flow.test/slides.pdf", pptxUrl: "https://files.flow.test/slides.pptx" } }));
  await dialog.getByRole("button", { name: "Tạo slides", exact: true }).click();

  await expect(dialog.getByText("Đã gắn slides vào bài.")).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Tải PPTX" })).toHaveAttribute("href", "https://files.flow.test/slides.pptx");
  expect(api.to("POST", "/courses/c-1/lessons/l-1/ai-builds")[0].body).toEqual({ kind: "SLIDES", draftId: "d1" });
  api.done();
});

// unconfirmed defect candidate: the locked slides button shows no plan link or name; this turns red if it is fixed
test.fail("TC-AIC-04-03 a course off Studio cannot export slides: the button is locked and leads to the plans", async ({ page }) => {
  const { api } = await editor(page, { lessonType: "ARTICLE", allowance: FREE });
  await openPanel(page);

  const slides = page.getByRole("button", { name: "Tạo slides", exact: true });
  await expect(slides).toBeDisabled();
  await expect(page.getByRole("link", { name: /gói Studio/i })).toHaveAttribute("href", "/plans?tab=creator");
  expect(api.to("POST", "/courses/c-1/lessons/l-1/ai-builds")).toHaveLength(0);
  api.done();
});

test.fixme("TC-AIC-06-05 the video build asks for the minutes it will hold and the minutes the plan has left", async ({ page }) => {
  const { api } = await editor(page);
  await openPanel(page);
  await page.getByRole("button", { name: "Dựng video · giữ 1 phút" }).click();

  await expect(page.getByText("giữ 1 · còn 20 phút")).toBeVisible();
  await expect(page.getByRole("button", { name: "Dựng · giữ 1 phút" })).toBeEnabled();
  expect(api.to("POST", "/courses/c-1/lessons/l-1/ai-builds")).toHaveLength(0);
  api.done();
});

test.fixme("TC-AIC-06-06 a video longer than the plan's cap cannot be built, and the cap is named", async ({ page }) => {
  const long = [scene("sc1", "Chỉ mục B-tree", { seconds: 90 * 10 })];
  const { api } = await editor(page, { scenes: long, allowance: { ...STUDIO, maxVideoMinutes: 15 } });
  await openPanel(page);
  await page.getByRole("button", { name: /Dựng video/ }).click();

  await expect(page.getByText("Bài dài hơn trần 15 phút của gói. Rút bớt cảnh hoặc tách thành hai bài.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Dựng · giữ/ })).toBeDisabled();
  expect(api.to("POST", "/courses/c-1/lessons/l-1/ai-builds")).toHaveLength(0);
  api.done();
});

// unconfirmed defect candidate: the locked slides button shows no plan link or name; this turns red if it is fixed
test.fail("TC-AIC-04-04 on the Free or Pro plan a reading exports, and the slides are locked with the plan name they need", async ({ page }) => {
  const { api } = await editor(page, { lessonType: "ARTICLE", allowance: FREE });
  await openPanel(page);

  await expect(page.getByRole("button", { name: "Tạo bài đọc", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Tạo slides", exact: true })).toBeDisabled();
  // the lock names the plan the slides need, next to the button
  await expect(page.getByText(/gói Studio/)).toBeVisible();
  expect(api.to("POST", "/courses/c-1/lessons/l-1/ai-builds")).toHaveLength(0);
  api.done();
});

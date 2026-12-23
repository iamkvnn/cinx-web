import { expect, test, type Page, type Route } from "@playwright/test";
import { API, flow, ok, problem, type Api } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (cozx-assistant.md). Leftover cases of the
// dock (AgentDock, AgentChat) and of the player's subtitle menu (PlayerVideo); requests answered here.

const SESSION_KEY = "cinx.auth.session";
const LEARNER = { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] };
const CHAT_PLACEHOLDER = /Hỏi, hoặc nhờ CozX làm giúp/;
const USAGE_OK = { limit: 100, used: 10, unlimited: false, unit: "credit", resetsAt: "2027-01-01T00:00:00+07:00" };
const POLICY_OK = { currentVersion: 1, accepted: true };
const SESSION_ID = "s-1";

function b64(json: unknown) {
  return Buffer.from(JSON.stringify(json)).toString("base64url");
}

/** An unsigned token whose entitlements let the dock open for a learner; the app only reads the payload. */
function learnerToken() {
  const claims = { sub: LEARNER.id, name: LEARNER.name, email: LEARNER.email, roles: LEARNER.roles, iat: 1, exp: 4_000_000_000, entitlements: ["assistant.agent.use.learner"] };
  return `${b64({ alg: "none", typ: "at+jwt" })}.${b64(claims)}.flow`;
}

async function signIn(page: Page) {
  await page.addInitScript(([key, session]) => localStorage.setItem(key, session), [SESSION_KEY, JSON.stringify({
    accessToken: learnerToken(), refreshToken: "flow", expiresAt: Date.now() + 365 * 86_400_000, sessionId: "s-flow",
    user: { id: LEARNER.id, email: LEARNER.email, name: LEARNER.name, roles: LEARNER.roles },
  })] as const);
}

type Frame = [event: string, data: unknown];

/** A server-sent event body; `id` is the event's place in the turn's log. */
function sse(frames: Frame[]) {
  return frames.map(([event, data], i) => `event: ${event}\nid: ${i}\ndata: ${JSON.stringify({ v: 2, turnId: "t-1", seq: i, data })}\n\n`).join("");
}

const SESSION: Frame = ["session", { sessionId: SESSION_ID, turnId: "t-1", persona: "learner" }];
const DONE: Frame = ["done", { answer: "Chào bạn, mình giúp gì?", capabilityId: null, credits: 1 }];

/** Answers POST /assistant/chat with an event stream and records the request the way `api.calls` does. */
async function chatStream(page: Page, api: Api, reply: (n: number) => { body?: string; delay?: number }) {
  let n = 0;
  await page.route(`${API}/api/v1/assistant/chat`, async (route: Route) => {
    const req = route.request();
    n += 1;
    let body: unknown = req.postData();
    try {
      body = JSON.parse(String(body));
    } catch {
      // keep the raw text
    }
    api.calls.push({ method: "POST", path: "/assistant/chat", query: new URLSearchParams(), body, headers: req.headers() });
    const r = reply(n);
    if (r.delay) await new Promise((res) => setTimeout(res, r.delay));
    return route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "*", "content-type": "text/event-stream", "cache-control": "no-cache" },
      body: r.body ?? "",
    });
  });
}

async function openDock(page: Page) {
  const fab = page.getByRole("button", { name: "Mở CozX", exact: true });
  await expect(fab.or(page.getByRole("region", { name: "CozX" }))).toBeVisible();
  if (await fab.count()) await fab.click();
}

/** The learner's home with the assistant's own reads answered; other reads are quiet. */
async function homeApi(page: Page) {
  await signIn(page);
  const api = await flow(page, "guest");
  api.quietGets();
  api.on("GET", "/profiles/me", ok({ id: LEARNER.id, name: LEARNER.name, email: LEARNER.email, status: "ACTIVE" }));
  api.on("GET", "/assistant/ai-policy", { body: POLICY_OK });
  api.on("GET", "/assistant/usage", { body: USAGE_OK });
  return api;
}

test("TC-AI-01-01.1 with nothing to attach (no last lesson, path or plan) the \"@\" control explains itself and sends nothing", async ({ page }) => {
  const api = await homeApi(page);
  // the three attachable reads answer "nothing yet": the menu has no item to offer
  api.on("GET", "/learning/paths/active", problem(404, "NOT_FOUND"));
  api.on("GET", "/learning/study-plan", problem(404, "NOT_FOUND"));
  api.on("GET", "/learning/activity/last", problem(404, "NOT_FOUND"));
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);
  await page.waitForLoadState("networkidle");

  const attach = page.getByRole("button", { name: "Thêm ngữ cảnh", exact: true });
  await expect(attach).toBeVisible();
  await attach.click({ force: true });
  // the AC: the menu says there is nothing to attach; observed behaviour is recorded in the design JSON
  await expect(page.getByRole("menu")).toContainText(/chưa có|không có/i);
  expect(api.to("POST", "/assistant/chat")).toHaveLength(0);
  api.done();
});

test("TC-AI-01-02.3 a reload keeps the conversation: the dock reopens the same session and shows its answer", async ({ page }) => {
  const api = await homeApi(page);
  api.on("GET", `/assistant/sessions/${SESSION_ID}/messages`, { body: {
    session: { id: SESSION_ID, persona: "learner", placement: "home", title: "Hỏi", updatedAt: "2026-12-20T09:00:00Z", summary: null, compactedMessages: 0, summaryTurnId: null, contextTokens: null, contextLimit: null },
    turns: [{ id: "t-1", message: "Tóm tắt bài này", answer: "Chào bạn, mình giúp gì?", status: "DONE", capabilityId: null, events: [], context: null, createdAt: "2026-12-20T09:00:00Z" }],
  } });
  await chatStream(page, api, () => ({ body: sse([SESSION, DONE]) }));
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);
  const composer = page.getByRole("textbox", { name: CHAT_PLACEHOLDER });
  await composer.fill("Tóm tắt bài này");
  await composer.press("Enter");
  await expect(page.getByText("Chào bạn, mình giúp gì?")).toBeVisible();

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");
  await openDock(page);

  await expect(page.getByText("Chào bạn, mình giúp gì?")).toBeVisible();
  expect(api.to("GET", `/assistant/sessions/${SESSION_ID}/messages`)).not.toHaveLength(0);
  api.done();
});

test("TC-AI-01-02.4 Esc and a click outside the open dock do not stop the running turn", async ({ page }) => {
  const api = await homeApi(page);
  await chatStream(page, api, () => ({ body: sse([SESSION, ["text_delta", { delta: "Đang " }], DONE]), delay: 1500 }));
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);
  const composer = page.getByRole("textbox", { name: CHAT_PLACEHOLDER });
  await composer.fill("Giải thích hàm này");
  await composer.press("Enter");
  await expect(page.getByRole("button", { name: "Dừng", exact: true })).toBeVisible();

  await page.keyboard.press("Escape");
  await page.mouse.click(40, 500);

  await expect(page.getByText("Chào bạn, mình giúp gì?")).toBeVisible();
  await expect(page.getByText("Đã dừng")).toHaveCount(0);
  expect(api.to("POST", "/assistant/chat")).toHaveLength(1);
  api.done();
});

test("TC-LRN-04-01 the player lists the READY subtitle tracks that have a file, and the chosen language is kept in this browser", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/courses/c1", ok({ id: "c1", title: "Khoá thử", hasCertificate: false, images: [] }));
  api.on("GET", "/courses/c1/curriculum", ok({
    courseId: "c1",
    sections: [{ id: "s1", title: "Chương 1", lessons: [{ id: "l1", title: "Bài video", lessonType: "VIDEO", isPreview: false, orderIndex: 0 }] }],
  }));
  api.on("GET", "/learning/course-progress/c1", ok({ courseId: "c1", totalItems: 1, completedItems: 0, isCompleted: false }));
  api.on("GET", "/learning/course-progress/c1/items", ok([{ itemId: "l1", isCompleted: false, isPassed: false }]));
  api.on("GET", "/learning/course-progress/c1/locks", ok({ locks: {} }));
  api.on("GET", "/courses/c1/lessons/l1/videos", ok({
    videoUrl: "http://localhost:5175/flow-video.m3u8",
    status: "READY",
    subtitles: [
      { id: "t1", languageCode: "vi", displayName: "Tiếng Việt", fileUrl: "http://localhost:5175/flow/vi.vtt", status: "READY", isDefault: true },
      { id: "t2", languageCode: "en", displayName: "English", fileUrl: "http://localhost:5175/flow/en.vtt", status: "READY", isDefault: false },
      { id: "t3", languageCode: "fr", displayName: "Français", fileUrl: "", status: "READY", isDefault: false },
      { id: "t4", languageCode: "ja", displayName: "日本語", fileUrl: "http://localhost:5175/flow/ja.vtt", status: "PROCESSING", isDefault: false },
    ],
  }));
  api.on("GET", "/courses/c1/lessons/l1/videos/questions", ok([]));
  api.on("GET", "/learning/activity/last", problem(404, "NOT_FOUND"));
  api.quietGets();
  await page.goto("/learning/c1?lessonId=l1");

  const menu = page.getByRole("button", { name: "Phụ đề", exact: true });
  await expect(menu).toBeVisible();
  await menu.click();
  const items = page.getByRole("menuitemradio");
  await expect(items).toHaveCount(3);
  await expect(items.filter({ hasText: "Tắt" })).toBeVisible();
  await expect(items.filter({ hasText: "Tiếng Việt" })).toBeVisible();
  await expect(items.filter({ hasText: "English" })).toBeVisible();
  await expect(items.filter({ hasText: "Français" })).toHaveCount(0);
  await expect(items.filter({ hasText: "日本語" })).toHaveCount(0);

  await items.filter({ hasText: "English" }).click();
  expect(await page.evaluate(() => localStorage.getItem("cinx:preferred-subtitle-language"))).toBe("en");

  await page.reload();
  await page.getByRole("button", { name: "Phụ đề", exact: true }).click();
  await expect(page.getByRole("menuitemradio", { name: "English" })).toHaveAttribute("aria-checked", "true");
  api.done();
});

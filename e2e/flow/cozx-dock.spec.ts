import { expect, test, type Page, type Route } from "@playwright/test";
import { API, flow, ok, type Api } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (cozx-assistant.md). The dock
// (AgentDock) and the chat (AgentChat) run on the real app; every /api/v1 request is answered here.

const SESSION_KEY = "cinx.auth.session";
const LEARNER = { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] };
const CHAT_PLACEHOLDER = /Hỏi, hoặc nhờ CozX làm giúp/;
const USAGE_OK = { limit: 100, used: 10, unlimited: false, unit: "credit", resetsAt: "2027-01-01T00:00:00+07:00" };
const POLICY_OK = { currentVersion: 1, accepted: true };

function b64(json: unknown) {
  return Buffer.from(JSON.stringify(json)).toString("base64url");
}

/** An unsigned token whose entitlements let the dock open for a learner; the app only reads the payload. */
function learnerToken() {
  const claims = { sub: LEARNER.id, name: LEARNER.name, email: LEARNER.email, roles: LEARNER.roles, iat: 1, exp: 4_000_000_000, entitlements: ["assistant.agent.use.learner"] };
  return `${b64({ alg: "none", typ: "at+jwt" })}.${b64(claims)}.flow`;
}

/** Signs the learner in before the app loads, with the assistant entitlement. */
async function signIn(page: Page) {
  await page.addInitScript(([key, session]) => localStorage.setItem(key, session), [SESSION_KEY, JSON.stringify({
    accessToken: learnerToken(), refreshToken: "flow", expiresAt: Date.now() + 365 * 86_400_000, sessionId: "s-flow",
    user: { id: LEARNER.id, email: LEARNER.email, name: LEARNER.name, roles: LEARNER.roles },
  })] as const);
}

type Frame = [event: string, data: unknown];

/** A server-sent event body: `id` is the event's place in the turn's log. */
function sse(frames: Frame[]) {
  return frames.map(([event, data], i) => `event: ${event}\nid: ${i}\ndata: ${JSON.stringify({ v: 2, turnId: "t-1", seq: i, data })}\n\n`).join("");
}

const SESSION: Frame = ["session", { sessionId: "s-1", turnId: "t-1", persona: "learner" }];
const DONE: Frame = ["done", { answer: "Chào bạn, mình giúp gì?", capabilityId: null, credits: 1 }];

/**
 * Answers POST /assistant/chat with an event stream. The API mock answers JSON only, so the chat route is
 * fulfilled here and recorded into `api.calls` the same way. `reply(n)` gives the nth answer.
 */
async function chatStream(page: Page, api: Api, reply: (n: number) => { body?: string; status?: number; delay?: number; abort?: boolean }) {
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
    if (r.abort) return route.abort("connectionreset");
    return route.fulfill({
      status: r.status ?? 200,
      headers: { "access-control-allow-origin": "*", "content-type": "text/event-stream", "cache-control": "no-cache" },
      body: r.body ?? "",
    });
  });
}

/** Opens the dock from its floating button, as a learner does; a dock already open is left as it is. */
async function openDock(page: Page) {
  const fab = page.getByRole("button", { name: "Mở CozX", exact: true });
  await expect(fab.or(page.getByRole("region", { name: "CozX" }))).toBeVisible();
  if (await fab.count()) await fab.click();
}

/** The learner's home with the profile and the assistant's own reads answered; other reads are quiet. */
async function homeApi(page: Page, extra: { policy?: unknown; usage?: unknown } = {}) {
  await signIn(page);
  const api = await flow(page, "guest");
  api.quietGets();
  api.on("GET", "/profiles/me", ok({ id: LEARNER.id, name: LEARNER.name, email: LEARNER.email, status: "ACTIVE" }));
  api.on("GET", "/assistant/ai-policy", { body: extra.policy ?? POLICY_OK });
  api.on("GET", "/assistant/usage", { body: extra.usage ?? USAGE_OK });
  return api;
}

test("TC-AIR-01-02 a page on the hidden list shows no CozX dock", async ({ page }) => {
  const api = await homeApi(page);
  await page.goto("/cart", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");

  await expect(page.getByRole("textbox", { name: CHAT_PLACEHOLDER })).toHaveCount(0);
  expect(api.to("GET", "/assistant/usage")).toHaveLength(0);
  api.done();
});

test("TC-AI-05-01 sending before accepting the AI policy is refused and the policy card asks first", async ({ page }) => {
  const api = await homeApi(page, { policy: { currentVersion: 1, accepted: true } });
  await chatStream(page, api, () => ({ status: 403, body: JSON.stringify({ code: "AI_POLICY_NOT_ACCEPTED", detail: "AI_POLICY_NOT_ACCEPTED", type: "x", title: "x", status: 403 }) }));
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);

  const composer = page.getByRole("textbox", { name: CHAT_PLACEHOLDER });
  await expect(composer).toBeVisible();
  await composer.fill("Tóm tắt bài này");
  await composer.press("Enter");

  await expect(page.getByRole("button", { name: "Đồng ý và bắt đầu" })).toBeVisible();
  expect(api.to("POST", "/assistant/chat")).toHaveLength(1);
  api.done();
});

test("TC-AI-06-02 with the credits used up the composer is locked and says when credits return", async ({ page }) => {
  const api = await homeApi(page, { usage: { ...USAGE_OK, used: 100 } });
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);

  await openDock(page);
  await expect(page.getByText("Hết credit AI tháng này")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Hết credit tháng này" })).toBeDisabled();
  await expect(page.getByText(/Credit được cấp lại vào/)).toBeVisible();
  expect(api.to("POST", "/assistant/chat")).toHaveLength(0);
  api.done();
});

test("TC-AI-01-02.1 stop while CozX is answering ends the turn with \"Đã dừng\" and sends one request", async ({ page }) => {
  const api = await homeApi(page);
  // the answer is held back so the stop button is on screen while the turn runs; the server then ends it as cancelled
  api.on("POST", "/assistant/turns/t-1/cancel", { status: 202, body: {} });
  await chatStream(page, api, () => ({ body: sse([SESSION, ["text_delta", { delta: "Đang " }], ["error", { code: "CANCELLED", detail: "" }]]), delay: 1500 }));
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);

  const composer = page.getByRole("textbox", { name: CHAT_PLACEHOLDER });
  await composer.fill("Giải thích hàm này");
  await composer.press("Enter");
  await page.getByRole("button", { name: "Dừng", exact: true }).click();

  await expect(page.getByText("Đã dừng")).toBeVisible();
  expect(api.to("POST", "/assistant/chat")).toHaveLength(1);
  api.done();
});

test("TC-AI-01-02.2 after a failed answer, retrying sends the message again as a new turn and the answer comes", async ({ page }) => {
  const api = await homeApi(page);
  await chatStream(page, api, (n) =>
    n === 1
      ? { body: sse([SESSION, ["error", { code: "UPSTREAM_BUSY", detail: "busy", retryAllowed: true }]]) }
      : { body: sse([SESSION, DONE]) },
  );
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);

  const composer = page.getByRole("textbox", { name: CHAT_PLACEHOLDER });
  await composer.fill("Tóm tắt bài này");
  await composer.press("Enter");
  await expect(page.getByText("CozX chưa trả lời được")).toBeVisible();
  await page.getByRole("region", { name: "CozX" }).getByRole("button", { name: /^Thử lại/ }).click();

  await expect(page.getByText("Chào bạn, mình giúp gì?")).toBeVisible();
  const sent = api.to("POST", "/assistant/chat");
  expect(sent).toHaveLength(2);
  expect(sent[0].headers["idempotency-key"]).toBeTruthy();
  expect(sent[1].headers["idempotency-key"]).not.toBe(sent[0].headers["idempotency-key"]);
  expect(sent[1].body).toMatchObject({ retryOfTurnId: "t-1" });
  api.done();
});

test("TC-AI-06-01.1 pressing Enter twice on one message sends it once and holds credits once", async ({ page }) => {
  const api = await homeApi(page);
  await chatStream(page, api, () => ({ body: sse([SESSION, DONE]), delay: 600 }));
  await page.goto("/my-learning", { waitUntil: "domcontentloaded" });
  await openDock(page);

  const composer = page.getByRole("textbox", { name: CHAT_PLACEHOLDER });
  await composer.fill("Một câu hỏi");
  await composer.press("Enter");
  await composer.press("Enter");

  await expect(page.getByText("Chào bạn, mình giúp gì?")).toBeVisible();
  expect(api.to("POST", "/assistant/chat")).toHaveLength(1);
  api.done();
});

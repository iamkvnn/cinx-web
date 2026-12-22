import { expect, test } from "@playwright/test";
import { fakeToken, flow, ok, page as pageOf } from "./support";

// Case IDs: claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md. Primary cases of the notification ACs are backend (IT); these tests cover the web side as their edges.

const N1 = { id: "n1", type: "CAMPUS_EVENT_REMINDER", title: "Sự kiện sắp diễn ra", message: "Workshop AI bắt đầu lúc 19:00", isRead: false, sentAt: new Date().toISOString(), referenceId: "e1" };
const N2 = { id: "n2", type: "ORDER_CREATED", title: "Đơn hàng mới", message: "Đơn hàng đã được tạo", isRead: true, sentAt: new Date().toISOString(), referenceId: "o9" };

/**
 * A learner on a page with the bell in the header. The list is kept as state: a toggle, a delete or a
 * mark-all changes what the next GET answers, as the server does. Returns the helpers a test can override with.
 */
function bellApi(api: Awaited<ReturnType<typeof flow>>, items = [N1, N2]) {
  let state = items.map((n) => ({ ...n }));
  const flip = (id: string) => (state = state.map((n) => (n.id === id ? { ...n, isRead: !n.isRead } : n)));
  const remove = (id: string) => (state = state.filter((n) => n.id !== id));
  api.quietGets();
  api.on("GET", "/profiles/me", ok({ id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com" }));
  api.on("GET", "/notifications", () => pageOf(state));
  api.on("GET", "/notifications/unread-count", () => ok(state.filter((n) => !n.isRead).length));
  api.on("POST", /^\/notifications\/[^/]+\/toggle-read$/, (c) => {
    flip(String(c.path.split("/")[2]));
    return ok({});
  });
  api.on("DELETE", /^\/notifications\/[^/]+$/, (c) => {
    remove(String(c.path.split("/")[2]));
    return ok({});
  });
  api.on("POST", "/notifications/mark-all-read", () => {
    state = state.map((n) => ({ ...n, isRead: true }));
    return ok({});
  });
  return { flip, remove, state: () => state };
}


test("TC-NOTI-01-02 the realtime socket sends the bearer token in the CONNECT frame", async ({ page }) => {
  const api = await flow(page, "learner");
  bellApi(api);
  const frames: string[] = [];
  await page.routeWebSocket(/notifications/, (ws) => {
    ws.onMessage((message) => {
      const text = String(message);
      frames.push(text);
      if (text.startsWith("CONNECT") || text.startsWith("STOMP")) ws.send("CONNECTED\nversion:1.2\nheart-beat:0,0\n\n\u0000");
    });
  });
  await page.goto("/my-learning");

  await expect.poll(() => frames.find((f) => f.startsWith("CONNECT") || f.startsWith("STOMP"))).toBeDefined();
  const connect = frames.find((f) => f.startsWith("CONNECT") || f.startsWith("STOMP")) ?? "";
  expect(connect).toMatch(new RegExp(`authorization:\\s*Bearer\\s+${fakeToken("learner").replace(/\./g, "\\.")}`, "i"));
  api.done();
});

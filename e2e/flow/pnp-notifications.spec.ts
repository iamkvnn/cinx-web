import { expect, test, type Page } from "@playwright/test";
import { fakeToken, flow, ok, page as pageOf, problem } from "./support";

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

const bellButton = (page: Page) => page.getByRole("button", { name: /^Thông báo/ }).first();
const TAB = "/user-profile?tab=notifications";
/** Row actions show on hover, as on a mouse; the row's own list item is the scope. */
async function rowButton(page: Page, title: string, name: string) {
  const row = page.getByRole("listitem").filter({ hasText: title });
  await row.hover();
  return row.getByRole("button", { name, exact: true });
}

test("TC-NOTI-02-01.1 a double click on mark-as-read sends one toggle and the row is read once", async ({ page }) => {
  const api = await flow(page, "learner");
  const { flip } = bellApi(api);
  api.on("POST", "/notifications/n1/toggle-read", () => {
    flip("n1");
    return { status: 200, body: { success: true, data: {} }, delay: 400 };
  });
  await page.goto(TAB);
  const mark = await rowButton(page, "Sự kiện sắp diễn ra", "Đánh dấu đã đọc");
  await mark.dblclick();

  await expect(await rowButton(page, "Sự kiện sắp diễn ra", "Đánh dấu chưa đọc")).toBeVisible();
  expect(api.to("POST", "/notifications/n1/toggle-read")).toHaveLength(1);
  api.done();
});

test("TC-NOTI-02-01.2 a failed mark-as-read says so and leaves the row unread; trying again works", async ({ page }) => {
  const api = await flow(page, "learner");
  const { flip } = bellApi(api);
  api.on("POST", "/notifications/n1/toggle-read", (_c, n) => {
    if (n === 1) return problem(500, "INTERNAL_ERROR");
    flip("n1");
    return ok({});
  });
  await page.goto(TAB);
  await (await rowButton(page, "Sự kiện sắp diễn ra", "Đánh dấu đã đọc")).click();

  await expect(page.getByText("Chưa cập nhật được thông báo, thử lại")).toBeVisible({ timeout: 3_000 });
  await expect(await rowButton(page, "Sự kiện sắp diễn ra", "Đánh dấu đã đọc")).toBeVisible();

  await (await rowButton(page, "Sự kiện sắp diễn ra", "Đánh dấu đã đọc")).click();
  await expect(await rowButton(page, "Sự kiện sắp diễn ra", "Đánh dấu chưa đọc")).toBeVisible();
  expect(api.to("POST", "/notifications/n1/toggle-read")).toHaveLength(2);
  api.done();
});

test("TC-NOTI-02-02.1 mark all as read sends one request, clears the badge and says so", async ({ page }) => {
  const api = await flow(page, "learner");
  bellApi(api, [N1, { ...N2, isRead: false }]);
  await page.goto("/my-learning");
  await bellButton(page).click();
  await page.getByRole("button", { name: "Đọc tất cả", exact: true }).click();

  await expect(page.getByText("Đã đọc tất cả thông báo")).toBeVisible();
  await expect(bellButton(page)).toHaveAccessibleName("Thông báo");
  expect(api.to("POST", "/notifications/mark-all-read")).toHaveLength(1);
  api.done();
});

test("TC-NOTIR-02-03.1 deleting a notification acts at once: the row goes and no undo is offered", async ({ page }) => {
  const api = await flow(page, "learner");
  bellApi(api);
  await page.goto(TAB);
  await (await rowButton(page, "Đơn hàng mới", "Thêm thao tác")).click();
  await page.getByRole("menuitem", { name: "Xoá thông báo" }).click();

  await expect(page.getByText("Đã xoá thông báo")).toBeVisible();
  await expect(page.getByText("Đơn hàng mới")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hoàn tác" })).toHaveCount(0);
  expect(api.to("DELETE", "/notifications/n2")).toHaveLength(1);
  api.done();
});

test("TC-NOTIR-02-03.2 a failed delete keeps the row and says the action did not go through", async ({ page }) => {
  const api = await flow(page, "learner");
  bellApi(api);
  api.on("DELETE", "/notifications/n2", problem(500, "INTERNAL_ERROR"));
  await page.goto(TAB);
  await (await rowButton(page, "Đơn hàng mới", "Thêm thao tác")).click();
  await page.getByRole("menuitem", { name: "Xoá thông báo" }).click();

  await expect(page.getByText("Chưa thực hiện được. Bạn thử lại nhé.")).toBeVisible();
  await expect(page.getByText("Đơn hàng mới")).toBeVisible();
  api.done();
});

test("TC-NOTI-02-03.3 opening a notification marks it read, closes the panel and goes to its route", async ({ page }) => {
  const api = await flow(page, "learner");
  bellApi(api);
  await page.goto("/my-learning");
  await bellButton(page).click();
  const row = page.getByRole("button", { name: "Sự kiện sắp diễn ra" });
  await expect(row).toBeVisible();
  await row.click();

  await expect(page).toHaveURL(/\/campus$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(api.to("POST", "/notifications/n1/toggle-read")).toHaveLength(1);
  api.done();
});

test("TC-NOTI-01-02.1 Escape closes the open bell and returns focus to the bell", async ({ page }) => {
  const api = await flow(page, "learner");
  bellApi(api);
  await page.goto("/my-learning");
  await bellButton(page).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(bellButton(page)).toBeFocused();
  expect(api.to("POST", /.*/)).toHaveLength(0);
  api.done();
});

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

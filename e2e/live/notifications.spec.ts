import { expect, test } from "@playwright/test";
import { accounts, api, signIn } from "../support/live";
import { json } from "./agent3.helpers";

/** C-10: the learner's notification list; marking one read lowers the unread count, also after a reload. */
const me = accounts("agent3-account-commerce");
const learner = me.learners[3];

test("C-10 Notifications: list, mark one read → unread count drops after reload", async ({ page, request }) => {
  await signIn(page, learner, me.password);
  const a = await api(page, request);
  // setup: a rerun starts with every seeded notification unread again
  expect((await a.post("/notifications/mark-all-unread")).ok()).toBeTruthy();
  const list = await json<{ data: { id: string; title: string }[]; meta: { totalElements: number } }>(await a.get("/notifications?page=1&size=50"), "notifications");
  const total = list.meta.totalElements;
  expect(total).toBeGreaterThan(1);

  await page.goto("/user-profile?tab=notifications");
  await expect(page.getByRole("heading", { name: "Thông báo", level: 2 })).toBeVisible();
  await expect(page.getByText(`${total} chưa đọc · mới nhất trước`)).toBeVisible();
  await expect(page.getByRole("button", { name: `Thông báo, ${total} chưa đọc` })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: list.data[0].title }).first()).toBeVisible();

  // mark the first row read from its own toggle
  const row = page.getByRole("listitem").filter({ hasText: "Chưa đọc" }).first();
  await row.hover();
  const toggled = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/toggle-read"));
  await row.getByRole("button", { name: "Đánh dấu đã đọc" }).click();
  expect((await toggled).ok()).toBeTruthy();
  await expect(page.getByText(`${total - 1} chưa đọc · mới nhất trước`)).toBeVisible();

  await page.reload();
  await expect(page.getByText(`${total - 1} chưa đọc · mới nhất trước`)).toBeVisible();
  await expect(page.getByRole("button", { name: `Thông báo, ${total - 1} chưa đọc` })).toBeVisible();
  const unread = await json<{ data: number }>(await a.get("/notifications/unread-count"), "unread-count");
  expect(unread.data).toBe(total - 1);
});

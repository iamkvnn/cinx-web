import { expect, test } from "@playwright/test";
import { accounts, api, signIn, unique } from "../support/live";
import { json } from "./agent3.helpers";

/** C-01, C-02, C-03, C-05: the learner's own profile, settings, learning profile, owl wardrobe and order history. */
const me = accounts("agent3-account-commerce");
const learner = me.learners[2];

test.beforeEach(async ({ page }) => {
  await signIn(page, learner, me.password);
});

test("C-01 Profile: edit name and bio → kept after reload", async ({ page }) => {
  const name = unique("Hoa Võ");
  const bio = unique("Học để đi làm");
  await page.goto("/user-profile?tab=profile");
  await page.getByLabel("Họ và tên").fill(name);
  await page.getByLabel("Giới thiệu").fill(bio);
  const saved = page.waitForResponse((r) => r.request().method() === "PUT" && /\/profiles\/(?!me\/)[^/]+$/.test(r.url()));
  await page.getByRole("button", { name: "Lưu hồ sơ", exact: true }).click();
  expect((await saved).ok()).toBeTruthy();
  await expect(page.getByText("Đã lưu · vừa xong")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Họ và tên")).toHaveValue(name);
  await expect(page.getByLabel("Giới thiệu")).toHaveValue(bio);
  // the learner card beside the form shows the saved name
  await expect(page.getByText(name).first()).toBeVisible();
});

test("C-02 Settings: display and privacy switches are kept after reload", async ({ page }) => {
  // Hiển thị: the decorative-effects switch applies at once
  await page.goto("/user-profile?tab=display");
  const effects = page.getByRole("switch", { name: "Hiệu ứng trang trí" });
  await expect(effects).toBeEnabled();
  const effectsWas = await effects.getAttribute("aria-checked");
  const saveEffects = page.waitForResponse((r) => r.request().method() === "PUT" && r.url().endsWith("/profiles/me/effects"));
  await effects.click();
  expect((await saveEffects).ok()).toBeTruthy();
  const flipped = effectsWas === "true" ? "false" : "true";
  await expect(effects).toHaveAttribute("aria-checked", flipped);
  await page.reload();
  await expect(page.getByRole("switch", { name: "Hiệu ứng trang trí" })).toHaveAttribute("aria-checked", flipped);

  // Hồ sơ học tập › Quyền riêng tư: the usage-statistics switch
  await page.goto("/user-profile?tab=learning");
  const usage = page.getByRole("switch", { name: "Thống kê sử dụng" });
  await expect(usage).toBeEnabled();
  const usageWas = await usage.getAttribute("aria-checked");
  const saveUsage = page.waitForResponse((r) => r.request().method() === "PUT" && r.url().endsWith("/profiles/me/learning-profile"));
  await usage.click();
  expect((await saveUsage).ok()).toBeTruthy();
  const usageFlipped = usageWas === "true" ? "false" : "true";
  await expect(usage).toHaveAttribute("aria-checked", usageFlipped);
  await page.reload();
  await expect(page.getByRole("switch", { name: "Thống kê sử dụng" })).toHaveAttribute("aria-checked", usageFlipped);
});

test("C-03 Learning profile edit is kept; owl wardrobe change is kept", async ({ page }) => {
  // Hồ sơ học tập: a different daily-minutes answer
  await page.goto("/user-profile?tab=learning");
  const minutes = page.getByRole("radiogroup", { name: "Mỗi ngày bạn dành được bao lâu?" });
  await expect(minutes).toBeVisible({ timeout: 30_000 });
  const unchosen = minutes.getByRole("radio", { checked: false });
  await expect(unchosen.first()).toBeVisible();
  const pick = (await unchosen.first().innerText()).trim();
  await unchosen.first().click();
  await page.getByRole("button", { name: "Lưu hồ sơ học tập" }).click();
  await expect(page.getByText("Đã lưu hồ sơ học tập.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radiogroup", { name: "Mỗi ngày bạn dành được bao lâu?" }).getByRole("radio", { name: pick })).toBeChecked();

  // Cú của tôi: wear another unlocked item
  await page.goto("/user-profile?tab=owl");
  await expect(page.getByRole("heading", { name: "Cú của tôi", level: 2 })).toBeVisible();
  const openTiles = page.getByRole("button", { pressed: false }).filter({ hasText: "Đã mở" });
  await expect(openTiles.first()).toBeVisible();
  const label = (await openTiles.first().locator("b").innerText()).trim();
  await openTiles.first().click();
  await page.getByRole("button", { name: "Mặc cho cú" }).click();
  await expect(page.getByText("Đã mặc cho cú.")).toBeVisible();
  await page.reload();
  const worn = page.getByRole("button").filter({ hasText: label }).filter({ hasText: "Đang mặc" });
  await expect(worn.first()).toBeVisible();
});

test("C-05 Orders: the list shows seeded orders and an order page opens", async ({ page, request }) => {
  const a = await api(page, request);
  const seeded = await json<{ data: { id: string; status: string; items: { title: string }[] }[] }>(await a.get("/orders"), "orders");
  expect(seeded.data.length).toBeGreaterThan(0);
  const paid = seeded.data.find((o) => o.status === "PAID")!;

  await page.goto("/user-profile?tab=purchase-history");
  await expect(page.getByRole("heading", { name: "Lịch sử mua", level: 2 })).toBeVisible();
  await expect(page.getByText(`${seeded.data.length} đơn`)).toBeVisible();
  await expect(page.getByText("Đã thanh toán").first()).toBeVisible();

  const code = `OD-${paid.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;
  await page.getByRole("button", { name: new RegExp(code) }).click();
  await page.getByRole("link", { name: "Xem đơn" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/orders/${paid.id}`));
  await expect(page.getByText("THANH TOÁN THÀNH CÔNG")).toBeVisible();
  await expect(page.getByText(code)).toBeVisible();
  await expect(page.getByText(paid.items[0].title).first()).toBeVisible();
});

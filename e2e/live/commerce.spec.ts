import { expect, test, type Page } from "@playwright/test";
import { accounts, api, signIn } from "../support/live";
import { addToCart, buyableCourses, cancelPendingOrders, captureProviderNavigation, clearCart, json, sellPrice, vnd } from "./agent3.helpers";

/** C-04, C-06…C-09: wishlist, cart, voucher, checkout up to the payment gateway's sandbox page. Never completes a payment. */
const me = accounts("agent3-account-commerce");
const learner = me.learners[0];
const APP_HOSTS = ["localhost:5176", "localhost:9095", "localhost:8180"];

test.beforeEach(async ({ page, request }) => {
  await signIn(page, learner, me.password);
  const a = await api(page, request);
  await clearCart(a);
  await cancelPendingOrders(a);
});

test.afterEach(async ({ page, request }) => {
  const a = await api(page, request).catch(() => null);
  if (a) { await clearCart(a); await cancelPendingOrders(a); }
});

test("C-04 Wishlist: add from a course page → listed in the profile; remove → gone", async ({ page, request }) => {
  const a = await api(page, request);
  const [course] = await buyableCourses(a, 1);

  await page.goto(`/courses/${course.id}`);
  await page.getByRole("button", { name: "Yêu thích", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Bỏ yêu thích", exact: true }).first()).toBeVisible();
  const saved = await json<{ data: { courseId: string }[] }>(await a.get("/wishlist"), "wishlist");
  expect(saved.data.map((w) => w.courseId)).toContain(course.id);

  await page.goto("/user-profile?tab=wishlist");
  await expect(page.getByRole("heading", { name: "Yêu thích", level: 2 })).toBeVisible();
  await expect(page.getByRole("link", { name: course.title })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: course.title })).toBeVisible();

  await page.getByRole("button", { name: `Bỏ yêu thích: ${course.title}` }).click();
  await expect(page.getByRole("link", { name: course.title })).toBeHidden();
  await expect(page.getByText("Chưa có khoá yêu thích")).toBeVisible();
  const after = await json<{ data: { courseId: string }[] }>(await a.get("/wishlist"), "wishlist");
  expect(after.data.map((w) => w.courseId)).not.toContain(course.id);
});

test("C-06 Cart: add two courses, remove one → total updates; kept after reload", async ({ page, request }) => {
  const a = await api(page, request);
  const [first, second] = await buyableCourses(a, 2);

  for (const course of [first, second]) {
    await page.goto(`/courses/${course.id}`);
    await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).first().click();
    await expect(page.getByText("Đã thêm vào giỏ")).toBeVisible();
  }

  await page.goto("/cart");
  await expect(page.getByText("2 khoá học").first()).toBeVisible();
  await expect(page.getByRole("button", { name: `Xoá ${first.title} khỏi giỏ` })).toBeVisible();
  await expect(page.getByRole("button", { name: `Xoá ${second.title} khỏi giỏ` })).toBeVisible();
  const summary = page.getByRole("heading", { name: "Tóm tắt" }).locator("..");
  await expect(summary).toContainText(vnd(sellPrice(first) + sellPrice(second)));

  await page.getByRole("button", { name: `Xoá ${first.title} khỏi giỏ` }).click();
  await expect(page.getByRole("button", { name: `Xoá ${first.title} khỏi giỏ` })).toBeHidden();
  await expect(summary).toContainText(vnd(sellPrice(second)));

  await page.reload();
  await expect(page.getByRole("button", { name: `Xoá ${second.title} khỏi giỏ` })).toBeVisible();
  await expect(page.getByRole("button", { name: `Xoá ${first.title} khỏi giỏ` })).toBeHidden();
  await expect(summary).toContainText(vnd(sellPrice(second)));
  const cart = await json<{ data: { courseId: string }[] }>(await a.get("/cart"), "cart");
  expect(cart.data.map((l) => l.courseId)).toEqual([second.id]);
});

test("C-07 Coupon: an invalid code is refused by the server; a valid seeded voucher lowers the total", async ({ page, request }) => {
  const a = await api(page, request);
  const [first, second] = await buyableCourses(a, 2);
  await addToCart(a, first.id);
  await addToCart(a, second.id);
  const subtotal = sellPrice(first) + sellPrice(second);

  await page.goto("/cart");
  const summary = page.getByRole("heading", { name: "Tóm tắt" }).locator("..");
  await expect(summary).toContainText(vnd(subtotal));
  const box = page.getByRole("textbox", { name: "Nhập mã giảm giá" });

  const missing = page.waitForResponse((r) => r.url().includes("/vouchers") && r.request().method() !== "OPTIONS");
  await box.fill("KHONGTONTAI");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  expect((await missing).status()).toBe(404);
  await expect(page.getByText("Mã KHONGTONTAI không tồn tại.")).toBeVisible();
  await expect(summary).toContainText(vnd(subtotal));

  const expired = page.waitForResponse((r) => r.url().includes("/vouchers") && r.request().method() !== "OPTIONS");
  await box.fill("HETHAN10");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  expect((await expired).ok()).toBeFalsy();
  await expect(page.getByText("Mã HETHAN10 đã hết hạn. Thử mã khác nhé.")).toBeVisible();

  // HOCVUI20: 20 %, capped at 200.000đ, no minimum (seed)
  const discount = Math.min(Math.round(subtotal * 0.2), 200_000);
  await box.fill("HOCVUI20");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText(`Giảm ${vnd(discount)}`)).toBeVisible();
  await expect(summary).toContainText(vnd(subtotal - discount));

  await page.getByRole("button", { name: "Bỏ voucher" }).click();
  await expect(summary).toContainText(vnd(subtotal));
});

/** Checks out one course through the UI and returns the pending order's path (/orders/:id). */
async function placeOrderThroughUi(page: Page, method: "VNPay" | "Ví MoMo") {
  await page.goto("/cart");
  await page.getByRole("link", { name: "Tiến hành thanh toán" }).first().click();
  await expect(page).toHaveURL(/\/checkout/);
  await page.getByRole("radio", { name: new RegExp(method) }).click();
  await page.getByRole("button", { name: /^Đặt hàng/ }).first().click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+\?method=/);
  await expect(page.getByRole("heading", { name: "Hoàn tất thanh toán để vào học" })).toBeVisible();
  return new URL(page.url()).pathname;
}

test("C-08 Checkout → order created and pending; cart emptied", async ({ page, request }) => {
  const a = await api(page, request);
  const [course] = await buyableCourses(a, 1);
  await addToCart(a, course.id);

  const order = await placeOrderThroughUi(page, "Ví MoMo");
  await expect(page).toHaveURL(/method=momo/);
  await expect(page.getByText("Chờ thanh toán").first()).toBeVisible();
  await expect(page.getByText(vnd(sellPrice(course))).first()).toBeVisible();

  const cart = await json<{ data: unknown[] }>(await a.get("/cart"), "cart");
  expect(cart.data).toHaveLength(0);
  const orders = await json<{ data: { id: string; status: string; totalAmount: number }[] }>(await a.get("/orders"), "orders");
  const placed = orders.data.find((o) => order.endsWith(o.id));
  expect(placed?.status).toBe("PENDING");
  expect(placed?.totalAmount).toBe(sellPrice(course));

  await page.goto("/user-profile?tab=purchase-history");
  await expect(page.getByText("Chờ thanh toán").first()).toBeVisible();
});

// Needs sandbox credentials in the local commerce service; without them the gateway answers 400 and the case skips.
for (const gateway of [{ label: "Ví MoMo", host: /momo/i }, { label: "VNPay", host: /vnpay/i }]) {
  test(`C-08 Pay with ${gateway.label} → redirect to the sandbox page; the order stays pending`, async ({ page, request }) => {
    const a = await api(page, request);
    const [course] = await buyableCourses(a, 1);
    await addToCart(a, course.id);
    const order = await placeOrderThroughUi(page, gateway.label as "VNPay" | "Ví MoMo");

    // the app leaves for the gateway; the navigation is recorded and stopped there, never completed
    const navigations = captureProviderNavigation(page, APP_HOSTS);
    const payment = page.waitForResponse((r) => /\/orders\/[^/]+\/payments$/.test(r.url()) && r.request().method() === "POST");
    await page.getByRole("button", { name: "Thanh toán", exact: true }).click();
    const answer = await payment;
    test.skip(answer.status() === 400, `${gateway.label} is not configured on this stack (the gateway answers 400 "payment method is not available")`);
    expect(answer.ok()).toBeTruthy();
    await expect.poll(() => navigations.length, { timeout: 30_000 }).toBeGreaterThan(0);
    expect(new URL(navigations[0]).host).toMatch(gateway.host);

    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.goto(order);
    await expect(page.getByRole("heading", { name: "Hoàn tất thanh toán để vào học" })).toBeVisible();
  });
}

test("C-09 Payment cancel page: nothing charged, the order stays pending, links lead back", async ({ page, request }) => {
  const a = await api(page, request);
  const [course] = await buyableCourses(a, 1);
  await addToCart(a, course.id);
  const order = await placeOrderThroughUi(page, "VNPay");

  // where a gateway sends a customer who backed out
  await page.goto("/payment/cancel");
  await expect(page.getByRole("heading", { name: "Thanh toán chưa hoàn tất" })).toBeVisible();
  await expect(page.getByText("Không có khoản tiền nào bị trừ và chưa có khoá nào được mở.")).toBeVisible();

  const orders = await json<{ data: { id: string; status: string }[] }>(await a.get("/orders"), "orders");
  expect(orders.data.find((o) => order.endsWith(o.id))?.status).toBe("PENDING");

  // the pending order is still payable from the purchase history
  await page.goto("/user-profile?tab=purchase-history");
  await expect(page.getByText("Chờ thanh toán").first()).toBeVisible();
  await page.getByRole("link", { name: "Thanh toán", exact: true }).click();
  await expect(page).toHaveURL(order);
  await expect(page.getByRole("heading", { name: "Hoàn tất thanh toán để vào học" })).toBeVisible();

  await page.goto("/payment/cancel");
  await page.getByRole("link", { name: "Về giỏ hàng" }).click();
  await expect(page).toHaveURL(/\/cart$/);
});

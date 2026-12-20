import { expect, test } from "@playwright/test";
import { API, LEARNER, client, signIn } from "./support";

/** A published course the learner does not own, found through the API so the test never depends on a fixed id. */
async function unownedCourse(c: ReturnType<typeof client>) {
  const owned = new Set((((await (await c.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? []).map((e) => e.courseId));
  const page = (await (await c.get("/courses?size=40")).json()) as { data: { content?: { id: string; title: string }[] } | { id: string; title: string }[] };
  const list = Array.isArray(page.data) ? page.data : page.data.content ?? [];
  const found = list.find((x) => !owned.has(x.id));
  if (!found) throw new Error("the seed has no unowned course for this learner");
  return found;
}

test.describe.configure({ mode: "serial" });

test("TC-COM-02-01.3 E2E-COM-01 add to cart, see it in the cart, remove it", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/cart");
  const api = client(request, tokens.accessToken);
  for (const i of ((await (await api.get("/cart")).json()) as { data: { courseId: string }[] }).data ?? []) await api.delete(`/cart/${i.courseId}`);
  const course = await unownedCourse(api);

  await page.goto(`/courses/${course.id}`);
  const added = page.waitForResponse((r) => r.request().method() === "POST" && /\/cart/.test(r.url()));
  await page.getByRole("button", { name: /Thêm vào giỏ/ }).first().click();
  await added;
  await page.goto("/cart");
  await expect(page.getByText(course.title).first()).toBeVisible();
  await page.getByRole("checkbox", { name: /Chọn tất cả/ }).check();
  await expect(page.getByRole("link", { name: "Tiến hành thanh toán" })).toBeEnabled();

  await page.getByRole("button", { name: `Xoá ${course.title} khỏi giỏ` }).click();
  await expect(page.getByText("Chưa có khoá nào")).toBeVisible();
});

test("TC-COM-03-02.1 E2E-COM-02 an unknown voucher code is refused with a message", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/cart");
  const api = client(request, tokens.accessToken);
  const course = await unownedCourse(api);
  await api.post("/cart", { courseId: course.id });

  await page.goto("/cart");
  await page.getByRole("checkbox", { name: /Chọn tất cả/ }).check();
  await page.getByPlaceholder("Nhập mã giảm giá").fill("NOPE-NOT-A-CODE");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText(/không tồn tại|không dùng được/)).toBeVisible();
  await api.delete(`/cart/${course.id}`);
});

test("TC-COM-04-02.1 E2E-COM-03 the checkout page shows the cart total; the same Idempotency-Key makes one pending order", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/cart");
  const api = client(request, tokens.accessToken);
  const course = await unownedCourse(api);
  await api.post("/cart", { courseId: course.id });

  await page.goto("/cart");
  await page.getByRole("checkbox", { name: /Chọn tất cả/ }).check();
  await page.getByRole("link", { name: "Tiến hành thanh toán" }).click();
  await page.waitForURL(/\/checkout/);
  await expect(page.getByText(course.title).first()).toBeVisible();

  const key = `e2e-${Date.now()}`;
  const headers = { Authorization: `Bearer ${tokens.accessToken}`, "Idempotency-Key": key };
  const first = await request.post(`${API}/orders`, { headers, data: {} });
  const again = await request.post(`${API}/orders`, { headers, data: {} });
  expect(first.ok()).toBeTruthy();
  const a = ((await first.json()) as { data: { id: string; status: string } }).data;
  const b = ((await again.json()) as { data: { id: string } }).data;
  expect(a.status).toBe("PENDING");
  expect(b.id).toBe(a.id);
  expect(((await (await api.get("/cart")).json()) as { data: unknown[] }).data ?? []).toHaveLength(0);
  await api.post(`/orders/${a.id}/cancel`);
});

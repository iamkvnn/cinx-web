import { expect, test } from "@playwright/test";
import { flow, ok } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (catalog-purchase): TC-<US>-<n>, edge TC-<US>-<n>.<k>.

const PROFILE = { id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", status: "ACTIVE" };

const CART = [
  { id: "ci-1", courseId: "c-py", title: "Python cơ bản", price: 299000, addedAt: "2026-12-20T09:00:00Z", sellable: true, owned: false },
  { id: "ci-2", courseId: "c-js", title: "JavaScript nâng cao", price: 399000, addedAt: "2026-12-20T09:01:00Z", sellable: true, owned: true },
  { id: "ci-3", courseId: "c-old", title: "Khoá đã ngừng bán", price: 100000, addedAt: "2026-12-20T09:02:00Z", sellable: false, owned: false },
];

test("TC-COM-08-03 the cart opens with nothing ticked, checkout is off until a course is ticked, and an owned or unsellable line cannot be ticked", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok(PROFILE));
  api.quietGets();
  api.on("GET", "/cart", ok(CART));
  api.on("GET", "/wishlist", ok([]));
  await page.goto("/cart");

  await expect(page.getByRole("checkbox", { name: "Chọn Python cơ bản để thanh toán" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Chọn JavaScript nâng cao để thanh toán" })).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: "Chọn Khoá đã ngừng bán để thanh toán" })).toBeDisabled();
  const proceed = page.getByRole("link", { name: "Tiến hành thanh toán" }).first();
  await expect(proceed).toHaveAttribute("aria-disabled", "true");

  await page.getByRole("checkbox", { name: "Chọn Python cơ bản để thanh toán" }).check();

  await expect(proceed).toHaveAttribute("href", /courses=c-py/);
  expect(api.to("POST", "/orders")).toHaveLength(0);
  api.done();
});

test("TC-COM-08-03.1 a ticked course stays ticked after a reload in the same tab", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok(PROFILE));
  api.quietGets();
  api.on("GET", "/cart", ok(CART));
  api.on("GET", "/wishlist", ok([]));
  await page.goto("/cart");
  const python = page.getByRole("checkbox", { name: "Chọn Python cơ bản để thanh toán" });
  await python.check();

  await page.reload();

  await expect(page.getByRole("checkbox", { name: "Chọn Python cơ bản để thanh toán" })).toBeChecked();
  api.done();
});

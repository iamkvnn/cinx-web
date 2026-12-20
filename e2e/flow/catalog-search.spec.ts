import { expect, test } from "@playwright/test";
import { flow, ok, page as listPage } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (catalog-purchase): TC-<US>-<n>, edge TC-<US>-<n>.<k>.

const PROFILE = { id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", status: "ACTIVE" };

const COURSES = [
  { id: "c-py", title: "Python cơ bản", description: "Học Python từ đầu", price: 299000, instructor: { id: "i-ha", name: "Nguyễn Thu Hà" }, rating: 4.6 },
  { id: "c-js", title: "JavaScript nâng cao", description: "Closure và promise", price: 399000, instructor: { id: "i-ha", name: "Nguyễn Thu Hà" }, rating: 4.2 },
];

test("TC-COM-01-01 a guest opens /courses and the list shows, with no sign-in", async ({ page }) => {
  const api = await flow(page, "guest");
  api.quietGets();
  api.on("GET", "/courses", listPage(COURSES));
  await page.goto("/courses");

  await expect(page.getByText("Python cơ bản").first()).toBeVisible();
  await expect(page).toHaveURL(/\/courses$/);
  expect(api.to("GET", "/courses").length).toBeGreaterThan(0);
  api.done();
});

test("TC-COM-01-02 a typed query is sent as GET /courses?query= and the results show only the match", async ({ page }) => {
  const api = await flow(page, "guest");
  api.quietGets();
  api.on("GET", "/courses", (call) => listPage(call.query.get("query") === "Python" ? [COURSES[0]] : COURSES));
  await page.goto("/courses");
  await expect(page.getByText("JavaScript nâng cao").first()).toBeVisible();

  await page.getByRole("main").getByRole("searchbox").fill("Python");

  await expect(page.getByText("Kết quả cho “Python”")).toBeVisible();
  await expect(page.getByText("JavaScript nâng cao")).toHaveCount(0);
  expect(api.to("GET", "/courses").some((c) => c.query.get("query") === "Python")).toBe(true);
  api.done();
});

test("TC-COM-01-02.1 clearing the search box drops the query and the full list comes back", async ({ page }) => {
  const api = await flow(page, "guest");
  api.quietGets();
  api.on("GET", "/courses", (call) => listPage(call.query.get("query") === "Python" ? [COURSES[0]] : COURSES));
  await page.goto("/courses");
  const box = page.getByRole("main").getByRole("searchbox");
  await box.fill("Python");
  await expect(page.getByText("JavaScript nâng cao")).toHaveCount(0);

  await box.fill("");

  await expect(page.getByText("JavaScript nâng cao").first()).toBeVisible();
  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.getByText("Kết quả cho")).toHaveCount(0);
  api.done();
});

test("TC-COM-02-01.1 a card for a course the learner neither owns nor carts shows the add button and the heart under its price, and hover opens no preview", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok(PROFILE));
  api.quietGets();
  api.on("GET", "/courses", listPage(COURSES));
  api.on("GET", "/cart", ok([]));
  api.on("GET", "/wishlist", ok([]));
  api.on("GET", "/enrollments", ok([]));
  await page.goto("/courses");

  const card = page.locator("article").filter({ hasText: "Python cơ bản" }).first();
  await expect(card.getByRole("button", { name: "Thêm vào giỏ" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Thêm vào yêu thích" })).toBeVisible();
  await card.hover();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  api.done();
});

test("TC-COM-02-03 a card follows the cart and the owned state: the cart link for a carted course, Vào học and no heart for an owned one", async ({ page }) => {
  const api = await flow(page, "learner");
  api.on("GET", "/profiles/me", ok(PROFILE));
  api.quietGets();
  api.on("GET", "/courses", listPage(COURSES));
  api.on("GET", "/cart", ok([{ id: "ci-1", courseId: "c-py", title: "Python cơ bản", price: 299000, addedAt: "2026-12-20T09:00:00Z", sellable: true, owned: false }]));
  api.on("GET", "/wishlist", ok([]));
  api.on("GET", "/enrollments", ok([{ id: "e-js", courseId: "c-js", grantedAt: "2026-12-01T00:00:00Z" }]));
  await page.goto("/courses");

  const carted = page.locator("article").filter({ hasText: "Python cơ bản" }).first();
  await expect(carted.getByRole("link", { name: "Xem giỏ hàng" })).toHaveAttribute("href", "/cart");
  await expect(carted.getByRole("button", { name: "Thêm vào giỏ" })).toHaveCount(0);

  const owned = page.locator("article").filter({ hasText: "JavaScript nâng cao" }).first();
  await expect(owned.getByRole("link", { name: "Vào học" })).toBeVisible();
  await expect(owned.getByRole("button", { name: "Thêm vào yêu thích" })).toHaveCount(0);
  api.done();
});

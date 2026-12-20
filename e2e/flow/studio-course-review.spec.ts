import { expect, test, type Page } from "@playwright/test";
import { flow, ok, page as listPage, problem, type Api } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const WAITING = {
  id: "c-1", title: "Khoá thử", description: "Mô tả", thumbnailUrl: null, categoryName: "Lập trình", lifecycle: "IN_REVIEW",
  hasPendingChanges: false, myRole: "OWNER", ownerId: "u-instructor", ownerName: "Nguyễn Thu Hà", lessonCount: 1,
};
const DRAFT = { ...WAITING, lifecycle: "DRAFT" };

/** The course list with one course waiting for approval; `after` is what the list shows once the withdraw went through. */
async function openList(page: Page, withdraw: (api: Api) => void, after = DRAFT) {
  const api = await flow(page, "instructor");
  api.quietGets(problem(404, "NOT_FOUND"));
  api.on("GET", "/profiles/me", ok({ id: "u-instructor", name: "Nguyễn Thu Hà", email: "thuha@example.com", roles: ["LEARNER", "INSTRUCTOR"] }));
  api.on("GET", "/learning/instructor/courses", (_c, n) => listPage([n === 1 ? WAITING : after]));
  api.on("GET", "/courses/categories", ok([]));
  api.on("GET", "/courses/collaborators/invitations", ok([]));
  withdraw(api);
  await page.goto("/instructor/courses");
  await expect(page.getByText("Khoá thử").first()).toBeVisible();
  return api;
}

async function chooseWithdraw(page: Page) {
  await page.getByRole("link", { name: "Khoá thử" }).first().hover();
  await page.getByRole("button", { name: "Thao tác khác" }).first().click();
  await page.getByRole("menuitem", { name: "Rút yêu cầu duyệt" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("TC-STU-03-02 withdrawing a course that waits for approval asks first, then sends it back to draft", async ({ page }) => {
  const api = await openList(page, (a) => a.on("POST", "/courses/c-1/withdraw", ok({ ...WAITING, lifecycle: "DRAFT" })));
  await chooseWithdraw(page);
  await page.getByRole("button", { name: "Rút yêu cầu", exact: true }).click();

  await expect(page.getByText("Đã rút yêu cầu duyệt")).toBeVisible();
  expect(api.to("POST", "/courses/c-1/withdraw")).toHaveLength(1);
  await expect.poll(() => api.to("GET", "/learning/instructor/courses").length).toBeGreaterThanOrEqual(2);
  api.done();
});

test("TC-STU-03-02.1 a double click on the confirm sends one withdraw", async ({ page }) => {
  const api = await openList(page, (a) => a.on("POST", "/courses/c-1/withdraw", { ...ok(DRAFT), delay: 600 }));
  await chooseWithdraw(page);
  await page.getByRole("button", { name: "Rút yêu cầu", exact: true }).dblclick();

  await expect(page.getByText("Đã rút yêu cầu duyệt")).toBeVisible();
  expect(api.to("POST", "/courses/c-1/withdraw")).toHaveLength(1);
  api.done();
});

test("TC-STU-03-02.2 Esc closes the confirm and nothing is withdrawn", async ({ page }) => {
  const api = await openList(page, () => undefined);
  await chooseWithdraw(page);
  await page.keyboard.press("Escape");

  await expect(page.getByRole("dialog")).toBeHidden();
  expect(api.to("POST", "/courses/c-1/withdraw")).toHaveLength(0);
  api.done();
});

test("TC-STU-03-02.3 a failed withdraw says so, and trying again works", async ({ page }) => {
  const api = await openList(page, (a) => a.on("POST", "/courses/c-1/withdraw", (_c, n) => (n === 1 ? problem(500, "INTERNAL") : ok(DRAFT))), WAITING);
  await chooseWithdraw(page);
  await page.getByRole("button", { name: "Rút yêu cầu", exact: true }).click();
  await expect(page.getByText("Chưa làm được, thử lại")).toBeVisible();
  // the confirm stays open after a failure, so the same button retries
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.getByRole("button", { name: "Rút yêu cầu", exact: true }).click();
  await expect(page.getByText("Đã rút yêu cầu duyệt")).toBeVisible();
  expect(api.to("POST", "/courses/c-1/withdraw")).toHaveLength(2);
  api.done();
});

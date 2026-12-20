import { expect, test } from "@playwright/test";
import { flow, ok, page, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

const ZONE = {
  id: "z-1", title: "Khu Toán", subtitle: "Ôn thi đại học", ownerId: "u-instructor", ownerName: "Nguyễn Thu Hà",
  capacity: 30, online: 2, sessions: 0, open: true, canEnter: true,
};

/** The instructor's zone with a plan of five quiz games and four events a month, of which four are already used. */
const MINE = {
  zone: ZONE,
  plan: { host: true, capacity: 30, quizSessions: 5, eventsScheduled: 4, lectureHall: true, leaderboard: false },
  usage: { quizSessions: 2, eventsScheduled: 4 },
  stats: { learners: 12, quizGames: 3, avgPlayers: 6 },
  canHost: true,
};

/** The lobby reads that the studio page also makes; nothing is scheduled in them. */
function lobby(api: Awaited<ReturnType<typeof flow>>) {
  api.on("GET", "/campus/presence", ok({ plaza: [], zones: [], clubs: [] }));
  api.on("GET", "/campus/zones", ok([]));
  api.on("GET", "/campus/events", ok([]));
  api.on("GET", "/profiles/me", ok({ id: "u-instructor", name: "Nguyễn Thu Hà", email: "thuha@example.com" }));
  // the layout's side reads (notifications, wardrobe, inbox) do not matter to the studio; empty answers keep the shell quiet
  api.on("GET", "/notifications", page([]));
  api.on("GET", "/notifications/unread-count", ok({ count: 0 }));
  api.on("GET", "/profiles/me/learning-profile", ok({}));
  api.on("GET", "/learning/owl/wardrobe", ok({ items: [] }));
  api.on("GET", "/learning/instructor/inbox/summary", ok({}));
}

test("TC-CMP-09-02 the studio shows the zone, the plan and this month's use, and no schedule once the events are used up", async ({ page }) => {
  const api = await flow(page, "instructor");
  lobby(api);
  api.on("GET", "/campus/zones/mine", ok(MINE));
  await page.goto("/instructor/campus");

  await expect(page.getByRole("heading", { level: 1, name: "Khu Toán" })).toBeVisible();
  await expect(page.getByText("30 người cùng lúc")).toBeVisible();
  await expect(page.getByText("còn 3", { exact: true })).toBeVisible();
  await expect(page.getByText("Đã dùng hết", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lên lịch", exact: true })).toBeDisabled();
  expect(api.to("GET", "/campus/zones/mine")).toHaveLength(1);
  api.done();
});

test("TC-CMP-09-02.1 a failed read shows the error, and Retry loads the zone", async ({ page }) => {
  const api = await flow(page, "instructor");
  lobby(api);
  // the client retries a 5xx once on its own, so the first two reads fail and the Retry click gets the zone
  api.on("GET", "/campus/zones/mine", (_c, n) => (n <= 2 ? problem(500, "INTERNAL") : ok(MINE)));
  await page.goto("/instructor/campus");

  await expect(page.getByText("Không tải được khu campus")).toBeVisible();
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Khu Toán" })).toBeVisible();
  expect(api.to("GET", "/campus/zones/mine").length).toBeGreaterThanOrEqual(3);
  api.done();
});

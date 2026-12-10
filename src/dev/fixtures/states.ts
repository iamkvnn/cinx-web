import { inboxEmpty, overviewZero } from "@/dev/gallery/mocks/studio-data";
import { ok, paged, problem } from "./envelope";
import { INSTRUCTOR_NEW } from "./instructors";
import type { FixtureContext, FixtureReply, FixtureRoute } from "./types";

/** Each page's main data: what turns empty, fails or hangs in the matching state. */
const MAIN: { method: string; path: string | RegExp; empty: () => FixtureReply }[] = [
  { method: "GET", path: "/learning/study-plan", empty: () => problem(404, "No study plan") },
  { method: "GET", path: "/learning/my-courses", empty: () => ok([]) },
  { method: "GET", path: "/learning/paths", empty: () => ok([]) },
  { method: "GET", path: /^\/courses\/([^/]+)\/curriculum$/, empty: () => ok({ courseId: "c-react", sections: [] }) },
  { method: "GET", path: /^\/courses\/([^/]+)\/draft\/curriculum$/, empty: () => ok({ courseId: "c-db", sections: [] }) },
  { method: "GET", path: "/learning/instructor/overview", empty: () => ok(overviewZero) },
  { method: "GET", path: "/learning/instructor/inbox", empty: () => ok(inboxEmpty) },
  { method: "GET", path: "/courses", empty: () => paged([], 12) },
  { method: "GET", path: /^\/courses\/(?!categories$|stats\/|ids$)([^/]+)$/, empty: () => problem(404, "Course not found") },
  { method: "GET", path: /^\/instructors\/([^/]+)$/, empty: () => ok(INSTRUCTOR_NEW) },
  { method: "GET", path: "/cart", empty: () => ok([]) },
  { method: "GET", path: /^\/orders\/([^/]+)$/, empty: () => problem(404, "Order not found") },
  { method: "GET", path: "/notifications", empty: () => paged([], 20) },
  { method: "GET", path: "/notifications/unread-count", empty: () => ok(0) },
  { method: "GET", path: "/orders", empty: () => paged([]) },
  { method: "GET", path: "/learning/reviews/today", empty: () => ok({ dueTotal: 0, dailyCap: 20, items: [] }) },
  { method: "GET", path: "/learning/owl/wardrobe", empty: () => ok({ equipped: { palette: null, head: null, face: null, effect: null, hold: null }, items: [], highestStreak: 0 }) },
];

/** Overrides for the non-default states; checked before the page fixtures, so they win. */
export function stateRoutes({ state }: FixtureContext): FixtureRoute[] {
  if (state === "default") return [];
  return MAIN.map(({ method, path, empty }) => ({
    method,
    path,
    reply: () => (state === "empty" ? empty() : state === "error" ? problem(500, "Preview error") : "never"),
  }));
}

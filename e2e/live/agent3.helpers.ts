import { expect, type Page } from "@playwright/test";
import type { api } from "../support/live";

type Api = Awaited<ReturnType<typeof api>>;
type Course = { id: string; title: string; price: number; discountedPrice?: number | null };

/** The price the app shows, as `formatVnd` writes it. */
export const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
export const sellPrice = (c: Course) => c.discountedPrice ?? c.price;

export async function json<T = any>(res: { ok(): boolean; status(): number; json(): Promise<unknown> }, what: string): Promise<T> {
  expect(res.ok(), `${what} answered ${res.status()}`).toBeTruthy();
  return (await res.json()) as T;
}

/** Empties the learner's cart and wishlist through the gateway so a rerun starts clean. */
export async function clearCart(a: Api) {
  const cart = await json<{ data: { courseId: string }[] }>(await a.get("/cart"), "cart");
  for (const line of cart.data) await a.delete(`/cart/${line.courseId}`);
  const wish = await json<{ data: { courseId: string }[] }>(await a.get("/wishlist"), "wishlist");
  for (const item of wish.data) await a.delete(`/wishlist/${item.courseId}`);
}

/** Cancels every pending order of the learner (orders this suite placed), so reruns leave no waiting orders. */
export async function cancelPendingOrders(a: Api) {
  const orders = await json<{ data: { id: string; status: string }[] }>(await a.get("/orders"), "orders");
  for (const order of orders.data.filter((o) => o.status === "PENDING")) await a.post(`/orders/${order.id}/cancel`);
}

/** `n` published, paid courses the learner does not own, in a stable order. */
export async function buyableCourses(a: Api, n: number): Promise<Course[]> {
  const owned = new Set((await json<{ data: { courseId: string }[] }>(await a.get("/enrollments"), "enrollments")).data.map((e) => e.courseId));
  const list = await json<{ data: Course[] }>(await a.get("/courses?page=1&size=40"), "courses");
  const picked = list.data.filter((c) => !owned.has(c.id) && c.price > 0).sort((x, y) => x.id.localeCompare(y.id)).slice(0, n);
  expect(picked.length, "enough buyable seeded courses").toBe(n);
  return picked;
}

/** Puts a course into the cart through the gateway (setup only; the journeys under test use the UI). */
export async function addToCart(a: Api, courseId: string) {
  const res = await a.post("/cart", { courseId });
  expect(res.ok(), `add ${courseId} to cart`).toBeTruthy();
}

/** The Keycloak/gateway/app hosts a page may legitimately load; anything else a main-frame navigation reaches is a gateway. */
export function captureProviderNavigation(page: Page, appHosts: string[]) {
  const seen: string[] = [];
  void page.route(
    (url) => !appHosts.includes(url.host),
    async (route) => {
      const req = route.request();
      if (req.isNavigationRequest() && req.frame() === page.mainFrame()) {
        seen.push(req.url());
        await route.abort();
      } else {
        await route.continue();
      }
    },
  );
  return seen;
}

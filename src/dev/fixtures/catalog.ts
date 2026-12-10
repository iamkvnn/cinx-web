import {
  CATEGORIES, COURSE, COURSE_LONG, COURSE_PLAIN, COURSES, CURRICULUM, FEATURED_PATHS, ORDER_CANCELLED, ORDER_PAID, ORDER_PENDING, REVIEW_STATS, REVIEWS, cover,
} from "@/dev/gallery/mocks/learner";
import { previewProposal } from "@/shared/config/preview";
import type { CourseResponse, OrderResponse } from "@/shared/types";
import type { CourseSearchResponse, CourseSearchResult } from "@/shared/types/course-recommendation";
import { ok, paged, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// flags: "insub" (every course is in the plan catalog); the plan the learner holds is plans.ts ("plus")
// more web courses, so the course page's "same topic" rail has enough to scroll through
const WEB: CourseResponse[] = [
  { ...COURSE_PLAIN, id: "c-js", title: "JavaScript hiện đại", category: CATEGORIES[0], images: [{ imageUrl: cover(2) }], price: 449000, discountedPrice: 359000, discountRate: 20, rating: 4.7, ratingCount: 2210, enrollmentCount: 18400 },
  { ...COURSE_PLAIN, id: "c-ts", title: "TypeScript cho dự án lớn", category: CATEGORIES[0], images: [{ imageUrl: cover(4) }], instructor: COURSE.instructor, rating: 4.5, ratingCount: 340, hasCertificate: true },
  { ...COURSE_PLAIN, id: "c-html", title: "HTML và CSS nền tảng", category: CATEGORIES[0], images: [{ imageUrl: cover(1) }], price: 299000, rating: 4.4, ratingCount: 980 },
  { ...COURSE_PLAIN, id: "c-next", title: "Next.js 15: ứng dụng web có máy chủ", category: CATEGORIES[0], images: [{ imageUrl: cover(6) }], price: 699000, discountedPrice: 559000, discountRate: 20, rating: 4.8, ratingCount: 620, enrollmentCount: 12900 },
  { ...COURSE_PLAIN, id: "c-tailwind", title: "Tailwind CSS: giao diện nhanh và nhất quán", category: CATEGORIES[0], images: [{ imageUrl: cover(9) }], rating: 4.6, ratingCount: 410 },
  { ...COURSE_PLAIN, id: "c-fetest", title: "Kiểm thử frontend với Vitest và Playwright", category: CATEGORIES[0], images: [{ imageUrl: cover(13) }], instructor: COURSE.instructor, price: 549000, rating: 4.7, ratingCount: 190, hasCertificate: true },
];
// each course once (COURSES already holds COURSE and an illustrated COURSE_PLAIN): repeated ids break React keys
const ALL: CourseResponse[] = [...COURSES, COURSE_LONG, ...WEB].filter((c, i, list) => list.findIndex((o) => o.id === c.id) === i);
const byId = (id: string) => {
  const course = ALL.find((c) => c.id === id) ?? { ...COURSE_PLAIN, id };
  return previewProposal("insub") ? { ...course, isInSubscription: true } : course;
};
const ORDERS: OrderResponse[] = [ORDER_PAID, { ...ORDER_PENDING, id: "o-pending" }, { ...ORDER_CANCELLED, id: "o-cancelled" }, { ...ORDER_PAID, id: "o-paid" }];

/** Catalog and course detail: course records, curriculum, featured paths, the learner's progress in a course, orders. */
export function catalogRoutes(_ctx: FixtureContext): FixtureRoute[] {
  return [
    { method: "GET", path: "/courses/categories", reply: () => ok(CATEGORIES) },
    // the catalog's hybrid search for a query; a bare body, like every recommendation endpoint
    {
      method: "GET",
      path: "/recommendations/search",
      reply: (req) => {
        const query = (req.query.get("query") ?? "").toLowerCase();
        const results: CourseSearchResult[] = ALL.filter((c) => (c.title ?? "").toLowerCase().includes(query)).map((c, i) => ({
          courseId: c.id!, title: c.title ?? "", description: c.description ?? null, categoryId: c.category?.id ?? null, categoryName: c.category?.name ?? null,
          instructorId: c.instructor?.id ?? null, instructorName: c.instructor?.name ?? null, rating: c.rating ?? null, enrollmentCount: c.enrollmentCount ?? null,
          price: c.price ?? null, discountedPrice: c.discountedPrice ?? null, duration: c.duration ?? null, hasCertificate: Boolean(c.hasCertificate),
          certificateTitle: null, isInSubscription: Boolean(c.isInSubscription), imageUrls: (c.images ?? []).map((img) => img.imageUrl ?? "").filter(Boolean),
          rank: i + 1, reasonCode: "MATCHES_QUERY", scoreBand: "HIGH", rankerVersion: "preview",
        }));
        const body: CourseSearchResponse = { query, topicMatched: results.length > 0, categoryName: null, results };
        return { body };
      },
    },
    { method: "GET", path: "/courses/stats/public", reply: () => ok({ courseCount: 128, learnerCount: 15320, instructorCount: 28 }) },
    {
      method: "GET",
      path: /^\/orders\/([^/]+)$/,
      reply: (_req, m) => {
        const order = ORDERS.find((o) => o.id === m![1]);
        return order ? ok(order) : problem(404, "Order not found");
      },
    },
    {
      method: "GET",
      path: "/courses/ids",
      reply: (req) => ok((req.query.get("ids") ?? "").split(",").filter(Boolean).map(byId)),
    },
    { method: "GET", path: "/learning/featured-paths", reply: () => ok(FEATURED_PATHS) },
    { method: "GET", path: /^\/courses\/([^/]+)$/, reply: (_req, m) => ok(byId(m![1])) },
    { method: "GET", path: /^\/courses\/([^/]+)\/curriculum$/, reply: () => ok(CURRICULUM) },
    {
      method: "GET",
      path: /^\/learning\/course-progress\/([^/]+)$/,
      // "course-finished": every item done, so the player opens the course-finished moment
      reply: (_req, m) => ok(previewProposal("course-finished")
        ? { courseId: m![1], totalItems: 24, completedItems: 24, isCompleted: true, isPassed: true }
        : { courseId: m![1], totalItems: 24, completedItems: 10, isCompleted: false, isPassed: false }),
    },
    // the first chapter done, as the summary's 10/24 and the week's plan say
    { method: "GET", path: /^\/learning\/course-progress\/([^/]+)\/items$/, reply: () => ok(["l1", "l2", "l3", "l4"].map((itemId) => ({ itemId, isCompleted: true, isPassed: true, score: 8 }))) },
    // the course page's "more from this instructor" and "similar courses"
    {
      method: "GET",
      path: "/courses",
      reply: (req) => {
        const q = req.query;
        const num = (key: string) => (q.get(key) === null ? undefined : Number(q.get(key)));
        const size = Number(q.get("size") ?? 12);
        const [from, to, min, max, rating] = [num("durationFrom"), num("durationTo"), num("priceFrom"), num("priceTo"), num("rating")];
        // the catalog's filters, so the preview answers them as the server would
        const list = ALL.filter((c) => {
          const price = c.discountedPrice ?? c.price ?? 0;
          return (!q.get("instructorId") || c.instructor?.id === q.get("instructorId")) && (!q.get("categoryId") || c.category?.id === q.get("categoryId"))
            && (from === undefined || (c.duration ?? 0) >= from) && (to === undefined || (c.duration ?? 0) < to)
            && (min === undefined || price >= min) && (max === undefined || price <= max) && (rating === undefined || (c.rating ?? 0) >= rating)
            && (q.get("hasCertificate") !== "true" || c.hasCertificate) && (q.get("onSale") !== "true" || c.discountedPrice != null);
        });
        // newest first is the list reversed here (the mocks carry no dates); the other sorts keep the mock order
        const sorted = (q.get("sort") ?? "").includes("createdAt") ? [...list].reverse() : list;
        return paged(sorted.slice(0, size), size);
      },
    },
    { method: "GET", path: /^\/community\/reviews\/statistics\/courses\/([^/]+)$/, reply: () => ok(REVIEW_STATS) },
    { method: "GET", path: "/community/reviews", reply: () => paged(REVIEWS, 10) },
  ];
}

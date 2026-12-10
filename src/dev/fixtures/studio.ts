import { certConditions, courseRows, inbox, invitations, overview, pastAnswers, questions, revenue } from "@/dev/gallery/mocks/studio-data";
import type { CommentTemplate, InboxSummary } from "@/shared/types";
import { ok, paged } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// an instructor's saved lines for grading; their own words, reused across submissions
const TEMPLATES: CommentTemplate[] = [
  { id: "ct-1", kind: "GRADE", content: "Lược đồ rõ ràng, khoá chính và khoá ngoại đặt đúng chỗ.", createdAt: "2026-10-02T08:00:00Z" },
  { id: "ct-2", kind: "GRADE", content: "Cần giải thích vì sao chọn khoá thay thế thay vì khoá tự nhiên.", createdAt: "2026-10-05T08:00:00Z" },
  { id: "ct-3", kind: "GRADE", content: "Bảng trung gian còn thiếu ràng buộc UNIQUE cho cặp khoá ngoại.", createdAt: "2026-10-09T08:00:00Z" },
];

const SUMMARY: InboxSummary = {
  waiting: inbox.groups.reduce((n, g) => n + g.count, 0),
  overdue: 2,
  pendingCertificates: 4,
  courses: inbox.courses.length,
};

/** The instructor studio overview (`/instructor/dashboard`), the inbox and the course list. */
export function studioRoutes(_ctx: FixtureContext): FixtureRoute[] {
  return [
    { method: "GET", path: "/learning/instructor/overview", reply: () => ok(overview) },
    { method: "GET", path: "/orders/instructor/revenue", reply: () => ok(revenue) },
    { method: "GET", path: "/learning/instructor/inbox", reply: () => ok(inbox) },
    { method: "GET", path: "/learning/instructor/inbox/summary", reply: () => ok(SUMMARY) },
    { method: "GET", path: "/learning/instructor/courses", reply: () => paged(courseRows) },
    { method: "GET", path: "/courses/collaborators/invitations", reply: () => ok(invitations) },
    // the questions tool of one lesson and the course settings page (flow 2026-11-04-ai-suggestions)
    { method: "GET", path: /^\/community\/qna\/instructor\/lessons\/[^/]+\/questions$/, reply: () => ok(questions) },
    { method: "GET", path: /^\/community\/qna\/instructor\/lessons\/[^/]+\/my-answers$/, reply: () => ok(pastAnswers) },
    { method: "GET", path: /^\/courses\/[^/]+\/certificate-conditions$/, reply: () => ok(certConditions) },
    { method: "GET", path: "/learning/instructor/comment-templates", reply: (req) => ok(TEMPLATES.filter((x) => x.kind === (req.query.get("kind") ?? "GRADE"))) },
  ];
}

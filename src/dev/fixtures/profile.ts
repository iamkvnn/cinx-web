import { ORDER_CANCELLED, ORDER_PAID, ORDER_PENDING, USER } from "@/dev/gallery/mocks/learner";
import { previewProposal } from "@/shared/config/preview";
import type { LearnerMemory, UserNotificationResponse } from "@/shared/types";
import { ok, paged, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

const HOUR = 3_600_000;

// the server sends metadata as Map<String, Object> (UserNotificationResponse.java); the TS type is stricter than the wire
const meta = (m: Record<string, unknown>) => m as UserNotificationResponse["metadata"];

/** A month of a learner's notifications, dated back from `now` so relative times read true on any day. */
function month(now: Date): UserNotificationResponse[] {
  const at = (hours: number) => new Date(now.getTime() - hours * HOUR).toISOString();
  return [
    { id: "nm1", type: "COURSE_ANSWER_CREATED", title: "Cô Hồng Nhung đã trả lời câu hỏi của bạn", message: "“useEffect chạy hai lần là do StrictMode trong môi trường dev, bản build sẽ chỉ chạy một lần. Bạn xem lại phút 12:40 nhé.”", metadata: meta({ courseId: "c-react" }), isRead: false, sentAt: at(0.3) },
    { id: "nf1", type: "FRIEND_REQUEST", title: "Lời mời kết bạn", message: "Đặng Trung Hiếu muốn kết bạn với bạn. Mở Bạn bè để chấp nhận hoặc từ chối.", referenceId: "fr-in-1", actionUrl: "/user-profile?tab=friends", isRead: false, sentAt: at(0.4) },
    { id: "nf2", type: "FRIEND_ACCEPTED", title: "Hai bạn đã là bạn bè", message: "Nguyễn Hoàng Lan đã chấp nhận lời mời kết bạn của bạn. Hẹn gặp nhau ở Campus nhé.", referenceId: "fr-old-1", actionUrl: "/user-profile?tab=friends", isRead: true, sentAt: at(24) },
    { id: "nm2", type: "STUDY_REMINDER", title: "Đến giờ học rồi", message: "Bài “Route, layout và loader” đang chờ bạn, chỉ 15 phút thôi.", actionUrl: "/week", isRead: false, sentAt: at(2) },
    { id: "nm3", type: "PAYMENT_SUCCEEDED", title: "Thanh toán thành công", message: "Đơn OD-8F2A91 · 748.000đ · 2 khoá học đã vào thư viện của bạn.", referenceId: ORDER_PAID.id, isRead: false, sentAt: at(5) },
    { id: "nm4", type: "COURSE_CONTENT_PUBLISHED", title: "Khoá “React 19 thực chiến” có chương mới", message: "Chương 7 · Server Components và Actions, 6 bài, khoảng 1 giờ 20 phút.", referenceId: "c-react", isRead: true, sentAt: at(9) },
    { id: "nm5", type: "CERTIFICATE_APPROVED", title: "Chứng chỉ đã được duyệt", message: "Chứng chỉ khoá “HTML và CSS nền tảng” đã sẵn sàng để tải và chia sẻ.", isRead: false, sentAt: at(27) },
    { id: "nm6", type: "STUDY_REMINDER", title: "Còn 1 phiên cho hôm nay", message: "Bạn đã học 18 phút, thêm 12 phút nữa là đủ mục tiêu ngày.", actionUrl: "/week", isRead: true, sentAt: at(31) },
    { id: "nm7", type: "COURSE_ANSWER_CREATED", title: "Thầy Quang Huy đã trả lời trong thảo luận", message: "Khoáhọc_TypeScript_nângcao_dànhchongườiđilàm_khôngcókhoảngtrắng_https://cinx.vn/khoa-hoc/typescript-nang-cao", metadata: meta({ courseId: "c-ts" }), isRead: true, sentAt: at(50) },
    { id: "nm8", type: "ORDER_CREATED", title: "Đơn hàng đang chờ thanh toán", message: "Đơn OD-A1B2C3 · 499.000đ · giữ chỗ trong 24 giờ.", referenceId: ORDER_PENDING.id, isRead: true, sentAt: at(74) },
    { id: "nm9", type: "COURSE_COMPLETED", title: "Bạn đã học xong “HTML và CSS nền tảng”", message: "24/24 bài · 6 giờ 10 phút. Gửi yêu cầu cấp chứng chỉ ngay trong khoá học.", referenceId: "c-html", isRead: true, sentAt: at(98) },
    { id: "nm10", type: "STUDY_REMINDER", title: "Tuần mới, kế hoạch mới", message: "Tuần này bạn có 5 phiên, tổng 2 giờ 30 phút. Xem lịch và dời phiên nếu bận.", actionUrl: "/week", isRead: true, sentAt: at(122) },
    { id: "nm11", type: "ORDER_CANCELLED", title: "Đơn hàng đã huỷ", message: "Đơn OD-FFEE00 đã huỷ vì quá hạn thanh toán. Bạn có thể đặt lại bất cứ lúc nào.", referenceId: ORDER_CANCELLED.id, isRead: true, sentAt: at(200) },
    { id: "nm12", type: "COURSE_ANSWER_CREATED", title: "Câu hỏi của bạn có câu trả lời mới", message: "“Grid với auto-fit và minmax sẽ tự xuống hàng khi hết chỗ, không cần media query.”", metadata: meta({ courseId: "c-html" }), isRead: true, sentAt: at(310) },
    { id: "nm13", type: "COURSE_PUBLISHED", title: "Khoá mới từ giảng viên bạn theo dõi", message: "“Node.js và Express: API cho sản phẩm thật” của thầy Quang Huy vừa ra mắt.", referenceId: "c-node", isRead: true, sentAt: at(420) },
    { id: "nm14", type: "STUDY_REMINDER", title: "Giữ chuỗi 7 ngày nhé", message: "Chỉ cần một bài ngắn hôm nay là chuỗi của bạn tròn một tuần.", actionUrl: "/week", isRead: true, sentAt: at(560) },
  ];
}

const MEMORIES: LearnerMemory[] = [
  { id: "m1", kind: "GOAL", text: "Muốn có việc frontend đầu tiên trước Tết, ưu tiên React và TypeScript.", createdAt: "2026-09-02T08:00:00Z", updatedAt: "2026-09-02T08:00:00Z", lastUsedAt: "2026-10-30T08:00:00Z" },
  { id: "m2", kind: "BACKGROUND", text: "Từng làm kế toán 4 năm, quen Excel và số liệu, chưa học lập trình bài bản.", createdAt: "2026-09-02T08:05:00Z", updatedAt: "2026-09-02T08:05:00Z", lastUsedAt: "2026-10-28T08:00:00Z" },
  { id: "m3", kind: "PREFERENCE", text: "Thích ví dụ gắn với công việc thật, giải thích ngắn rồi cho bài tập ngay.", createdAt: "2026-09-20T08:00:00Z", updatedAt: "2026-10-01T08:00:00Z", lastUsedAt: "2026-10-31T01:00:00Z" },
  { id: "m4", kind: "PREFERENCE", text: "Học buổi tối sau 21:00, mỗi phiên khoảng 30 phút.", createdAt: "2026-10-05T08:00:00Z", updatedAt: "2026-10-05T08:00:00Z", lastUsedAt: "2026-10-31T14:00:00Z" },
];

// read state survives refetches and in-app navigation within one page load
let list: UserNotificationResponse[] | null = null;

/** The tabs' own data in the non-default states (the profile itself is held by RequireAuth, so it never fails here). */
function stateRoutes(state: FixtureContext["state"]): FixtureRoute[] {
  if (state === "default") return [];
  const fail = () => (state === "error" ? problem(500, "Preview error") : "never" as const);
  if (state === "empty") {
    return [
      { method: "GET", path: "/assistant/memories", reply: () => ({ body: { items: [] } }) },
      { method: "GET", path: "/wishlist", reply: () => ok([]) },
    ];
  }
  return [
    { method: "GET", path: "/profiles/me/learning-profile", reply: fail },
    { method: "GET", path: "/assistant/memory-consent", reply: fail },
    { method: "GET", path: "/assistant/memories", reply: fail },
    { method: "GET", path: "/wishlist", reply: fail },
  ];
}

/** The profile's own calls: the order history, and with `nt-many` a month of notifications that read, unread and delete. */
export function profileRoutes({ persona, now, state }: FixtureContext): FixtureRoute[] {
  if (persona !== "learner") return [];
  const routes: FixtureRoute[] = [
    ...stateRoutes(state),
    { method: "GET", path: "/orders", reply: () => paged([ORDER_PENDING, ORDER_PAID, ORDER_CANCELLED]) },
    // the assistant's memory (bare bodies, as assistant-api.ts expects): consent given, four memories of each kind
    { method: "GET", path: "/assistant/memory-consent", reply: () => ({ body: { granted: true, grantedAt: "2026-09-02T08:00:00Z" } }) },
    { method: "GET", path: "/assistant/memories", reply: () => ({ body: { items: MEMORIES } }) },
    { method: "PATCH", path: /^\/assistant\/memories\/([^/]+)$/, reply: (req, m) => ({ body: { ...MEMORIES.find((x) => x.id === m![1]), ...(req.body as object) } }) },
    { method: "DELETE", path: /^\/assistant\/memories\/([^/]+)$/, reply: () => ({ status: 204 }) },
    // a save answers with the profile as sent, so the form's saved state can be clicked through
    { method: "PUT", path: /^\/profiles\/([^/]+)$/, reply: (req) => ok({ ...USER, ...(req.body as object) }) },
  ];
  if (!previewProposal("nt-many")) return routes;
  list ??= month(now);
  const notes = () => list!;
  return [
    ...stateRoutes(state),
    // the shared mock's photo is a blank placeholder; without one the avatar shows its designed initials
    { method: "GET", path: "/profiles/me", reply: () => ok({ ...USER, avatarUrl: undefined }) },
    {
      method: "GET",
      path: "/notifications",
      reply: (req) => {
        const page = Number(req.query.get("page") ?? 1);
        const size = Number(req.query.get("size") ?? 10);
        const all = notes();
        return { body: { success: true, data: all.slice((page - 1) * size, page * size), meta: { page, limit: size, totalElements: all.length, totalPages: Math.ceil(all.length / size) } } };
      },
    },
    { method: "GET", path: "/notifications/unread-count", reply: () => ok(notes().filter((n) => !n.isRead).length) },
    {
      method: "POST",
      path: /^\/notifications\/([^/]+)\/toggle-read$/,
      reply: (_req, m) => {
        list = notes().map((n) => (n.id === m![1] ? { ...n, isRead: !n.isRead } : n));
        return ok({});
      },
    },
    { method: "POST", path: "/notifications/mark-all-read", reply: () => { list = notes().map((n) => ({ ...n, isRead: true })); return ok({}); } },
    { method: "POST", path: "/notifications/mark-all-unread", reply: () => { list = notes().map((n) => ({ ...n, isRead: false })); return ok({}); } },
    {
      method: "DELETE",
      path: /^\/notifications\/([^/]+)$/,
      reply: (_req, m) => {
        list = notes().filter((n) => n.id !== m![1]);
        return ok({});
      },
    },
    ...routes,
  ];
}

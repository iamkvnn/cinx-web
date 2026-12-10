import { previewProposal } from "@/shared/config/preview";
import type {
  AssistantCapabilities, AssistantCapability, AssistantPolicy, AssistantSessionDetail, AssistantSessionSummary, AssistantTurn, AssistantTurnStatus, AssistantUsage,
  StudyPlanChangePreview,
  AutomationSetting, GradingSuggestionPayload, QnaDraftPayload, Suggestion,
} from "@/shared/types/assistant";
import type { FixtureContext, FixtureRoute } from "./types";

// flags: "aipolicy" (policy not accepted), "aiquota" (credits spent), "assistant-thread" (a conversation open), "aifull" (context nearly full, compacted once)
const flag = previewProposal;

const LEARNER: AssistantCapability[] = [
  { id: "learner.progress_coach", title: "Huấn luyện tiến độ", description: "Hôm nay học gì, tuần này thế nào", writes: true },
  { id: "learner.course_search", title: "Tìm khoá học", description: "Gợi ý khoá theo mục tiêu", writes: false },
  { id: "learner.learning_path", title: "Lập lộ trình", description: "Xếp bài theo mục tiêu", writes: true },
  { id: "learner.policy_qa", title: "Chính sách", description: "Hoàn tiền, chứng chỉ, tài khoản", writes: false },
];
const TUTOR: AssistantCapability[] = [
  { id: "learner.lesson_tutor", title: "Gia sư bài học", description: "Giải thích, gợi ý, kiểm tra hiểu bài", writes: false },
  LEARNER[0],
];
const LAB_TUTOR: AssistantCapability[] = [
  { id: "learner.lab_tutor", title: "Gia sư bài lab", description: "Giải thích lỗi và kiến thức của khoá, không làm hộ", writes: false },
];
const INSTRUCTOR: AssistantCapability[] = [
  { id: "instructor.course_author", title: "Soạn khoá", description: "Tóm tắt, dàn ý bài", writes: true },
  { id: "instructor.class_insights", title: "Lớp học", description: "Tiến độ và chỗ học viên bỏ dở", writes: false },
  { id: "instructor.subtitles", title: "Phụ đề", description: "Tạo và dịch phụ đề", writes: true },
];

const GRADING_CAPABILITY: AssistantCapability = { id: "instructor.grading_assist", title: "Gợi ý chấm", description: "Điểm theo rubric, chờ bạn lưu", writes: false };

function capabilities(placement: string | null): AssistantCapabilities {
  const instructor = placement?.startsWith("instructor_") ?? false;
  return {
    persona: instructor ? "instructor" : "learner",
    policyAccepted: !flag("aipolicy"),
    // grading-ai: an admin has turned grading suggestions on (off by default, legal class high risk)
    capabilities: instructor
      ? [...INSTRUCTOR, ...(placement === "instructor_grading" && flag("grading-ai") ? [GRADING_CAPABILITY] : [])]
      : placement === "lesson_player" ? TUTOR : placement === "lab_player" ? LAB_TUTOR : LEARNER,
  };
}

const PLAN_CHANGE: StudyPlanChangePreview = {
  current: { source: "COURSES", courses: [{ courseId: "c-react", title: "React 19 thực chiến" }], freeDays: [1, 2, 3, 4, 5], minutesPerDay: 25, finishDate: "2026-12-20" },
  proposed: { source: "COURSES", courses: [{ courseId: "c-react", title: "React 19 thực chiến" }], freeDays: [1, 2, 3, 4, 5, 6], minutesPerDay: 25, finishDate: "2026-12-15" },
  resetsBaseline: false,
};

const SESSIONS: AssistantSessionSummary[] = [
  { id: "s-agent", persona: "learner", placement: "home", title: "Tuần này mình trễ 2 ngày, nên làm gì?", updatedAt: "2026-10-14T08:40:00Z" },
  { id: "s-tutor", persona: "learner", placement: "lesson_player", title: "Loader chạy trước hay sau khi render?", updatedAt: "2026-10-13T13:10:00Z" },
  { id: "s-draft", persona: "learner", placement: "learning_path", title: "Trở thành Frontend Developer", updatedAt: "2026-10-12T02:00:00Z" },
];

function detail(): AssistantSessionDetail {
  const full = flag("aifull");
  return {
    ...SESSIONS[0],
    summary: full ? "- Học 5 ngày mỗi tuần, 25 phút mỗi ngày, đang trễ 2 ngày.\n- Đã hỏi cách bắt kịp; trợ lý gợi ý thêm Thứ Bảy." : null,
    compactedMessages: full ? 14 : 0,
    // the folded turns are older than this thread's first, so the divider sits on top
    summaryTurnId: full ? "t-0" : null,
    contextTokens: full ? 28_400 : 7_800,
    contextLimit: 32_768,
  };
}

const TURNS: AssistantTurn[] = [
  {
    id: "t-1",
    message: "Tuần này mình trễ 2 ngày, nên làm gì?",
    answer: "Bạn đang trễ **2 ngày**. Cách nhẹ nhất là thêm Thứ Bảy, giữ 25 phút mỗi ngày: về đích 15/12, sớm hơn 5 ngày so với hiện tại.\n\nHôm nay học tiếp bài kế tiếp, khoảng 9 phút.",
    status: "COMPLETED",
    capabilityId: "learner.progress_coach",
    events: [
      { event: "plan", data: { steps: ["Đọc kế hoạch tuần", "Xem tiến độ 4 khoá đang học", "Tính lại ngày về đích"] } },
      { event: "lesson_suggestion", data: { courseId: "c-react", lessonId: "l5", courseTitle: "React 19 thực chiến", lessonTitle: "Route, layout và loader" } },
      { event: "action_required", data: { pendingAction: { id: "act-plan", type: "study_plan.replace", version: 1, preview: PLAN_CHANGE as unknown as Record<string, unknown>, expiresAt: "2026-10-21T09:00:00+07:00" } } },
    ],
    context: { tokens: detail().contextTokens ?? 0, limit: 32_768 },
    createdAt: "2026-10-14T08:39:00Z",
  },
];

// "lab-tutor-thread": the lab tutor asked about the three lines nginx refused, then asked to write the config
const NGINX_ERROR = 'nginx: [emerg] unknown directive "proxy_pas" in /etc/nginx/sites-enabled/default:12\nnginx: configuration file /etc/nginx/nginx.conf test failed\nlabctl: cấu hình lỗi, nginx vẫn chạy cấu hình cũ';
const LAB_TURNS: AssistantTurn[] = [
  {
    id: "t-l1",
    message: "Lỗi này nghĩa là gì?",
    attachments: [{ kind: "lab_excerpt", id: "x-1", label: "Terminal 1", text: NGINX_ERROR, source: "terminal" }],
    answer: "Dòng đầu là lỗi **[emerg]**, mức nặng nhất: nginx từ chối nạp cấu hình mới. Phần `unknown directive` với tên `proxy_pas` nghĩa là ở **dòng 12** của `sites-enabled/default`, nginx gặp một tên chỉ thị nó không biết. Dòng thứ hai là hệ quả: cả tệp bị đánh dấu *test failed*, nên `labctl` giữ cấu hình cũ và trang vẫn chạy như trước.\n\nCác chỉ thị của khối `location` được giảng ở bài **Reverse proxy với nginx**, đoạn 04:12. Bạn thử so tên chỉ thị ở dòng 12 với danh sách trong bài, từng chữ một, xem có khớp không?",
    status: "COMPLETED",
    capabilityId: "learner.lab_tutor",
    events: [
      { event: "link", data: { kind: "lesson", title: "Reverse proxy với nginx", subtitle: "React 19 thực chiến · Chương 3", courseId: "c-react", lessonId: "l11", seconds: 252 } },
    ],
    context: { tokens: 3_100, limit: 32_768 },
    createdAt: "2026-11-15T02:41:00Z",
  },
  {
    id: "t-l2",
    message: "Viết giúp mình cấu hình đúng luôn đi",
    answer: "Phần đó chính là nhiệm vụ 2, nên mình không viết sẵn được. Mình giải thích cách nó chạy nhé: trong khối `location /api/`, chỉ thị chuyển tiếp nhận một địa chỉ đích (ở bài này là API ở cổng 3000); nginx gửi yêu cầu sang đó rồi trả kết quả về trình duyệt. Sửa xong, chạy `labctl reload nginx`: còn lỗi thì nginx giữ bản cũ và in lỗi như lúc nãy.\n\nTrong bài 04:12, chỉ thị nào nhận địa chỉ đích?",
    status: "COMPLETED",
    capabilityId: "learner.lab_tutor",
    events: [],
    context: { tokens: 3_900, limit: 32_768 },
    createdAt: "2026-11-15T02:43:00Z",
  },
];

// "agent-links": a later turn that answers with deep links instead of moving the page
const LINK_TURN: AssistantTurn = {
  id: "t-2",
  message: "Bài nào nói về loader? Mở lộ trình của mình luôn",
  answer: "Loader được giảng ở bài **Route, layout và loader**, đoạn từ 03:12. Lộ trình của bạn đang ở giai đoạn 2, bài này nằm trong giai đoạn 1.",
  status: "COMPLETED",
  capabilityId: "learner.progress_coach",
  events: [
    { event: "link", data: { kind: "lesson", title: "Route, layout và loader", subtitle: "React 19 thực chiến", courseId: "c-react", lessonId: "l5", seconds: 192 } },
    { event: "link", data: { kind: "path", title: "Trở thành Frontend Developer", subtitle: "Giai đoạn 2 · Dữ liệu và API", pathId: "p1" } },
  ],
  context: { tokens: 8_300, limit: 32_768 },
  createdAt: "2026-10-14T08:45:00Z",
};

const JOB_TURN: AssistantTurnStatus = {
  id: "t-job", sessionId: "s-draft", sessionTitle: "Trở thành Frontend Developer", status: "COMPLETED", errorCode: null,
  capabilityId: "learner.learning_path", lastSeq: 42,
  result: { kind: "path_draft", actionId: "act-1", title: "Trở thành Frontend Developer", phases: 4, lessons: 61, complete: true },
};

/** A background suggestion per kind: ready by default; bg-pending, bg-quota and bg-none show the other states. */
function suggestion(kind: string | null, subjectId: string | null): Suggestion<QnaDraftPayload | GradingSuggestionPayload> | null {
  if (flag("bg-none") || !subjectId) return null;
  const status = flag("bg-pending") ? "PENDING" : flag("bg-quota") ? "SKIPPED" : "READY";
  const payload: QnaDraftPayload | GradingSuggestionPayload = kind === "GRADING"
    ? { criterionScores: [
          { criterionId: "cr1", points: 3.5, reason: "Tách bảng tác giả và bảng nối sách_tác_giả đúng 3NF." },
          { criterionId: "cr2", points: 2, reason: "Có khoá ngoại nhưng chưa nêu ràng buộc ngày trả sau ngày mượn." },
          { criterionId: "cr3", points: 2.5, reason: "Script tạo bảng chạy được; dữ liệu mẫu còn ít." },
        ],
        feedback: "Lược đồ tách bảng hợp lý. Thêm CHECK để ngày trả không trước ngày mượn, và vài dòng dữ liệu mẫu cho phiếu mượn quá hạn." }
    : { answer: "Chào bạn, loader chạy trước khi route render nên lỗi trong loader sẽ đi vào errorElement gần nhất. Bạn thử thêm errorElement cho route con để thấy thông báo thay vì trang trắng nhé.",
        citations: [{ label: "Bài Route, layout và loader, [04:12]" }], note: "" };
  return {
    id: `sg-${subjectId}`, kind: kind === "GRADING" ? "GRADING" : "QNA_DRAFT", subjectType: kind === "GRADING" ? "SUBMISSION" : "QUESTION",
    subjectId, status, skipReason: status === "SKIPPED" ? "QUOTA" : null, payload: status === "READY" ? payload : null, outcome: null,
    createdAt: "2026-11-04T09:00:00+07:00", updatedAt: "2026-11-04T09:01:00+07:00",
  };
}

function automation(scope: string | null): AutomationSetting[] {
  return scope === "ASSIGNMENT" ? [{ kind: "GRADING", enabled: flag("grading-on"), default: !flag("grading-on") }] : [{ kind: "QNA_DRAFT", enabled: true, default: true }];
}

/** The one assistant every page can open: capabilities per placement, credits, history and one conversation. */
export function assistantRoutes(_ctx: FixtureContext): FixtureRoute[] {
  const usage = (): AssistantUsage => ({ limit: 300, used: flag("aiquota") ? 300 : 42, unlimited: false, unit: "CREDIT", resetsAt: "2026-11-01T00:00:00+07:00" });
  const policy = (): AssistantPolicy => ({ currentVersion: 1, accepted: !flag("aipolicy") });
  return [
    { method: "GET", path: "/assistant/capabilities", reply: (req) => ({ body: capabilities(req.query.get("placement")) }) },
    { method: "GET", path: "/assistant/ai-policy", reply: () => ({ body: policy() }) },
    { method: "POST", path: "/assistant/ai-policy/acceptance", reply: () => ({ body: { version: 1, acceptedAt: "2026-10-14T09:00:00+07:00" } }) },
    { method: "GET", path: "/assistant/usage", reply: () => ({ body: usage() }) },
    { method: "GET", path: "/assistant/sessions", reply: () => ({ body: { items: flag("assistant-thread") ? SESSIONS : [] } }) },
    { method: "GET", path: "/assistant/sessions/s-agent/messages", reply: () => ({ body: { session: detail(), turns: flag("lab-tutor-thread") ? LAB_TURNS : flag("agent-links") ? [...TURNS, LINK_TURN] : TURNS } }) },
    { method: "GET", path: "/assistant/sessions/s-agent", reply: () => ({ body: detail() }) },
    {
      method: "POST",
      path: "/assistant/sessions/s-agent/compact",
      reply: () => ({ body: { summary: "- Học 5 ngày mỗi tuần, đang trễ 2 ngày; trợ lý gợi ý thêm Thứ Bảy.", compactedMessages: 2, summaryTurnId: "t-0", contextTokens: 5_900, contextLimit: 32_768 } }),
    },
    { method: "GET", path: "/assistant/pending-actions/act-plan", reply: () => ({ body: { id: "act-plan", status: "PENDING" } }) },
    // "job-toast": a path build that ended while the learner was elsewhere (agent/watch.ts reads it from the flag)
    { method: "GET", path: "/assistant/turns/t-job", reply: () => ({ body: JOB_TURN }) },
    { method: "GET", path: "/assistant/suggestions", reply: (req) => ({ body: { suggestion: suggestion(req.query.get("kind"), req.query.get("subjectId")) } }) },
    { method: "POST", path: /^\/assistant\/suggestions\/[^/]+\/outcome$/, reply: () => ({ body: { suggestion: null } }) },
    { method: "GET", path: "/assistant/automation-settings", reply: (req) => ({ body: { items: automation(req.query.get("scope")) } }) },
    { method: "PUT", path: "/assistant/automation-settings", reply: () => ({ body: { kind: "QNA_DRAFT", enabled: true, default: false } }) },
  ];
}

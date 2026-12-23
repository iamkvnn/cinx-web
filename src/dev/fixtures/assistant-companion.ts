import i18n from "@/shared/i18n";
import type { AssistantEvent, AssistantSessionDetail, AssistantTurn } from "@/shared/types/assistant";
import { REWRITTEN, SCENES, walk } from "./lesson-ai";
import type { FixtureContext, FixtureReply, FixtureRoute } from "./types";

// CozX in the course editor (flow 2026-11-24-ai-lesson-authoring, phase 5). The frame's `co-` flag opens the conversation `s-co-<state>`:
// "ask" and "q2" (the first and second question), "plan" (the scene outline to approve), "course" (a chapter outline as a pending action),
// "writing", "draft", "permit", "building", "done"; no state flag is the empty column. A turn typed in the frame is answered by `chat` below,
// as the scripted conversation of the approved design: two questions, the outline, the draft, a rewrite, the permission to build.

const LESSON = "l-5-3";
const TITLE = "Những lỗi thường gặp khi đánh chỉ mục";
const T = i18n.t.bind(i18n);

const Q1: Extract<AssistantEvent, { event: "question" }>["data"] = {
  id: "q1", step: { n: 1, total: 2 }, question: "Học viên đã biết gì về chỉ mục?",
  options: [
    { label: "Chưa biết gì", hint: "Bắt đầu từ chỉ mục là gì, ví dụ đời thường" },
    { label: "Đã học B-Tree và EXPLAIN", hint: "Như hai bài trước của chương, đi thẳng vào lỗi" },
    { label: "Đã đi làm", hint: "Tình huống thật trên hệ thống chạy thật" },
  ],
};
const Q2: typeof Q1 = {
  id: "q2", step: { n: 2, total: 2 }, question: "Lấy nội dung từ đâu?",
  options: [
    { label: "Tài liệu của khoá", hint: "Giáo trình CSDL nâng cao.pdf, Chương 5 - Chỉ mục.pptx" },
    { label: "Kiến thức chung của CozX", hint: "Cảnh không có nguồn sẽ được đánh dấu" },
  ],
};
const KINDS = ["title", "bullets", "compare", "code", "code", "bullets", "bullets", "compare", "bullets", "takeaway"] as const;
const OUTLINE: Extract<AssistantEvent, { event: "outline" }>["data"] = {
  id: "o1", title: `Dàn ý video · ${TITLE}`,
  items: SCENES.map((scene, i) => ({ kind: KINDS[i], title: scene.heading, seconds: scene.seconds })),
};
const SECONDS = SCENES.reduce((n, s) => n + s.seconds, 0);
const artifact = (status: "DRAFTING" | "OPEN"): Extract<AssistantEvent, { event: "artifact" }>["data"] => ({
  kind: "lesson_draft", draftId: "d-1", lessonId: LESSON, title: TITLE, status, version: status === "OPEN" ? 3 : 1, sceneCount: 10, seconds: SECONDS,
});
const CHANGE: Extract<AssistantEvent, { event: "draft_change" }>["data"] = {
  draftId: "d-1", version: 3, summary: "Đã viết lại cảnh 3",
  scenes: [{ sceneId: "s3", heading: SCENES[2].heading, before: "Chỉ mục ghép giống danh bạ xếp theo họ rồi mới tới tên. Tìm theo họ thì nhanh, tìm theo họ và tên cũng nhanh, nhưng chỉ biết tên thì phải lật cả cuốn.", after: REWRITTEN }],
};
const PERMISSION: Extract<AssistantEvent, { event: "permission" }>["data"] = { kind: "build_video", draftId: "d-1", lessonId: LESSON, seconds: SECONDS, voice: "vieneu-mai-anh" };

const OUTLINE_ACTION = {
  id: "act-outline", type: "course.add_outline", version: 1, expiresAt: "2026-12-01T09:00:00+07:00",
  preview: {
    lessonCount: 4,
    sections: [{ title: "Chương 6 · Giao dịch và khoá", lessons: ["Giao dịch là gì và vì sao cần ACID", "Mức cô lập: đọc bẩn, đọc lặp, bóng ma", "Khoá hàng, khoá bảng và deadlock", "Thực hành: chuyển tiền giữa hai tài khoản"] }],
  },
};

let n = 0;
const turn = (message: string, answer: string, events: AssistantEvent[] = []): AssistantTurn => {
  n += 1;
  return {
    id: `t-co-${n}`, message, answer, status: "COMPLETED", capabilityId: "instructor.lesson_author", events,
    context: { tokens: 3_000 + n * 500, limit: 32_768 }, createdAt: `2026-11-24T02:${String(1 + n).padStart(2, "0")}:00Z`,
  };
};

/** The conversation up to a state, the way history replays it. */
function thread(state: string): AssistantTurn[] {
  n = 0;
  if (state === "course") return [turn("Gợi ý thêm một chương về giao dịch cho khoá này", "Khoá đang dừng ở tối ưu truy vấn, nên giao dịch là bước hợp lý tiếp theo. Duyệt thì mình tạo chương và bốn bài trống trong cây khoá; nội dung từng bài soạn sau.", [{ event: "action_required", data: { pendingAction: OUTLINE_ACTION } }])];
  const asked = turn(`Soạn video cho bài "${TITLE}" giúp tôi`, "Được. Mình hỏi nhanh hai câu để dàn ý vừa với lớp của bạn.", [{ event: "question", data: Q1 }]);
  if (state === "ask") return [asked];
  const second = turn(Q1.options[1].label, "", [{ event: "question", data: Q2 }]);
  if (state === "q2") return [asked, second];
  const planned = turn(Q2.options[0].label, "Dàn ý dưới đây đi theo hai bài trước và dùng hai tài liệu của bạn. Duyệt thì mình viết lời giảng cho từng cảnh.", [{ event: "outline", data: OUTLINE }]);
  if (state === "plan") return [asked, second, planned];
  const approve = T("companion.approveMessage", { ns: "studio" });
  if (state === "writing") return [asked, second, planned, turn(approve, "", [{ event: "artifact", data: artifact("DRAFTING") }])];
  const written = turn(approve, "Bản nháp ở thẻ phía trên: mở ra để xem thử hoặc sửa kịch bản, hoặc nhờ mình sửa ở đây. Dựng xong mình gắn video vào bài.", [{ event: "artifact", data: artifact("OPEN") }]);
  const rewritten = turn("Cảnh 3 hơi khó hiểu, viết lại dễ hơn giúp tôi", "", [{ event: "draft_change", data: CHANGE }]);
  if (state === "draft") return [asked, second, planned, written, rewritten];
  return [asked, second, planned, written, rewritten, turn("Ổn rồi, dựng video luôn", "", [{ event: "permission", data: PERMISSION }])];
}

const detail = (id: string): AssistantSessionDetail => ({ id, persona: "instructor", placement: "instructor_course", title: TITLE, updatedAt: "2026-11-24T02:30:00Z", summary: null, compactedMessages: 0, summaryTurnId: null, contextTokens: 4_000, contextLimit: 32_768 });

const sse = (events: AssistantEvent[]): FixtureReply => ({
  contentType: "text/event-stream",
  body: events.map((e, i) => `id: ${i}\nevent: ${e.event}\ndata: ${JSON.stringify({ v: 2, turnId: "t-preview", seq: i, data: e.data })}\n\n`).join(""),
});

let sent = 0;
// what the walk decided on the chapter outline in this frame
let outline: "EXECUTED" | "REJECTED" | null = null;
const SESSION = { sessionId: "s-co-live", persona: "instructor" };

/** The next scripted turn of a conversation typed in the frame. */
function chat(message: string): FixtureReply {
  sent += 1;
  const turnId = `t-live-${sent}`;
  const approve = T("companion.approveMessage", { ns: "studio" });
  let answer = "Mình chưa hiểu rõ ý bạn. Bạn nói cụ thể hơn được không?";
  let cards: AssistantEvent[] = [];
  if (message === approve) {
    walk.drafted();
    answer = "Bản nháp ở thẻ phía trên: mở ra để xem thử hoặc sửa kịch bản, hoặc nhờ mình sửa ở đây. Dựng xong mình gắn video vào bài.";
    cards = [{ event: "artifact", data: artifact("OPEN") }];
  } else if (/viết lại|rewrite|dễ hơn|sửa/i.test(message)) {
    cards = [{ event: "draft_change", data: CHANGE }];
  } else if (/dựng|build/i.test(message)) {
    answer = "Đây là việc tốn phút video AI nên mình chờ bạn cho phép.";
    cards = [{ event: "permission", data: PERMISSION }];
  } else if (Q1.options.some((o) => o.label === message)) {
    cards = [{ event: "question", data: Q2 }];
  } else if (Q2.options.some((o) => o.label === message)) {
    answer = "Dàn ý dưới đây đi theo hai bài trước và dùng hai tài liệu của bạn. Duyệt thì mình viết lời giảng cho từng cảnh.";
    cards = [{ event: "outline", data: OUTLINE }];
  } else if (/chương|chapter/i.test(message)) {
    answer = "Khoá đang dừng ở tối ưu truy vấn, nên giao dịch là bước hợp lý tiếp theo. Duyệt thì mình tạo chương và bốn bài trống trong cây khoá.";
    cards = [{ event: "action_required", data: { pendingAction: OUTLINE_ACTION } }];
  } else if (/soạn|video|bài đọc/i.test(message)) {
    answer = "Được. Mình hỏi nhanh hai câu để dàn ý vừa với lớp của bạn.";
    cards = [{ event: "question", data: Q1 }];
  }
  return sse([
    { event: "session", data: { ...SESSION, turnId } },
    ...cards,
    { event: "done", data: { answer, capabilityId: "instructor.lesson_author", credits: 1 } },
  ]);
}

export function assistantCompanionRoutes(_ctx: FixtureContext): FixtureRoute[] {
  return [
    { method: "GET", path: /^\/assistant\/sessions\/s-co-([a-z0-9]+)\/messages$/, reply: (_req, m) => ({ body: { session: detail(`s-co-${m![1]}`), turns: thread(m![1]) } }) },
    { method: "GET", path: /^\/assistant\/sessions\/s-co-([a-z0-9]+)$/, reply: (_req, m) => ({ body: detail(`s-co-${m![1]}`) }) },
    { method: "POST", path: "/assistant/chat", reply: (req) => chat(String((req.body as { message?: string })?.message ?? "")) },
    { method: "GET", path: "/assistant/pending-actions/act-outline", reply: () => ({ body: { ...OUTLINE_ACTION, status: outline ?? "PENDING", origin: "ASSISTANT", capabilityId: "instructor.course_author", sessionId: "s-co-course", payload: {}, approverRule: "OWNER", requiresMfa: false, result: null, errorCode: null, errorDetail: null, createdAt: "2026-11-24T02:04:00Z", decidedAt: outline ? new Date().toISOString() : null } }) },
    { method: "POST", path: /^\/assistant\/pending-actions\/act-outline\/(approve|reject)$/, reply: (_req, m) => { outline = m![1] === "approve" ? "EXECUTED" : "REJECTED"; return { body: { ...OUTLINE_ACTION, status: outline, decidedAt: new Date().toISOString(), changed: [] } }; } },
  ];
}

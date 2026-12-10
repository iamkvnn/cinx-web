import { previewProposal } from "@/shared/config/preview";
import type { AnswerDto, QuestionDto } from "@/shared/types";
import type { BoardReply, BoardThread, ZoneCourse } from "@/shared/types/campus-board";
import { ok, paged, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// The community board (contracts-j § J1) on fixtures: a zone's courses (one the learner has not bought), a place's
// threads (pinned first, a second page), a thread's replies, and the courses' Q&A.
// flags: "cmp-board" opens the board (also serves the Q&A), "qna-data" serves the Q&A elsewhere (the player),
// "cmp-board-empty" leaves the discussion empty, "cmp-board-429" refuses new posts as too many.
// Writes last for the page view.

const ago = (now: Date, minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
const cover = (n: number) => `/courses/course-${String(n).padStart(2, "0")}.png`;

const PEOPLE: Record<string, string> = {
  "u-lan": "Phạm Ngọc Lan", "u-ha": "Ngô Thu Hà", "u-khoa": "Phan Đăng Khoa", "u-nhi": "Lý Yến Nhi", "u-tuan": "Đỗ Minh Tuấn",
  "u-learner": "Trần Minh Anh", "u-instructor": "Nguyễn Thị Hồng Nhung",
};

const COURSES: Record<string, (persona: string) => ZoneCourse[]> = {
  "z-lan": () => [
    { courseId: "c-react", title: "React từ con số 0", thumbnailUrl: cover(3), enrolled: true },
    { courseId: "c-node", title: "Node.js và API thực chiến", thumbnailUrl: cover(7), enrolled: false },
    { courseId: "c-ts", title: "TypeScript cho dự án React", thumbnailUrl: null, enrolled: true },
  ],
  "z-nhung": (persona) => [
    { courseId: "c-data", title: "SQL cho người mới", thumbnailUrl: cover(11), enrolled: persona !== "instructor" },
    { courseId: "c-pandas", title: "Pandas thực hành cho dân văn phòng", thumbnailUrl: cover(14), enrolled: false },
  ],
};
const WAITING: Record<string, number> = { "c-data": 3, "c-pandas": 0, "c-react": 2, "c-ts": 0, "c-node": 1 };

const store = {
  threads: new Map<string, BoardThread[]>(),
  replies: new Map<string, BoardReply[]>(),
  questions: new Map<string, QuestionDto[]>(),
  answers: new Map<string, AnswerDto[]>(),
};

function seedThreads(kind: "zone" | "club", placeId: string, me: string, now: Date): BoardThread[] {
  const host = kind === "zone" ? (placeId === "z-nhung" ? "u-instructor" : "u-lan") : "u-learner";
  const th = (id: string, authorId: string, minutes: number, title: string, body: string, extra: Partial<BoardThread> = {}): BoardThread => ({
    id, placeKind: kind, placeId, authorId, authorName: PEOPLE[authorId], title, body, pinned: false, locked: false, replyCount: 0,
    lastActivityAt: ago(now, minutes), createdAt: ago(now, minutes + 30), editedAt: null, mine: authorId === me, ...extra,
  });
  return [
    th("t-1", host, 60 * 20, kind === "zone" ? "Lịch hỏi đáp trực tiếp tuần này" : "Nội quy nhóm: hỏi gì cũng được, miễn tôn trọng nhau",
      kind === "zone"
        ? "Tối thứ Năm 20:00 mình có buổi hỏi đáp ở giảng đường. Các bạn để câu hỏi ở đây trước, mình sẽ trả lời lần lượt.\n\nNhớ ghi rõ bài nào và bạn đã thử gì nhé."
        : "Chào mừng các bạn! Mỗi tối mình cùng làm bài tập React, ai kẹt ở đâu cứ đăng bài hỏi. Đừng gửi đáp án nguyên văn của bài kiểm tra.",
      { pinned: true, replyCount: 6 }),
    th("t-2", "u-ha", 25, "Tài liệu ôn tập chương 3 (có lời giải)", "Mình tổng hợp lại các bài tập chương 3 kèm lời giải chi tiết, có cả phần useEffect hay nhầm. Link ở dưới, ai thấy sai thì góp ý giúp mình nha.\n\nhttps://example.com/on-tap-chuong-3", { replyCount: 4 }),
    th("t-3", "u-learner", 60 * 2, "useEffect chạy hai lần trong dev — có phải lỗi không?", "Mình để console.log trong useEffect thì thấy in ra hai lần khi chạy npm run dev, nhưng build thì chỉ một lần. Có ai giải thích giúp mình không?", { replyCount: 3, editedAt: ago(now, 100) }),
    th("t-4", "u-khoa", 60 * 26, "Ai muốn lập nhóm làm dự án cuối khoá?", "Mình định làm app quản lý chi tiêu, cần thêm 2 bạn làm phần giao diện. Ai quan tâm thì phản hồi ở đây nhé.", { locked: true, replyCount: 12 }),
    th("t-5", "u-nhi", 60 * 72, "Mẹo đặt tên component cho dễ đọc", "Mình hay đặt tên theo việc component làm chứ không theo hình dạng của nó, ví dụ CartSummary thay vì RightBox. Các bạn có mẹo nào khác không?"),
    th("t-6", "u-tuan", 60 * 24 * 5, "Cách debug khi state không cập nhật", "Có bạn nào gặp chuyện setState xong in ra vẫn là giá trị cũ không? Mình đã đọc tài liệu nhưng vẫn chưa hiểu hẳn.", { replyCount: 2 }),
    th("t-7", "u-ha", 60 * 24 * 6, "Chia sẻ: bộ phím tắt VS Code mình hay dùng", "Ctrl+D để chọn từ giống nhau, Alt+↑/↓ để dời dòng… mình để danh sách đầy đủ trong bài.", { replyCount: 1 }),
  ];
}

function threadsOf(kind: "zone" | "club", placeId: string, me: string, now: Date) {
  const key = `${kind}:${placeId}`;
  if (!store.threads.has(key)) store.threads.set(key, previewProposal("cmp-board-empty") ? [] : seedThreads(kind, placeId, me, now));
  return store.threads.get(key)!;
}

function findThread(id: string) {
  for (const list of store.threads.values()) {
    const th = list.find((t) => t.id === id);
    if (th) return { th, list };
  }
  return null;
}

function repliesOf(th: BoardThread, me: string, now: Date) {
  if (!store.replies.has(th.id)) {
    const r = (n: number, authorId: string, minutes: number, body: string): BoardReply => ({ id: `${th.id}-r${n}`, threadId: th.id, authorId, authorName: PEOPLE[authorId], body, createdAt: ago(now, minutes), editedAt: null, mine: authorId === me });
    const all = [
      r(1, "u-khoa", 90, "Cảm ơn bạn, phần useEffect mình đọc mãi mới hiểu, giờ thì rõ rồi."),
      r(2, "u-lan", 70, "Trong dev, React 18 cố ý chạy effect hai lần để bạn thấy chỗ quên dọn dẹp. Build thật chỉ chạy một lần, nên không phải lỗi đâu."),
      r(3, "u-learner", 40, "À ra vậy, mình sẽ thêm hàm cleanup cho chắc."),
      r(4, "u-nhi", 12, "Mình cũng từng thắc mắc y hệt, cảm ơn cả nhà!"),
    ];
    store.replies.set(th.id, all.slice(0, Math.min(all.length, Math.max(th.replyCount, 0))));
  }
  return store.replies.get(th.id)!;
}

// learning's Q&A for the zone's courses; the same questions stand in for every course
function questionsOf(courseId: string, now: Date): QuestionDto[] {
  if (!store.questions.has(courseId)) {
    const q = (id: string, userId: string, minutes: number, title: string, content: string, upvoteCount: number, answersCount: number): QuestionDto => ({
      id: `${courseId}-${id}`, courseId, lessonId: "l5", userId, user: { userId, name: PEOPLE[userId] }, title, content, upvoteCount, hasUpvoted: false, answersCount, createdAt: ago(now, minutes),
    });
    store.questions.set(courseId, [
      q("q1", "u-ha", 60 * 3, "Vì sao useEffect chạy hai lần khi dev?", "Em để console.log trong useEffect thì thấy in ra hai lần, nhưng build thì một lần. Em có làm sai gì không ạ?", 12, 2),
      q("q2", "u-learner", 60 * 5, "Router: làm sao chặn trang cần đăng nhập?", "Em muốn trang /profile chỉ vào được khi đã đăng nhập, còn không thì về /login. Nên đặt kiểm tra ở đâu ạ?", 2, 1),
      q("q3", "u-khoa", 60 * 28, "Khi nào nên dùng useMemo thay vì tính trực tiếp?", "Em thấy nhiều code bọc mọi thứ trong useMemo, có cần vậy không ạ?", 5, 0),
      q("q4", "u-nhi", 60 * 24 * 4, "Bài tập chương 2 nộp ở đâu ạ?", "Em làm xong bài tập chương 2 nhưng không thấy chỗ nộp.", 0, 0),
    ]);
    const a = (id: string, questionId: string, userId: string, minutes: number, content: string, extra: Partial<AnswerDto> = {}): AnswerDto => ({
      id: `${courseId}-${id}`, questionId: `${courseId}-${questionId}`, userId, user: { userId, name: PEOPLE[userId] }, content, isInstructorAnswer: userId === "u-lan" || userId === "u-instructor",
      upvoteCount: 0, hasUpvoted: false, markedHelpfulByCurrentUser: false, depth: 0, repliesCount: 0, aiAssisted: false, createdAt: ago(now, minutes), ...extra,
    });
    store.answers.set(`${courseId}-q1`, [
      a("a1", "q1", "u-lan", 60 * 2, "Không sai đâu em. Ở chế độ dev, React 18 cố ý chạy effect hai lần để lộ ra chỗ quên dọn dẹp (cleanup). Bản build chỉ chạy một lần.", { upvoteCount: 9, repliesCount: 2, aiAssisted: true }),
      a("a2", "q1", "u-tuan", 90, "Bạn thử thêm return () => {...} trong effect là thấy rõ thứ tự chạy.", { upvoteCount: 2 }),
    ]);
    store.answers.set(`${courseId}-q2`, [
      a("a3", "q2", "u-lan", 60 * 4, "Em bọc các route cần đăng nhập trong một component kiểm tra phiên, chưa đăng nhập thì <Navigate to=\"/login\" />. Bài 7 có ví dụ đầy đủ.", { upvoteCount: 4 }),
    ]);
    store.answers.set(`${courseId}-a1:replies`, [
      a("r1", "q1", "u-ha", 100, "Em hiểu rồi ạ, cảm ơn cô!", { parentAnswerId: `${courseId}-a1`, depth: 1 }),
      a("r2", "q1", "u-khoa", 80, "Hay quá, mình cũng đang thắc mắc chỗ này.", { parentAnswerId: `${courseId}-a1`, depth: 1, upvoteCount: 1 }),
    ]);
  }
  return store.questions.get(courseId)!;
}

function qnaRoutes(me: string, now: Date): FixtureRoute[] {
  const answersOf = (questionId: string) => store.answers.get(questionId) ?? [];
  return [
    { method: "GET", path: "/community/qna/questions/similar", reply: () => ok([]) },
    {
      method: "GET", path: "/community/qna/questions",
      reply: (req) => {
        const courseId = req.query.get("courseId") ?? "";
        const size = Number(req.query.get("size") ?? 10);
        const unanswered = req.query.get("unanswered") === "true";
        if (unanswered && size === 1) {
          const n = WAITING[courseId] ?? 0;
          return { body: { success: true, data: [], meta: { page: 1, limit: 1, totalElements: n, totalPages: n } } };
        }
        const text = (req.query.get("query") ?? "").toLowerCase();
        let list = questionsOf(courseId, now);
        if (unanswered) list = list.filter((q) => !answersOf(q.id!).some((a) => a.isInstructorAnswer));
        if (text) list = list.filter((q) => `${q.title} ${q.content}`.toLowerCase().includes(text));
        if (req.query.get("sort")?.includes("upvoteCount")) list = [...list].sort((a, b) => (b.upvoteCount ?? 0) - (a.upvoteCount ?? 0));
        return paged(list, size);
      },
    },
    {
      method: "POST", path: "/community/qna/questions",
      reply: (req) => {
        const body = req.body as { courseId: string; lessonId?: string; title: string; content: string };
        const q: QuestionDto = { id: `q-${Date.now()}`, ...body, userId: me, user: { userId: me, name: PEOPLE[me] }, upvoteCount: 0, hasUpvoted: false, answersCount: 0, createdAt: new Date().toISOString() };
        store.questions.set(body.courseId, [q, ...questionsOf(body.courseId, now)]);
        return ok(q);
      },
    },
    { method: "GET", path: /^\/community\/qna\/questions\/([^/]+)\/answers$/, reply: (_req, m) => paged(answersOf(m![1]), 50) },
    { method: "GET", path: /^\/community\/qna\/answers\/([^/]+)\/replies$/, reply: (_req, m) => paged(store.answers.get(`${m![1]}:replies`) ?? [], 50) },
    {
      method: "POST", path: "/community/qna/answers",
      reply: (req) => {
        const body = req.body as { questionId: string; parentAnswerId?: string; content: string };
        const key = body.parentAnswerId ? `${body.parentAnswerId}:replies` : body.questionId;
        const answer: AnswerDto = { id: `a-${Date.now()}`, ...body, userId: me, user: { userId: me, name: PEOPLE[me] }, isInstructorAnswer: me === "u-instructor", upvoteCount: 0, hasUpvoted: false, depth: body.parentAnswerId ? 1 : 0, repliesCount: 0, createdAt: new Date().toISOString() };
        store.answers.set(key, [...(store.answers.get(key) ?? []), answer]);
        return ok(answer);
      },
    },
    { method: "POST", path: /^\/community\/qna\/(questions|answers)\/[^/]+\/(upvote|report)$/, reply: () => ok(null) },
    { method: "PUT", path: /^\/community\/qna\/answers\/[^/]+\/helpful$/, reply: () => ok(null) },
    { method: "DELETE", path: /^\/community\/qna\/answers\/[^/]+\/helpful$/, reply: () => ok(null) },
    { method: "DELETE", path: /^\/community\/qna\/(questions|answers)\/[^/]+$/, reply: () => ok(null) },
  ];
}

export function campusBoardRoutes({ persona, state, now }: FixtureContext): FixtureRoute[] {
  const me = persona === "instructor" ? "u-instructor" : "u-learner";
  const qna = previewProposal("cmp-board") || previewProposal("qna-data") ? qnaRoutes(me, now) : [];
  // the campus's own loading and error states answer every /campus call (fixtures/campus.ts)
  if (state === "loading" || state === "error") return qna;
  return [
    ...qna,
    { method: "GET", path: /^\/campus\/zones\/([^/]+)\/courses$/, reply: (_req, m) => ok(COURSES[m![1]]?.(persona) ?? []) },
    {
      method: "GET", path: /^\/campus\/places\/(zone|club)\/([^/]+)\/threads$/,
      reply: (req, m) => {
        const all = threadsOf(m![1] as "zone" | "club", m![2], me, now);
        const sorted = [...all.filter((t) => t.pinned), ...all.filter((t) => !t.pinned).sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))];
        // the first page holds every pinned thread and up to five others here, so the end of the list loads a second
        const first = sorted.filter((t) => t.pinned).length + 5;
        const second = req.query.get("cursor") === "p2";
        const items = (second ? sorted.slice(first) : sorted.slice(0, first)).map((t) => ({ ...t, body: t.body.slice(0, 280) }));
        return ok({ items, nextCursor: !second && sorted.length > first ? "p2" : null });
      },
    },
    {
      method: "POST", path: /^\/campus\/places\/(zone|club)\/([^/]+)\/threads$/,
      reply: (req, m) => {
        if (previewProposal("cmp-board-429")) return problem(429, "Too many threads");
        const body = req.body as { title: string; body: string };
        const at = new Date().toISOString();
        const thread: BoardThread = { id: `t-${Date.now()}`, placeKind: m![1] as "zone" | "club", placeId: m![2], authorId: me, authorName: PEOPLE[me], ...body, pinned: false, locked: false, replyCount: 0, lastActivityAt: at, createdAt: at, editedAt: null, mine: true };
        threadsOf(thread.placeKind, thread.placeId, me, now).unshift(thread);
        return { status: 201, body: { success: true, data: thread } };
      },
    },
    {
      method: "GET", path: /^\/campus\/threads\/([^/]+)$/,
      reply: (_req, m) => {
        // a deep link before the list was read: the zone's threads are seeded first
        threadsOf("zone", "z-lan", me, now);
        const found = findThread(m![1]);
        if (!found) return problem(404, "Thread not found");
        return ok({ thread: found.th, replies: repliesOf(found.th, me, now), nextCursor: null });
      },
    },
    {
      method: "POST", path: /^\/campus\/threads\/([^/]+)\/replies$/,
      reply: (req, m) => {
        const found = findThread(m![1]);
        if (!found) return problem(404, "Thread not found");
        if (found.th.locked) return problem(423, "Locked");
        const reply: BoardReply = { id: `r-${Date.now()}`, threadId: found.th.id, authorId: me, authorName: PEOPLE[me], body: (req.body as { body: string }).body, createdAt: new Date().toISOString(), editedAt: null, mine: true };
        store.replies.set(found.th.id, [...repliesOf(found.th, me, now), reply]);
        Object.assign(found.th, { replyCount: found.th.replyCount + 1, lastActivityAt: reply.createdAt });
        return { status: 201, body: { success: true, data: reply } };
      },
    },
    {
      method: "PATCH", path: /^\/campus\/threads\/([^/]+)(\/moderation)?$/,
      reply: (req, m) => {
        const found = findThread(m![1]);
        if (!found) return problem(404, "Thread not found");
        Object.assign(found.th, req.body as object, m![2] ? {} : { editedAt: new Date().toISOString() });
        return ok(found.th);
      },
    },
    {
      method: "DELETE", path: /^\/campus\/threads\/([^/]+)$/,
      reply: (_req, m) => {
        const found = findThread(m![1]);
        if (found) found.list.splice(found.list.indexOf(found.th), 1);
        return { status: 204 };
      },
    },
    {
      method: "PATCH", path: /^\/campus\/replies\/([^/]+)$/,
      reply: (req, m) => {
        for (const list of store.replies.values()) {
          const r = list.find((x) => x.id === m![1]);
          if (r) return ok(Object.assign(r, { body: (req.body as { body: string }).body, editedAt: new Date().toISOString() }));
        }
        return problem(404, "Reply not found");
      },
    },
    {
      method: "DELETE", path: /^\/campus\/replies\/([^/]+)$/,
      reply: (_req, m) => {
        for (const [threadId, list] of store.replies) {
          const i = list.findIndex((x) => x.id === m![1]);
          if (i < 0) continue;
          list.splice(i, 1);
          const found = findThread(threadId);
          if (found) found.th.replyCount = Math.max(0, found.th.replyCount - 1);
        }
        return { status: 204 };
      },
    },
    { method: "POST", path: /^\/campus\/(threads|replies)\/[^/]+\/report$/, reply: () => ({ status: 204 }) },
  ];
}

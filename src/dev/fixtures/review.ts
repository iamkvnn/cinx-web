import { previewProposal } from "@/shared/config/preview";
import type { ReviewAnswer, ReviewItem, ReviewToday } from "@/shared/types/review";
import { ok } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

type Keyed = ReviewItem & { key: string; explanation: string };

const item = (id: string, course: [string, string], lesson: [string, string], box: number, q: Pick<ReviewItem, "questionText" | "questionType"> & { options?: ReviewItem["options"] }, key: unknown, explanation: string): Keyed => ({
  reviewItemId: id, courseId: course[0], courseTitle: course[1], lessonId: lesson[0], lessonTitle: lesson[1], box,
  questionId: `q-${id}`, scoringMethod: "ALL_OR_NOTHING", options: q.options ?? [], questionText: q.questionText, questionType: q.questionType,
  key: JSON.stringify(key), explanation,
});

const REACT: [string, string] = ["c-react", "React 19 thực chiến: từ component tới Server Components"];
const SQL: [string, string] = ["c-sql", "SQL cho người làm dữ liệu"];
const NODE: [string, string] = ["c-node", "Node.js và Express căn bản"];
const opt = (id: string, optionText: string, side: string | null = null) => ({ id, optionText, side });

/** Eight missed quiz questions over three courses, every question type, boxes 1 to 5; each carries its key. */
const ITEMS: Keyed[] = [
  item("r1", REACT, ["l5", "Route, layout và loader"], 1, {
    questionType: "SINGLE_CHOICE", questionText: "Loader của React Router chạy vào lúc nào so với lúc route được render?",
    options: [opt("a", "Trước khi route render, để dữ liệu có sẵn khi component hiện ra"), opt("b", "Sau khi component đã mount xong"), opt("c", "Chỉ khi người dùng bấm vào một Link"), opt("d", "Song song với useEffect của component")],
  }, ["a"], "Loader chạy trước khi route render; component đọc kết quả bằng useLoaderData nên không phải chờ một vòng effect."),
  item("r2", REACT, ["l3", "State và các hook cơ bản"], 2, {
    questionType: "MULTI_CHOICE", questionText: "Những giá trị nào là falsy trong JavaScript? (chọn tất cả đáp án đúng)",
    options: [opt("m1", "0"), opt("m2", "\"\" (chuỗi rỗng)"), opt("m3", "[] (mảng rỗng)"), opt("m4", "null")],
  }, ["m1", "m2", "m4"], "Mảng rỗng là một object, nên luôn truthy; 0, chuỗi rỗng và null đều falsy."),
  item("r3", SQL, ["s4", "JOIN và quan hệ giữa các bảng"], 1, {
    questionType: "SHORT_TEXT", questionText: "Kiểu JOIN nào giữ lại mọi dòng của bảng bên trái, kể cả khi không có dòng khớp bên phải?",
  }, ["LEFT JOIN"], "LEFT JOIN (hay LEFT OUTER JOIN) giữ mọi dòng bên trái; cột của bảng phải là NULL khi không khớp."),
  item("r4", NODE, ["n2", "Middleware và vòng đời một request"], 3, {
    questionType: "ORDERING", questionText: "Sắp xếp các bước Express xử lý một request theo đúng thứ tự.",
    options: [opt("o1", "Middleware toàn cục (logger, body parser)"), opt("o2", "Middleware của router"), opt("o3", "Handler của route"), opt("o4", "Middleware xử lý lỗi")],
  }, ["o1", "o2", "o3", "o4"], "Express chạy middleware theo thứ tự khai báo; middleware lỗi (4 tham số) chỉ chạy khi có next(err)."),
  item("r5", REACT, ["l3", "State và các hook cơ bản"], 4, {
    questionType: "MATCHING", questionText: "Nối mỗi hook với công dụng của nó.",
    options: [opt("x1", "useRef", "LEFT"), opt("x2", "useMemo", "LEFT"), opt("x3", "useTransition", "LEFT"), opt("y1", "Giữ một giá trị giữa các lần render mà không render lại", "RIGHT"), opt("y2", "Ghi nhớ kết quả của một phép tính tốn kém", "RIGHT"), opt("y3", "Đánh dấu một cập nhật là không gấp", "RIGHT")],
  }, [{ optionId: "x1", matchText: "Giữ một giá trị giữa các lần render mà không render lại" }, { optionId: "x2", matchText: "Ghi nhớ kết quả của một phép tính tốn kém" }, { optionId: "x3", matchText: "Đánh dấu một cập nhật là không gấp" }], "useRef không gây render; useMemo nhớ kết quả theo dependency; useTransition cho phép React ngắt một cập nhật."),
  item("r6", SQL, ["s6", "Gom nhóm với GROUP BY và HAVING"], 2, {
    questionType: "SINGLE_CHOICE", questionText: "Muốn lọc các nhóm có tổng doanh thu trên 100 triệu sau khi GROUP BY, ta dùng mệnh đề nào?",
    options: [opt("a", "WHERE"), opt("b", "HAVING"), opt("c", "ORDER BY"), opt("d", "LIMIT")],
  }, ["b"], "WHERE lọc từng dòng trước khi gom nhóm; HAVING lọc trên kết quả đã gom, nên dùng được SUM()."),
  item("r7", NODE, ["n3", "Bất đồng bộ: callback, Promise và async/await"], 5, {
    questionType: "SINGLE_CHOICE", questionText: "Promise.all trả về gì khi một trong các Promise bị reject?",
    options: [opt("a", "Một mảng chỉ gồm các Promise đã thành công"), opt("b", "Reject ngay với lỗi của Promise đầu tiên bị reject"), opt("c", "Chờ mọi Promise xong rồi mới báo lỗi"), opt("d", "Bỏ qua lỗi và trả về undefined ở vị trí đó")],
  }, ["b"], "Promise.all dừng ở lỗi đầu tiên; muốn đợi tất cả và nhận từng kết quả, dùng Promise.allSettled."),
  item("r8", REACT, ["l7", "Server Components và Suspense"], 1, {
    questionType: "MULTI_CHOICE", questionText: "Trong React Server Components, điều nào sau đây đúng? (chọn tất cả đáp án đúng)",
    options: [opt("k1", "Server Component có thể đọc cơ sở dữ liệu trực tiếp"), opt("k2", "Server Component dùng được useState"), opt("k3", "Client Component cần chỉ thị \"use client\" ở đầu file"), opt("k4", "Server Component không gửi JavaScript của nó xuống trình duyệt")],
  }, ["k1", "k3", "k4"], "Server Component không có state hay effect; nó chạy trên máy chủ và chỉ gửi kết quả render xuống."),
];

const DAY = 86_400_000;
const INTERVALS = [1, 3, 7, 14, 30];
const isoDay = (now: Date, days: number) => new Date(now.getTime() + days * DAY).toISOString().slice(0, 10);
/** Ordering compares in order; choices and matches as sets; short text ignores case and spaces at the ends. */
function graded(it: Keyed, given: string) {
  try {
    const norm = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : JSON.stringify(v));
    const [mine, want] = [JSON.parse(given) as unknown[], JSON.parse(it.key) as unknown[]].map((list) => list.map(norm));
    if (it.questionType !== "ORDERING") { mine.sort(); want.sort(); }
    return mine.length === want.length && mine.every((v, k) => v === want[k]);
  } catch {
    return false;
  }
}

/**
 * Today's spaced review (`ReviewApi`): eight due, graded against each item's key with the Leitner moves of
 * LEITNER_V1. `rv-few` keeps three; the states turn the queue empty, failing or pending (`states.ts`).
 */
export function reviewRoutes({ persona, now }: FixtureContext): FixtureRoute[] {
  if (persona !== "learner") return [];
  const items = previewProposal("rv-few") ? ITEMS.slice(0, 3) : ITEMS;
  const today: ReviewToday = { dueTotal: items.length, dailyCap: 20, items: items.map(({ key: _key, explanation: _e, ...rest }) => rest) };
  return [
    { method: "GET", path: "/learning/reviews/today", reply: () => ok(today) },
    {
      method: "POST",
      path: /^\/learning\/reviews\/([^/]+)\/attempts$/,
      reply: (req, m) => {
        const it = ITEMS.find((x) => x.reviewItemId === m![1]);
        if (!it) return { status: 404, body: { success: false, message: "Not found" } };
        const correct = graded(it, String((req.body as { userAnswer?: string } | null)?.userAnswer ?? "[]"));
        const graduated = correct && it.box === 5;
        const box = correct ? Math.min(5, it.box + 1) : 1;
        const answer: ReviewAnswer = { correct, score: correct ? 1 : 0, correctAnswer: it.key, explanation: it.explanation, box, nextDueOn: graduated ? null : isoDay(now, INTERVALS[box - 1]), graduated };
        return ok(answer);
      },
    },
  ];
}

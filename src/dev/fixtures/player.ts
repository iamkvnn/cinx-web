import { previewProposal } from "@/shared/config/preview";
import type { CourseCurriculumResponse, VideoLessonResponse, VideoQuestionResponse } from "@/shared/types/course";
import type { LearningPathDraftPayload, PendingAction } from "@/shared/types/assistant";
import type { CourseLocks, LessonNote, OwlSkinSlot, OwlSkinUnlockRule, OwlWardrobeItemResponse, OwlWardrobeResponse, VideoLessonTrackingHistoryResponse } from "@/shared/types/learning";
import { CURRICULUM, LEARNING_PATHS, cover } from "@/dev/gallery/mocks/learner";
import type { LearningPathItemResponse, LearningPathResponse } from "@/shared/types/learning";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// no videoUrl: the dev server has no HLS sample, so the player shows its "being processed" box
const VIDEO: VideoLessonResponse = { duration: 900, status: "READY", hasQuestions: false, questionCount: 0, hasSubtitles: false, subtitleCount: 0, subtitles: [] };

// lesson l5 of c-react has a READY Vietnamese transcript (public/preview/c-react-l5.vi.vtt), so its Lời giảng tab shows
const TRANSCRIBED: VideoLessonResponse = {
  ...VIDEO,
  hasSubtitles: true,
  subtitleCount: 1,
  subtitles: [{ id: "sub-l5-vi", languageCode: "vi", displayName: "Tiếng Việt", fileUrl: "/preview/c-react-l5.vi.vtt", format: "VTT", source: "MANUAL", status: "READY", isDefault: true }],
};

const NOTES: LessonNote[] = [
  { id: "n1", courseId: "c-react", lessonId: "l5", lessonTitle: "Route, layout và loader", content: "loader chạy trước khi route render, lỗi đi vào errorElement.", positionSeconds: 192, createdAt: "2026-10-13T20:10:00+07:00" },
  { id: "n2", courseId: "c-react", lessonId: "l5", lessonTitle: "Route, layout và loader", content: "Layout route giữ header khi đổi trang con.", positionSeconds: 305, createdAt: "2026-10-13T20:14:00+07:00" },
];

// the whole catalog as a learner with a best streak of 7 sees it: free and 3–7 day items open, the rest locked
const item = (code: string, slot: OwlSkinSlot, unlockRule: OwlSkinUnlockRule, extra: Partial<OwlWardrobeItemResponse> = {}): OwlWardrobeItemResponse =>
  ({ code, slot, unlockRule, seasonOpen: false, unlocked: unlockRule === "FREE" || (unlockRule === "STREAK" && (extra.streakDays ?? 0) <= 7), ...extra });
const TET = { seasonStartsOn: "2027-01-30", seasonEndsOn: "2027-02-14" };
const WARDROBE: OwlWardrobeResponse = {
  equipped: { palette: "gold", head: "headphones", face: null, effect: null, hold: "book" },
  items: [
    item("brown", "PALETTE", "FREE"), item("grad-cap", "HEAD", "FREE"), item("round-glasses", "FACE", "STREAK", { streakDays: 3 }),
    item("snow", "PALETTE", "STREAK", { streakDays: 7 }), item("sparkle-trail", "EFFECT", "STREAK", { streakDays: 30 }), item("crown", "HEAD", "STREAK", { streakDays: 100 }),
    item("tet-scarf", "PALETTE", "SEASON", TET), item("non-la", "HEAD", "SEASON", TET),
    item("gold", "PALETTE", "FREE"), item("headphones", "HEAD", "FREE"), item("book", "HOLD", "FREE"), item("ear-pencil", "HEAD", "STREAK", { streakDays: 3 }),
    item("cinnamon", "PALETTE", "STREAK", { streakDays: 7 }), item("helmet", "HEAD", "STREAK", { streakDays: 7 }), item("peach", "PALETTE", "STREAK", { streakDays: 30 }),
    item("star-lantern", "HOLD", "SEASON", { seasonStartsOn: "2027-09-08", seasonEndsOn: "2027-09-22" }),
  ],
  highestStreak: 7,
};

// the active path's detail: four named phases; the second mixes React and Node lessons
const REACT = (CURRICULUM.sections ?? []).flatMap((sec) => sec.lessons ?? []);
const NODE = ["Node chạy thế nào", "Express và router", "Middleware", "Kiểm tra nhanh", "Kết nối PostgreSQL", "Xác thực với JWT", "Upload file", "Kiểm thử API", "Kiểm tra chương", "Hàng đợi việc nền", "Ghi log và theo dõi", "Phân trang và lọc", "Kiểm tra nhanh", "Bảo mật API", "Hiệu năng truy vấn", "Kiểm tra chương", "Dự án: API khoá học", "Tổng kết"];
const SHIP = Array.from({ length: 30 }, (_, i) => (i % 4 === 3 ? `Kiểm tra phần ${Math.floor(i / 4) + 1}` : `Triển khai, phần ${i + 1}`));
const react = (i: number): LearningPathItemResponse => {
  const l = REACT[i];
  return { courseId: "c-react", lessonId: l.id, courseTitle: "React 19 thực chiến", courseThumbnailUrl: cover(3), lessonTitle: l.title, lessonType: l.lessonType, durationMinutes: l.videoDurationSeconds ? Math.round(l.videoDurationSeconds / 60) : l.duration ?? 10, isCompleted: i < 4, entitled: true };
};
const node = (i: number): LearningPathItemResponse => ({ courseId: "c-node", lessonId: `c-node-l${i}`, courseTitle: "Node.js và Express: API cho sản phẩm thật", courseThumbnailUrl: cover(8), lessonTitle: NODE[i], lessonType: i % 4 === 3 ? "QUIZ" : "VIDEO", durationMinutes: 12, isCompleted: false, entitled: true });
const ship = (i: number): LearningPathItemResponse => ({ courseId: "c-fullstack", lessonId: `c-fullstack-l${i}`, courseTitle: "Fullstack JavaScript: triển khai trên AWS", courseThumbnailUrl: cover(9), lessonTitle: SHIP[i], lessonType: i % 4 === 3 ? "QUIZ" : "VIDEO", durationMinutes: 12, isCompleted: false, entitled: true });
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const PHASED: LearningPathItemResponse[] = [
  ...range(0, 8).map((i) => ({ ...react(i), phase: "Nền tảng React" })),
  ...range(0, 5).flatMap((i) => [{ ...react(8 + i), phase: "Dữ liệu và API" }, { ...node(i), phase: "Dữ liệu và API" }]),
  ...range(5, 18).map((i) => ({ ...node(i), phase: "Backend vững chắc" })),
  ...range(0, 30).map((i) => ({ ...ship(i), phase: "Triển khai thật" })),
].map((item, orderIndex) => ({ ...item, id: `pi-${orderIndex}`, orderIndex }));
// "+many" in the frame name: nine phases, some with long names, to check that the page holds
const MANY_NAMES = ["Nền tảng HTML, CSS và tư duy lập trình cho người mới bắt đầu", "JavaScript hiện đại", "React căn bản", "Định tuyến và dữ liệu phía client", "Node.js và Express", "Cơ sở dữ liệu quan hệ với PostgreSQL trong dự án thật", "Kiểm thử", "Docker và CI/CD", "Triển khai và vận hành trên AWS"];
const MANY: LearningPathItemResponse[] = PHASED.map((item, i) => ({ ...item, phase: MANY_NAMES[Math.min(MANY_NAMES.length - 1, Math.floor((i / PHASED.length) * MANY_NAMES.length))] }));
const many = () => previewProposal("many");
const PATH_DETAIL = (): LearningPathResponse => ({ ...LEARNING_PATHS[0], items: many() ? MANY : PHASED });

// the path workspace: a session's draft with the same phases, and its curricula; a PATCH answers the saved draft
const curriculumOf = (courseId: string, titles: string[]): CourseCurriculumResponse => ({
  courseId,
  sections: [{ id: `${courseId}-s1`, title: "Chương 1", orderIndex: 0, lessons: titles.map((title, i) => ({ id: `${courseId}-l${i}`, title, orderIndex: i, lessonType: i % 4 === 3 ? "QUIZ" : "VIDEO", videoDurationSeconds: 720, isPreview: i < 2 })) }],
});
let draftVersion = 1;
let draftPayload: LearningPathDraftPayload = { title: "Trở thành Frontend Developer", description: null, items: PHASED.map((i) => ({ courseId: i.courseId!, lessonId: i.lessonId!, phase: i.phase })) };
// "building": the agent announced four phases and filled two; "+build-start": none filled yet;
// "unfinished": the same two of four, with the build stopped (the turn failed or was stopped)
const OUTLINE = ["Nền tảng React", "Dữ liệu và API", "Backend vững chắc", "Triển khai thật"];
const building = (): LearningPathDraftPayload => ({
  ...draftPayload,
  items: previewProposal("build-start") ? [] : draftPayload.items.filter((i) => i.phase === OUTLINE[0] || i.phase === OUTLINE[1]),
  outline: OUTLINE,
});
const draft = (): PendingAction<LearningPathDraftPayload> => ({
  origin: "ASSISTANT", id: "act-1", type: "learning_path.create", version: draftVersion, status: "PENDING", capabilityId: "learner.learning_path", sessionId: "s-draft",
  preview: {}, payload: previewProposal("building") || previewProposal("unfinished") ? building() : draftPayload, approverRule: "SELF", requiresMfa: false, result: null, errorCode: null, errorDetail: null,
  expiresAt: "2026-10-21T09:00:00+07:00", createdAt: "2026-10-14T08:30:00+07:00", decidedAt: null,
});

/** The lesson player, the path workspace's draft, and the learner's paths list. */
export function playerRoutes(_ctx: FixtureContext): FixtureRoute[] {
  return [
    { method: "GET", path: /^\/learning\/course-progress\/([^/]+)\/locks$/, reply: () => ok<CourseLocks>({ locks: {} }) },
    // a learner who has not asked for the certificate yet: the server answers 404
    { method: "GET", path: /^\/certificates\/my-certificate\/([^/]+)$/, reply: () => problem(404, "Certificate request not found") },
    { method: "GET", path: /^\/courses\/([^/]+)\/lessons\/([^/]+)\/videos$/, reply: (_req, m) => ok(m![1] === "c-react" && m![2] === "l5" ? TRANSCRIBED : VIDEO) },
    { method: "GET", path: /^\/courses\/([^/]+)\/lessons\/([^/]+)\/videos\/questions$/, reply: () => ok<VideoQuestionResponse[]>([]) },
    { method: "GET", path: /^\/learning\/courses\/([^/]+)\/lessons\/([^/]+)\/video-tracking\/history$/, reply: () => ok<VideoLessonTrackingHistoryResponse>({ currentPosition: 312, lastTrackingTime: "2026-10-13T20:20:00+07:00" }) },
    { method: "GET", path: /^\/learning\/courses\/([^/]+)\/lessons\/([^/]+)\/video-tracking\/submissions$/, reply: () => ok([]) },
    { method: "GET", path: /^\/learning\/courses\/([^/]+)\/lessons\/([^/]+)\/notes$/, reply: (_req, m) => ok(NOTES.filter((n) => n.lessonId === m![2])) },
    { method: "GET", path: /^\/learning\/courses\/([^/]+)\/notes$/, reply: () => ok(NOTES) },
    // the player's 10-second heartbeat
    { method: "POST", path: "/learning/activity", reply: () => ({ status: 204 }) },
    { method: "GET", path: "/learning/owl/wardrobe", reply: () => ok(WARDROBE) },
    // the assignment lesson l8 of c-react, not submitted yet (the server answers 404 for no submission)
    { method: "GET", path: /^\/courses\/([^/]+)\/lessons\/([^/]+)\/assignments$/, reply: () => ok({ description: "Dựng trang danh sách khoá học với React Router: loader lấy dữ liệu, trạng thái đang tải và lỗi, lọc theo chủ đề trên URL. Nộp link repo và một ảnh chụp màn hình.", attachments: [] }) },
    { method: "GET", path: "/assessments/assignment-submissions", reply: () => problem(404, "Submission not found") },
    { method: "GET", path: "/assistant/pending-actions", reply: (req) => ({ body: { items: req.query.get("sessionId") === "s-draft" ? [draft()] : [] } }) },
    {
      method: "PATCH",
      path: "/assistant/pending-actions/act-1",
      reply: (req) => {
        draftPayload = (req.body as { payload: LearningPathDraftPayload }).payload;
        draftVersion += 1;
        return { body: draft() };
      },
    },
    { method: "GET", path: "/assistant/sessions/s-draft/messages", reply: () => ({ body: { session: { id: "s-draft", persona: "learner", placement: "learning_path", title: "Trở thành Frontend Developer", updatedAt: "2026-10-12T02:00:00Z", summary: null, compactedMessages: 0, contextTokens: null, contextLimit: null }, turns: [] } }) },
    { method: "GET", path: "/courses/c-node/curriculum", reply: () => ok(curriculumOf("c-node", NODE)) },
    { method: "GET", path: "/courses/c-fullstack/curriculum", reply: () => ok(curriculumOf("c-fullstack", SHIP)) },
    { method: "GET", path: "/learning/paths", reply: () => ok(LEARNING_PATHS) },
    { method: "GET", path: /^\/learning\/paths\/([^/]+)$/, reply: (_req, m) => ok(m![1] === "p1" ? PATH_DETAIL() : LEARNING_PATHS.find((p) => p.id === m![1]) ?? PATH_DETAIL()) },
  ];
}

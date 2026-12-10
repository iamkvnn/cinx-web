import { courseLive, editorCourse, grading, hoursAgo, team } from "@/dev/gallery/mocks/studio-data";
import type {
  ArticleLessonResponse,
  AssignmentLessonResponse,
  CourseCurriculumResponse,
  CourseEngagementOverviewResponse,
  CourseReadiness,
  LessonReachResponse,
  DraftChanges,
  InstructorCourseRow,
  LessonResponse,
  QuizLessonResponse,
  QuizQuestionResponse,
  VideoLessonResponse,
  VideoQuestionResponse,
  CourseReviewNotesResponse,
} from "@/shared/types";
import { ok, problem } from "./envelope";
import { LAB_STUDIO_LESSON, LAB_STUDIO_TITLE } from "./lab-studio";
import { LAB_ENV_TITLE } from "./lab-environment-studio-data";
import { LAB_PROJECT_TITLE } from "./lab-project-studio-data";
import { previewProposal } from "@/shared/config/preview";
import type { FixtureContext, FixtureRoute } from "./types";

type Kind = NonNullable<LessonResponse["lessonType"]>;

// six chapters, 25 lessons, the mix and the long titles of a real course
const OUTLINE: [string, [string, Kind, number][]][] = [
  ["Nhập môn cơ sở dữ liệu quan hệ", [["Cơ sở dữ liệu quan hệ là gì và vì sao vẫn là lựa chọn mặc định", "VIDEO", 9], ["Cài MySQL 8 và DBeaver trên máy của bạn", "VIDEO", 12], ["Tài liệu đọc thêm: lịch sử mô hình quan hệ của Codd", "ARTICLE", 6]]],
  ["Mô hình thực thể – quan hệ (ERD)", [["Thực thể, thuộc tính và khoá: đọc một sơ đồ ERD", "VIDEO", 14], ["Quan hệ một–nhiều và nhiều–nhiều qua ví dụ thư viện", "VIDEO", 16], ["Bảng trung gian: khi nào cần khoá chính riêng", "VIDEO", 11], ["Kiểm tra nhanh: đọc sơ đồ ERD", "QUIZ", 8]]],
  ["Chuẩn hoá lược đồ", [["Dị thường dữ liệu: thêm, sửa, xoá", "VIDEO", 10], ["Chuẩn hoá 1NF, 2NF, 3NF từng bước", "VIDEO", 18], ["Khi nào nên phi chuẩn hoá có chủ đích", "VIDEO", 9], ["Tài liệu đọc thêm: BCNF và các dạng chuẩn cao hơn", "ARTICLE", 7], ["Kiểm tra nhanh: chuẩn hoá", "QUIZ", 10]]],
  ["Truy vấn SQL từ cơ bản đến nâng cao", [["SELECT, WHERE và ORDER BY", "VIDEO", 12], ["JOIN nhiều bảng không bị nhân bản dòng", "VIDEO", 17], ["GROUP BY, HAVING và hàm cửa sổ", "VIDEO", 19], ["Truy vấn con và CTE đệ quy", "VIDEO", 15]]],
  ["Chỉ mục và tối ưu truy vấn", [["Chỉ mục B-Tree hoạt động thế nào", "VIDEO", 13], ["Đọc EXPLAIN để tìm truy vấn chậm", "VIDEO", 16], ["Những lỗi thường gặp khi đánh chỉ mục", "VIDEO", 11], ["Kiểm tra nhanh: chỉ mục và EXPLAIN", "QUIZ", 9]]],
  ["Dự án cuối khoá: thư viện số", [["Phân tích nghiệp vụ thư viện số", "VIDEO", 10], ["Bài tập: thiết kế lược đồ cho thư viện", "ASSIGNMENT", 45], ["Tối ưu truy vấn báo cáo mượn trả", "VIDEO", 14], ["Tổng kết và hướng đi tiếp theo", "VIDEO", 6]]],
];

const COURSE_ID = courseLive.id;
/** The video lesson left without a file, so the tree, the rail and the readiness ring have one gap to show. */
const EMPTY_VIDEO = "l-5-3";

export const editorCurriculum: CourseCurriculumResponse = {
  courseId: COURSE_ID,
  sections: OUTLINE.map(([title, lessons], s) => ({
    id: `s-${s + 1}`,
    title,
    orderIndex: s,
    duration: lessons.reduce((n, [, , min]) => n + min, 0),
    lessons: lessons.map(([lessonTitle, lessonType, duration], i) => ({
      id: `l-${s + 1}-${i + 1}`,
      title: lessonTitle,
      lessonType,
      duration,
      orderIndex: i,
      isPreview: s === 0 && i < 2,
      prerequisiteIds: lessonType === "QUIZ" && i > 0 ? [`l-${s + 1}-${i}`] : [],
      updatedAt: hoursAgo(s + i),
    })),
  })),
};

const LESSONS = editorCurriculum.sections!.flatMap((s) => s.lessons!);

/** The lab preview: the final project's assignment becomes a LAB lesson. */
function labCurriculum(): CourseCurriculumResponse {
  return { ...editorCurriculum, sections: editorCurriculum.sections!.map((s) => ({ ...s, lessons: s.lessons!.map((l) => (l.id === LAB_STUDIO_LESSON ? { ...l, title: previewProposal("lab-env-studio") ? LAB_ENV_TITLE : previewProposal("lab-project-studio") ? LAB_PROJECT_TITLE : LAB_STUDIO_TITLE, lessonType: "LAB" as const, duration: 25 } : l)) })) };
}

// learners drop off unevenly: a few lessons lose many (the normalisation lesson most, with the most questions)
const LEARNERS = courseLive.learners ?? 0;
const DROPS = [0, 1.4, 3.1, 0.6, 1.2, 0.8, 2.4, 1.1, 9.6, 1.3, 2.2, 1.9, 0.7, 1.5, 3.4, 0.9, 1.2, 4.1, 0.8, 0.6, 1.0, 5.2, 0.9, 0.7];
const QUESTIONS = [2, 5, 0, 3, 4, 1, 0, 6, 14, 2, 0, 1, 3, 4, 7, 2, 5, 3, 0, 1, 2, 4, 1, 0];
const REACH: LessonReachResponse = {
  learners: LEARNERS,
  lessons: editorCurriculum.sections!.flatMap((s) => s.lessons!.map((l) => ({ l, section: s.title! }))).map(({ l, section }, i) => {
    const percent = Math.round((94 - DROPS.slice(0, i + 1).reduce((a, b) => a + b, 0)) * 10) / 10;
    return { lessonId: l.id!, position: i + 1, sectionTitle: section, title: l.title!, type: l.lessonType!, completedCount: Math.round((LEARNERS * percent) / 100), percent, questionCount: QUESTIONS[i] ?? 0 };
  }),
};

const ENGAGEMENT: CourseEngagementOverviewResponse = {
  activeLearnersInRange: 412,
  totalLearningSeconds: 1_386_000,
  averageProgressPercent: 58.4,
  completionRate: 31.2,
  activityByTime: Array.from({ length: 30 }, (_, d) => ({ timeLabel: hoursAgo(24 * (29 - d)).slice(0, 10), activeSeconds: 32_000 + ((d * 7919) % 29_000) + (d % 7 >= 5 ? -14_000 : 0) })),
};
const lessonOf = (id: string) => LESSONS.find((l) => l.id === id);

export const editorRow: InstructorCourseRow = { ...courseLive, hasPendingChanges: true, lessonCount: LESSONS.length, readyLessonCount: LESSONS.length - 1, durationMinutes: LESSONS.reduce((n, l) => n + (l.duration ?? 0), 0) };

const READINESS: CourseReadiness = {
  ready: false,
  totalLessons: LESSONS.length,
  readyLessons: LESSONS.length - 1,
  problems: [{ code: "LESSON_EMPTY", lessonId: EMPTY_VIDEO, lessonTitle: lessonOf(EMPTY_VIDEO)?.title, lessonType: "VIDEO" }],
};

const video = (id: string): VideoLessonResponse => {
  const lesson = lessonOf(id);
  const n = LESSONS.filter((l) => l.lessonType === "VIDEO").findIndex((l) => l.id === id) + 1;
  const seconds = (lesson?.duration ?? 10) * 60 - 17;
  return {
    // same origin, so the preview never leaves the dev server; the player shows its frame without media
    videoUrl: `/preview-media/bai-giang-${String(n).padStart(2, "0")}.webm`,
    fileName: `bai-giang-${String(n).padStart(2, "0")}.webm`,
    fileType: "video/webm",
    fileSize: 18_400_000 + n * 1_350_000,
    duration: seconds,
    status: "READY",
    hasQuestions: n % 3 === 1,
    questionCount: n % 3 === 1 ? 2 : 0,
    hasSubtitles: true,
    subtitleCount: 2,
    subtitles: [
      { id: `st-${id}`, languageCode: "vi", displayName: "Tiếng Việt", isDefault: true, status: "READY", format: "VTT", source: "AI_GENERATED", fileUrl: `/preview-media/${id}.vi.vtt`, fileName: `${id}.vi.vtt`, fileType: "text/vtt", fileSize: 14_200 },
      { id: `st-${id}-en`, languageCode: "en", displayName: "English", status: "READY", format: "VTT", source: "AI_TRANSLATED", fileUrl: `/preview-media/${id}.en.vtt`, fileName: `${id}.en.vtt`, fileType: "text/vtt", fileSize: 13_900 },
    ],
  };
};

const VIDEO_QUESTIONS: VideoQuestionResponse[] = [
  { id: "vq1", questionText: "Ý chính của đoạn vừa xem là gì: dữ liệu được tổ chức thành bảng có quan hệ với nhau?", questionType: "SINGLE_CHOICE", timestampSeconds: 74, options: [{ id: "o1", optionText: "Đúng", isCorrect: true }, { id: "o2", optionText: "Sai", isCorrect: false }] },
  { id: "vq2", questionText: "Chọn mọi hệ quản trị cơ sở dữ liệu quan hệ trong danh sách", questionType: "MULTI_CHOICE", timestampSeconds: 312, options: [{ id: "o3", optionText: "MySQL", isCorrect: true }, { id: "o4", optionText: "PostgreSQL", isCorrect: true }, { id: "o5", optionText: "Redis", isCorrect: false }] },
];

const ARTICLE: ArticleLessonResponse = { articleUrl: "/preview-media/tai-lieu.pdf", fileName: "lich-su-mo-hinh-quan-he.pdf", fileType: "application/pdf", fileSize: 2_480_000 };

const QUIZ: QuizLessonResponse = { numberOfQuestionPerQuizSession: 5, maxAttempt: 3, duration: 15, isReviewAllowed: true, isShowAnswersOnReview: true, shuffleQuestions: true, shuffleOptions: true, scoringMode: "HIGHEST", hasPendingSync: false };

const QUIZ_QUESTIONS: QuizQuestionResponse[] = [
  { id: "q1", questionText: "Trong sơ đồ ERD, hình thoi biểu diễn điều gì?", questionType: "SINGLE_CHOICE", scoringMethod: "ALL_OR_NOTHING", options: [{ id: "a1", optionText: "Thực thể", isCorrect: false }, { id: "a2", optionText: "Quan hệ", isCorrect: true }, { id: "a3", optionText: "Thuộc tính", isCorrect: false }] },
  { id: "q2", questionText: "Chọn mọi cột có thể làm khoá ứng viên của bảng Độc giả, biết rằng email và số điện thoại đều là duy nhất", questionType: "MULTI_CHOICE", scoringMethod: "PARTIAL_CREDIT", options: [{ id: "a4", optionText: "Mã độc giả", isCorrect: true }, { id: "a5", optionText: "Email", isCorrect: true }, { id: "a6", optionText: "Họ tên", isCorrect: false }] },
  { id: "q3", questionText: "Sắp xếp các bước chuẩn hoá theo đúng thứ tự", questionType: "ORDERING", scoringMethod: "ALL_OR_NOTHING", options: [{ id: "a7", optionText: "1NF", optionOrder: 1 }, { id: "a8", optionText: "2NF", optionOrder: 2 }, { id: "a9", optionText: "3NF", optionOrder: 3 }] },
  { id: "q4", questionText: "Giải thích vì sao nên dùng khoá thay thế cho bảng Phiếu mượn.", questionType: "ESSAY", scoringMethod: "ALL_OR_NOTHING", options: [], referenceAnswer: "Khoá tự nhiên có thể thay đổi; khoá thay thế ổn định và gọn." },
];

const ASSIGNMENT: AssignmentLessonResponse = {
  description: grading.description ?? undefined,
  attachments: [{ id: "at1", fileName: "de-bai-thu-vien-so.pdf", fileType: "application/pdf", fileSize: 640_000, attachmentUrl: "/preview-media/de-bai.pdf" }],
};

const CHANGES: DraftChanges = {
  hasLiveVersion: true,
  course: [{ field: "description", before: courseLive.description, after: `${courseLive.description} Có thêm chương dự án cuối khoá.` }],
  sections: { added: [{ id: "s-6", title: OUTLINE[5][0] }], removed: [], renamed: [{ id: "s-3", title: OUTLINE[2][0], before: "Chuẩn hoá" }], moved: [] },
  lessons: {
    added: LESSONS.filter((l) => l.id?.startsWith("l-6-")).map((l) => ({ lessonId: l.id!, title: l.title!, sectionTitle: OUTLINE[5][0], type: l.lessonType! })),
    removed: [],
    changed: [{ lessonId: "l-2-3", title: lessonOf("l-2-3")!.title!, sectionTitle: OUTLINE[1][0], changes: ["TITLE", "DURATION"] }],
  },
};

const LESSON = /^\/courses\/c-db\/lessons\/([^/]+)/;
const lessonId = (path: string) => path.match(LESSON)?.[1] ?? "";

/** The course editor (`/instructor/courses/c-db/edit`): a live course with an update in progress. */
/** The row in the lifecycle a frame names: "review" (sent, locked), "fix" (sent back with notes), else live with an update. */
function rowFor(): InstructorCourseRow {
  if (previewProposal("review")) return { ...editorRow, lifecycle: "IN_REVIEW", hasPendingChanges: false, submittedAt: hoursAgo(20), lifecycleDate: hoursAgo(20) };
  if (previewProposal("fix")) return { ...editorRow, lifecycle: "NEEDS_FIX", hasPendingChanges: false, reviewNoteCount: REVIEW_NOTES.notes.length, lifecycleDate: hoursAgo(5) };
  return editorRow;
}

const REVIEW_NOTES: CourseReviewNotesResponse = {
  reason: "Âm thanh bài mở đầu bị rè ở đoạn giữa, và ảnh bìa còn chữ quá nhỏ. Sửa hai chỗ này rồi gửi lại nhé.",
  notes: [
    { id: "rn-1", courseId: COURSE_ID, target: "LESSON", lessonId: "l-1-1", lessonTitle: "Cơ sở dữ liệu quan hệ là gì và vì sao vẫn là lựa chọn mặc định", sectionTitle: "Nhập môn cơ sở dữ liệu quan hệ", videoSecond: 74, content: "Từ 01:14 tiếng bị rè, khó nghe phần giải thích khoá ngoại.", status: "SENT", createdAt: hoursAgo(6), sentAt: hoursAgo(5) },
    { id: "rn-2", courseId: COURSE_ID, target: "COVER", lessonId: null, lessonTitle: null, sectionTitle: null, videoSecond: null, content: "Chữ trên ảnh bìa quá nhỏ khi xem trên điện thoại.", status: "SENT", createdAt: hoursAgo(6), sentAt: hoursAgo(5) },
  ],
};

export function editorRoutes(ctx: FixtureContext): FixtureRoute[] {
  return [
    { method: "GET", path: `/learning/instructor/courses/${COURSE_ID}`, reply: () => ok(rowFor()) },
    { method: "GET", path: `/courses/${COURSE_ID}/review-notes`, reply: () => ok(previewProposal("fix") ? REVIEW_NOTES : { reason: null, notes: [] }) },
    { method: "GET", path: `/courses/${COURSE_ID}/collaborators`, reply: () => ok(team) },
    { method: "GET", path: `/learning/instructor/courses/${COURSE_ID}/lesson-reach`, reply: () => ok(REACH) },
    { method: "GET", path: `/learning/courses/${COURSE_ID}/engagement/overview`, reply: () => ok(ENGAGEMENT) },
    { method: "GET", path: `/courses/${COURSE_ID}/draft`, reply: () => ok({ ...editorCourse, status: "DRAFT" }) },
    { method: "GET", path: `/courses/${COURSE_ID}/draft/curriculum`, reply: () => ok(previewProposal("lab-studio") ? labCurriculum() : editorCurriculum) },
    { method: "GET", path: `/courses/${COURSE_ID}/draft/changes`, reply: () => ok(CHANGES) },
    { method: "GET", path: `/courses/${COURSE_ID}/readiness`, reply: () => ok(ctx.state === "empty" ? { ready: false, totalLessons: 0, readyLessons: 0, problems: [{ code: "NO_LESSON" }] } : READINESS) },
    { method: "GET", path: /^\/courses\/c-db\/lessons\/[^/]+\/videos\/questions$/, reply: () => ok(VIDEO_QUESTIONS) },
    { method: "GET", path: /^\/courses\/c-db\/lessons\/[^/]+\/videos\/subtitles\/jobs$/, reply: () => ok([]) },
    { method: "GET", path: /^\/courses\/c-db\/lessons\/[^/]+\/videos\/subtitles\/([^/]+)\/content$/, reply: (_req, m) => ok({ subtitleId: m![1], content: "WEBVTT\n\n00:00:01.000 --> 00:00:04.200\nChào các bạn, trong bài này chúng ta tìm hiểu cơ sở dữ liệu quan hệ.\n\n00:00:04.400 --> 00:00:08.900\nDữ liệu được tổ chức thành các bảng, mỗi bảng có hàng và cột.\n\n00:00:09.100 --> 00:00:13.600\nMỗi hàng là một bản ghi, mỗi cột là một thuộc tính.\n\n00:00:13.800 --> 00:00:18.000\nCác bảng liên kết với nhau qua khoá chính và khoá ngoại.\n\n00:00:18.300 --> 00:00:22.700\nVí dụ bảng độc giả và bảng phiếu mượn trong một thư viện.\n\n00:00:23.000 --> 00:00:27.400\nMỗi phiếu mượn trỏ tới đúng một độc giả qua mã độc giả.\n\n00:00:27.700 --> 00:00:31.900\nVì sao mô hình này vẫn là lựa chọn mặc định sau năm mươi năm?\n\n00:00:32.200 --> 00:00:36.800\nThứ nhất, nó bảo đảm tính nhất quán nhờ ràng buộc và giao dịch.\n\n00:00:37.000 --> 00:00:41.300\nThứ hai, ngôn ngữ SQL cho phép truy vấn linh hoạt và mạnh mẽ.\n\n00:00:41.600 --> 00:00:46.100\nThứ ba, hệ sinh thái công cụ rất lớn: MySQL, PostgreSQL, SQL Server.\n\n00:00:46.400 --> 00:00:50.000\nỞ bài sau chúng ta sẽ cài MySQL tám và DBeaver.\n\n00:00:50.300 --> 00:00:54.600\nHãy chuẩn bị máy tính có quyền cài đặt phần mềm nhé." }) },
    {
      method: "GET",
      path: /^\/courses\/c-db\/lessons\/[^/]+\/videos$/,
      reply: (req) => (lessonId(req.path) === EMPTY_VIDEO ? problem(404, "No video yet") : ok(video(lessonId(req.path)))),
    },
    { method: "GET", path: /^\/courses\/c-db\/lessons\/[^/]+\/articles$/, reply: () => ok(ARTICLE) },
    { method: "GET", path: /^\/courses\/c-db\/lessons\/[^/]+\/quizzes\/questions$/, reply: () => ok(QUIZ_QUESTIONS) },
    { method: "GET", path: /^\/courses\/c-db\/lessons\/[^/]+\/quizzes$/, reply: (req) => ok({ ...QUIZ, lessonId: lessonId(req.path) }) },
    { method: "GET", path: /^\/courses\/c-db\/lessons\/[^/]+\/assignments$/, reply: () => ok(ASSIGNMENT) },
    // writes succeed and echo what was sent, so autosave and reorders behave as on a healthy server
    ...["PUT", "PATCH", "POST"].map((method): FixtureRoute => ({ method, path: /^\/courses\/c-db(\/.*)?$/, reply: (req) => ok(req.body ?? {}) })),
    { method: "GET", path: /^\/assessments\/assignments\/([^/]+)\/grading$/, reply: (_req, m) => ok({ ...grading, lessonId: m![1] }) },
  ];
}

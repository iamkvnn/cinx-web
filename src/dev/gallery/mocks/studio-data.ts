import type {
  AssignmentGrading,
  CertificateConditions,
  CertificateRequestResponse,
  CollaboratorResponse,
  CourseInvitation,
  CourseLearnerRow,
  CourseReadiness,
  CourseResponse,
  CourseReviewNotesResponse,
  InboxCourse,
  InboxGroup,
  InboxResponse,
  InstructorActivity,
  InstructorCourseRow,
  InstructorLessonQuestion,
  InstructorOverview,
  InstructorPastAnswer,
  InstructorRevenueReport,
  LessonReachResponse,
  NotificationCounts,
  QuizSummary,
  UserNotificationResponse,
} from "@/shared/types";

// Mock data of the studio gallery sections: Vietnamese content, times relative to now so "3 giờ trước" stays true.

const NOW = Date.now();
/** Fixed for the whole gallery so relative labels do not move between renders. */
export const GALLERY_NOW = NOW;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** An ISO timestamp `hours` before now. */
export const hoursAgo = (hours: number) => new Date(NOW - hours * HOUR).toISOString();
const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** A gradient thumbnail as a data URI, so no specimen loads an image from the network. */
export function thumb(hue: number, label = "") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="136" viewBox="0 0 240 136"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 55%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 70% 35%)"/></linearGradient></defs><rect width="240" height="136" fill="url(#g)"/><text x="16" y="120" font-family="sans-serif" font-size="22" font-weight="700" fill="#fff">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const LONG_TITLE = "Kiến trúc vi dịch vụ với Spring Boot 3, Kafka, Kubernetes và quan sát hệ thống trong môi trường sản xuất thực tế cho đội ngũ kỹ sư";

// ── courses ───────────────────────────────────────────────────────

const baseCourse: InstructorCourseRow = {
  id: "c-db",
  title: "Thiết kế cơ sở dữ liệu quan hệ từ con số 0",
  description: "Từ mô hình thực thể – quan hệ đến chuẩn hoá, chỉ mục và tối ưu truy vấn SQL trên MySQL 8, với 12 bài tập thực hành có chấm điểm.",
  thumbnailUrl: thumb(250, "SQL"),
  categoryName: "Lập trình",
  lifecycle: "LIVE",
  hasPendingChanges: false,
  myRole: "OWNER",
  ownerId: "u-me",
  ownerName: "Nguyễn Minh Anh",
  lessonCount: 42,
  readyLessonCount: 42,
  durationMinutes: 612,
  publishedAt: hoursAgo(24 * 120),
  submittedAt: hoursAgo(24 * 122),
  archivedAt: null,
  updatedAt: hoursAgo(5),
  lifecycleDate: hoursAgo(24 * 120),
  learners: 1284,
  waiting: 7,
  overdue: 2,
  reviewNoteCount: 0,
  rating: 4.7,
  ratingCount: 312,
};

export const courseLive = baseCourse;
export const coursePending: InstructorCourseRow = { ...baseCourse, id: "c-ux", title: "Nghiên cứu người dùng cho sản phẩm số", thumbnailUrl: thumb(20, "UX"), hasPendingChanges: true, learners: 356, waiting: 2, overdue: 0, rating: 4.5, ratingCount: 48 };
export const courseDraft: InstructorCourseRow = {
  ...baseCourse,
  id: "c-py",
  title: "Lập trình Python cho người mới bắt đầu",
  description: "Biến, vòng lặp, hàm và một dự án nhỏ đọc dữ liệu thời tiết.",
  thumbnailUrl: null,
  lifecycle: "DRAFT",
  lessonCount: 9,
  readyLessonCount: 4,
  durationMinutes: 95,
  publishedAt: null,
  submittedAt: null,
  lifecycleDate: hoursAgo(30),
  updatedAt: hoursAgo(30),
  learners: 0,
  waiting: 0,
  overdue: 0,
  rating: null,
  ratingCount: 0,
};
export const courseReview: InstructorCourseRow = { ...courseDraft, id: "c-ml", title: "Học máy ứng dụng với scikit-learn", thumbnailUrl: thumb(160, "ML"), lifecycle: "IN_REVIEW", readyLessonCount: 9, submittedAt: hoursAgo(20), lifecycleDate: hoursAgo(20) };
export const courseNeedsFix: InstructorCourseRow = { ...courseDraft, id: "c-js", title: "JavaScript hiện đại: ES2024 và hơn thế", thumbnailUrl: thumb(50, "JS"), lifecycle: "NEEDS_FIX", readyLessonCount: 9, reviewNoteCount: 3, lifecycleDate: hoursAgo(50) };
export const courseArchived: InstructorCourseRow = { ...baseCourse, id: "c-php", title: "PHP 7 cơ bản (bản cũ)", thumbnailUrl: thumb(300, "PHP"), lifecycle: "ARCHIVED", archivedAt: hoursAgo(24 * 40), lifecycleDate: hoursAgo(24 * 40), learners: 87, waiting: 0, overdue: 0 };
export const courseLong: InstructorCourseRow = { ...baseCourse, id: "c-long", title: LONG_TITLE, description: `${LONG_TITLE}. Mỗi chương kết thúc bằng một bài lab triển khai lên cụm thật và một bài kiểm tra trắc nghiệm.`, learners: 1_204_331, waiting: 1234 };
export const courseEditorRole: InstructorCourseRow = { ...baseCourse, id: "c-net", title: "Mạng máy tính căn bản", thumbnailUrl: thumb(200, "NET"), myRole: "EDITOR", ownerId: "u-hoa", ownerName: "Trần Thị Hoa", learners: null, waiting: null, overdue: null };

export const courseRows = [courseLive, coursePending, courseDraft, courseReview, courseNeedsFix, courseArchived, courseLong, courseEditorRole];

export const reviewNotes: CourseReviewNotesResponse = {
  reason: "Một số bài học chưa đạt chuẩn nội dung, vui lòng xem các ghi chú bên dưới.",
  notes: [
    { id: "n1", courseId: "c-js", target: "LESSON", lessonId: "l-3", lessonTitle: "Closure và phạm vi biến", sectionTitle: "Chương 1 · Nền tảng", videoSecond: 312, content: "Âm thanh bị rè từ phút 5:12 đến 6:40.", status: "SENT", createdAt: hoursAgo(52), sentAt: hoursAgo(50) },
    { id: "n2", courseId: "c-js", target: "COVER", lessonId: null, lessonTitle: null, sectionTitle: null, videoSecond: null, content: "Ảnh bìa chứa logo của bên thứ ba.", status: "SENT", createdAt: hoursAgo(52), sentAt: hoursAgo(50) },
    { id: "n3", courseId: "c-js", target: "PRICING", lessonId: null, lessonTitle: null, sectionTitle: null, videoSecond: null, content: "Giá khuyến mãi không được thấp hơn 10% giá gốc.", status: "SENT", createdAt: hoursAgo(52), sentAt: hoursAgo(50) },
  ],
};

export const invitations: CourseInvitation[] = [
  { courseId: "c-k8s", courseTitle: "Kubernetes cho lập trình viên backend", thumbnailUrl: thumb(210, "K8s"), role: "MANAGER", invitedAt: hoursAgo(26), invitedBy: { id: "u-hoa", name: "Trần Thị Hoa", avatarUrl: null } },
  { courseId: "c-long", courseTitle: LONG_TITLE, thumbnailUrl: null, role: "EDITOR", invitedAt: hoursAgo(24 * 9), invitedBy: { id: "u-x", name: null, avatarUrl: null } },
];

export const categories = [
  { id: "cat-dev", name: "Lập trình" },
  { id: "cat-data", name: "Khoa học dữ liệu" },
  { id: "cat-design", name: "Thiết kế" },
  { id: "cat-biz", name: "Kinh doanh & khởi nghiệp" },
];

// ── overview ──────────────────────────────────────────────────────

/** 30 days ending today, as the 30N period builds them. */
export const last30 = Array.from({ length: 30 }, (_, i) => isoDay(new Date(NOW - (29 - i) * DAY)));

export const overview: InstructorOverview = {
  newLearners: 214,
  newLearnersPrevious: 180,
  totalLearners: 4_812,
  rating: 4.68,
  ratingPrevious: 4.61,
  reviews: 512,
  unrepliedReviews: 9,
  waiting: 23,
  overdue: 4,
  newLearnersByDay: last30.map((date, i) => ({ date, count: 3 + ((i * 7) % 11) })),
  courses: [
    { courseId: "c-db", title: courseLive.title, thumbnailUrl: courseLive.thumbnailUrl, status: "PUBLISHED", publishStatus: "PUBLISHED", learners: 1284, newLearners: 96, completionPercent: 38, rating: 4.7, waiting: 7 },
    { courseId: "c-long", title: LONG_TITLE, thumbnailUrl: null, status: "PUBLISHED", publishStatus: "PUBLISHED", learners: 1_204_331, newLearners: 12_045, completionPercent: 12, rating: 4.9, waiting: 1234 },
    { courseId: "c-js", title: courseNeedsFix.title, thumbnailUrl: courseNeedsFix.thumbnailUrl, status: "DRAFT", publishStatus: "REJECTED", learners: 0, newLearners: 0, completionPercent: null, rating: null, waiting: 0 },
    { courseId: "c-ml", title: courseReview.title, thumbnailUrl: courseReview.thumbnailUrl, status: "DRAFT", publishStatus: "WAITING_APPROVAL", learners: 0, newLearners: 0, completionPercent: null, rating: null, waiting: 0 },
    { courseId: "c-py", title: courseDraft.title, thumbnailUrl: null, status: "DRAFT", publishStatus: null, learners: 0, newLearners: 0, completionPercent: null, rating: null, waiting: 0 },
    { courseId: "c-php", title: courseArchived.title, thumbnailUrl: courseArchived.thumbnailUrl, status: "ARCHIVED", publishStatus: null, learners: 87, newLearners: 0, completionPercent: 64, rating: 3.9, waiting: 0 },
  ],
};

export const overviewZero: InstructorOverview = {
  ...overview,
  newLearners: 0,
  newLearnersPrevious: 0,
  rating: null,
  ratingPrevious: null,
  reviews: 0,
  unrepliedReviews: 0,
  waiting: 0,
  overdue: 0,
  newLearnersByDay: last30.map((date) => ({ date, count: 0 })),
};

export const revenue: InstructorRevenueReport = {
  gross: 48_650_000,
  net: 34_055_000,
  fee: 14_595_000,
  feePercent: 30,
  previousGross: 39_200_000,
  orders: 97,
  byDay: last30.map((date, i) => {
    const gross = ((i * 37) % 9) * 450_000 + (i % 5 === 0 ? 1_200_000 : 0);
    return { date, gross, net: Math.round(gross * 0.7) };
  }),
  byCourse: [
    { courseId: "c-db", title: courseLive.title, gross: 31_400_000, net: 21_980_000, orders: 62 },
    { courseId: "c-long", title: LONG_TITLE, gross: 17_250_000, net: 12_075_000, orders: 35 },
  ],
};

export const revenuePreviousZero: InstructorRevenueReport = { ...revenue, previousGross: 0 };
export const revenueZero: InstructorRevenueReport = { ...revenue, gross: 0, net: 0, fee: 0, previousGross: 2_400_000, orders: 0, byDay: last30.map((date) => ({ date, gross: 0, net: 0 })), byCourse: [] };
export const revenueSpike: InstructorRevenueReport = {
  ...revenue,
  byDay: last30.map((date, i) => (i === 21 ? { date, gross: 96_000_000, net: 67_200_000 } : { date, gross: 0, net: 0 })),
};

/** Metric series of the course overview chart. */
export const seriesNormal = last30.map((date, i) => ({ date, value: 4 + ((i * 5) % 9) + Math.round(i / 4) }));
export const seriesZero = last30.map((date) => ({ date, value: 0 }));
export const seriesSpike = last30.map((date, i) => ({ date, value: i === 18 ? 412 : 0 }));

export const reach: LessonReachResponse = {
  learners: 1284,
  lessons: [
    { lessonId: "r1", position: 1, sectionTitle: "Chương 1", title: "Giới thiệu khoá học", type: "VIDEO", completedCount: 1240, percent: 96.6, questionCount: 0 },
    { lessonId: "r2", position: 2, sectionTitle: "Chương 1", title: "Cài đặt MySQL 8 và DBeaver", type: "VIDEO", completedCount: 1101, percent: 85.7, questionCount: 4 },
    { lessonId: "r3", position: 3, sectionTitle: "Chương 1", title: "Thực thể, thuộc tính và khoá chính", type: "ARTICLE", completedCount: 1010, percent: 78.7, questionCount: 2 },
    { lessonId: "r4", position: 4, sectionTitle: "Chương 2", title: "Quan hệ một–nhiều, nhiều–nhiều và bảng trung gian trong thiết kế lược đồ cơ sở dữ liệu quan hệ cho hệ thống thương mại điện tử", type: "VIDEO", completedCount: 602, percent: 46.9, questionCount: 17 },
    { lessonId: "r5", position: 5, sectionTitle: "Chương 2", title: "Bài kiểm tra chương 2", type: "QUIZ", completedCount: 560, percent: 43.6, questionCount: 3 },
    { lessonId: "r6", position: 6, sectionTitle: "Chương 3", title: "Chuẩn hoá 1NF, 2NF, 3NF", type: "VIDEO", completedCount: 541, percent: 42.1, questionCount: 5 },
    { lessonId: "r7", position: 7, sectionTitle: "Chương 3", title: "Chỉ mục B-Tree", type: "VIDEO", completedCount: 498, percent: 38.8, questionCount: 1 },
    { lessonId: "r8", position: 8, sectionTitle: "Chương 3", title: "Bài tập: thiết kế lược đồ cho thư viện", type: "ASSIGNMENT", completedCount: 412, percent: 32.1, questionCount: 0 },
    { lessonId: "r9", position: 9, sectionTitle: "Chương 4", title: "Tối ưu truy vấn với EXPLAIN", type: "VIDEO", completedCount: 401, percent: 31.2, questionCount: 2 },
  ],
};

export const reachShort: LessonReachResponse = { learners: 3, lessons: reach.lessons.slice(0, 3).map((l, i) => ({ ...l, completedCount: 3 - i, percent: [100, 66.7, 33.3][i] })) };

// ── inbox ─────────────────────────────────────────────────────────

export const inboxCourses: InboxCourse[] = [
  { courseId: "c-db", title: courseLive.title, thumbnailUrl: courseLive.thumbnailUrl, waiting: 7 },
  { courseId: "c-long", title: LONG_TITLE, thumbnailUrl: null, waiting: 12 },
  { courseId: "c-ux", title: coursePending.title, thumbnailUrl: coursePending.thumbnailUrl, waiting: 2 },
  { courseId: "c-js", title: courseNeedsFix.title, thumbnailUrl: courseNeedsFix.thumbnailUrl, waiting: 1 },
  { courseId: "c-py", title: courseDraft.title, thumbnailUrl: null, waiting: 0 },
  { courseId: "c-php", title: courseArchived.title, thumbnailUrl: courseArchived.thumbnailUrl, waiting: 0 },
];

const group = (g: Partial<InboxGroup> & Pick<InboxGroup, "kind" | "courseId" | "targetId" | "title">): InboxGroup => ({
  key: `${g.kind}:${g.courseId}:${g.targetId}`,
  courseTitle: inboxCourses.find((c) => c.courseId === g.courseId)?.title ?? "",
  count: 1,
  upvotes: 0,
  eligible: 0,
  oldestAt: hoursAgo(3),
  urgency: "NEW",
  estimateMinutes: 5,
  progressDone: 0,
  ...g,
});

export const gradingGroup = group({ kind: "GRADING", courseId: "c-db", targetId: "l-asg", title: "Thiết kế lược đồ cho thư viện", count: 4, progressDone: 2, oldestAt: hoursAgo(60), urgency: "OVERDUE", estimateMinutes: 24 });
export const questionsGroup = group({ kind: "QUESTIONS", courseId: "c-db", targetId: "l-q", title: "Quan hệ nhiều–nhiều và bảng trung gian", count: 3, upvotes: 5, oldestAt: hoursAgo(30), urgency: "DUE_SOON", estimateMinutes: 9 });
export const reviewsGroup = group({ kind: "REVIEWS", courseId: "c-long", targetId: "c-long", title: LONG_TITLE, count: 9, oldestAt: hoursAgo(10), estimateMinutes: 12 });
export const certGroup = group({ kind: "CERTIFICATES", courseId: "c-db", targetId: "c-db", title: courseLive.title, count: 4, eligible: 2, oldestAt: hoursAgo(5), estimateMinutes: 3 });
export const essaysGroup = group({ kind: "QUIZ_ESSAYS", courseId: "c-ux", targetId: "l-quiz", title: "Kiểm tra cuối khoá: phỏng vấn người dùng", count: 2, oldestAt: hoursAgo(2), estimateMinutes: 8 });
export const rejectedGroup = group({ kind: "COURSE_REJECTED", courseId: "c-js", targetId: "c-js", title: courseNeedsFix.title, count: 1, oldestAt: hoursAgo(50), urgency: "OVERDUE", estimateMinutes: 0 });

export const inboxGroups = [gradingGroup, rejectedGroup, questionsGroup, reviewsGroup, certGroup, essaysGroup];

const okSources = { grading: "OK", questions: "OK", reviews: "OK", certificates: "OK", quizEssays: "OK", courseRejected: "OK" } as const;

export const inbox: InboxResponse = { sources: okSources, courses: inboxCourses, groups: inboxGroups, doneToday: 6 };
export const inboxEmpty: InboxResponse = { sources: okSources, courses: inboxCourses.map((c) => ({ ...c, waiting: 0 })), groups: [], doneToday: 0 };
export const inboxPartial: InboxResponse = { ...inbox, sources: { ...okSources, reviews: "FAILED" }, groups: inboxGroups.filter((g) => g.kind !== "REVIEWS") };

export const questions: InstructorLessonQuestion[] = [
  { id: "q1", courseId: "c-db", lessonId: "l-q", lessonTitle: questionsGroup.title, userId: "u1", learnerName: "Phạm Quốc Bảo", learnerAvatarUrl: null, title: "Bảng trung gian có cần khoá chính riêng không?", content: "Em thấy có bạn dùng id tự tăng, có bạn dùng khoá ghép (student_id, course_id). Cách nào đúng hơn ạ?", upvoteCount: 4, createdAt: hoursAgo(30), answered: false },
  { id: "q2", courseId: "c-db", lessonId: "l-q", lessonTitle: questionsGroup.title, userId: "u2", learnerName: "Lê Thu Hà", learnerAvatarUrl: null, title: "Khi nào nên tách bảng?", content: "Nếu một quan hệ nhiều–nhiều có thêm cột ngày đăng ký thì vẫn gọi là bảng trung gian chứ ạ?", upvoteCount: 1, createdAt: hoursAgo(12), answered: false },
  { id: "q3", courseId: "c-db", lessonId: "l-q", lessonTitle: questionsGroup.title, userId: "u3", learnerName: "", learnerAvatarUrl: null, title: "Lỗi khoá ngoại", content: "ERROR 1452: Cannot add or update a child row: a foreign key constraint fails", upvoteCount: 0, createdAt: hoursAgo(2), answered: false },
];

export const pastAnswers: InstructorPastAnswer[] = [
  { answerId: "a1", questionId: "q0", questionTitle: "Khoá ghép và khoá thay thế", content: "Với bảng trung gian thuần, khoá ghép là đủ; thêm id riêng khi bảng có vòng đời riêng (ví dụ lịch sử đăng ký).", createdAt: hoursAgo(24 * 6), helpfulCount: 12 },
];

export const grading: AssignmentGrading = {
  lessonId: "l-asg",
  courseId: "c-db",
  title: gradingGroup.title,
  description: "Thiết kế lược đồ cho một thư viện: sách, tác giả, độc giả, phiếu mượn. Nộp sơ đồ ERD và script SQL.",
  criteria: [
    { id: "cr1", title: "Lược đồ đúng chuẩn 3NF", description: "Không lặp dữ liệu, mỗi bảng một chủ đề.", maxPoints: 4, orderIndex: 0 },
    { id: "cr2", title: "Khoá và ràng buộc", description: null, maxPoints: 3, orderIndex: 1 },
    { id: "cr3", title: "Script chạy được", description: "CREATE TABLE và dữ liệu mẫu.", maxPoints: 3, orderIndex: 2 },
  ],
  submissions: [
    { id: "s1", userId: "u1", learnerName: "Phạm Quốc Bảo", learnerAvatarUrl: null, content: "Em tách bảng tác giả và bảng sách_tác_giả vì một sách có nhiều tác giả. Phiếu mượn có ngày mượn, ngày hẹn trả và ngày trả thực tế.", submissionTime: hoursAgo(60), attempt: 1, version: 3, attachments: [], score: null, feedback: null, gradedAt: null, gradedBy: null, aiAssisted: false, criterionScores: [], adjustments: [], comments: [] },
    { id: "s2", userId: "u2", learnerName: "Lê Thu Hà", learnerAvatarUrl: null, content: "Bài làm của em ở phần mô tả bên dưới.", submissionTime: hoursAgo(40), attempt: 2, version: 1, attachments: [], score: null, feedback: null, gradedAt: null, gradedBy: null, aiAssisted: false, criterionScores: [], adjustments: [], comments: [] },
    { id: "s3", userId: "u4", learnerName: "Đỗ Hoàng Long", learnerAvatarUrl: null, content: "Lược đồ và script đính kèm.", submissionTime: hoursAgo(70), attempt: 1, version: 2, attachments: [], score: 8.5, feedback: "Tốt, nhớ thêm chỉ mục cho cột ngày hẹn trả.", gradedAt: hoursAgo(1), gradedBy: "u-me", aiAssisted: false, criterionScores: [{ criterionId: "cr1", points: 3.5 }, { criterionId: "cr2", points: 2.5 }, { criterionId: "cr3", points: 2.5 }], adjustments: [], comments: [] },
  ],
};

export const certConditions: CertificateConditions = { courseId: "c-db", minCompletionPercent: 90, minQuizScore: 6, minAssignmentScore: 5, minLabScore: 5, autoApprove: false, updatedAt: hoursAgo(24 * 10) };

export const certRequests: CertificateRequestResponse[] = [
  { id: "cr-1", userId: "u1", courseId: "c-db", status: "PENDING", requestedAt: hoursAgo(5), checks: { completionPercent: 100, lessonsDone: 42, lessonsTotal: 42, minQuizScore: 8, failingQuiz: null, minAssignmentScore: 7.5, failingAssignment: null, eligible: true } },
  { id: "cr-2", userId: "u2", courseId: "c-db", status: "PENDING", requestedAt: hoursAgo(4), checks: { completionPercent: 97.6, lessonsDone: 41, lessonsTotal: 42, minQuizScore: 6.5, failingQuiz: null, minAssignmentScore: 6, failingAssignment: null, eligible: true } },
  { id: "cr-3", userId: "u3", courseId: "c-db", status: "PENDING", requestedAt: hoursAgo(3), checks: { completionPercent: 71.4, lessonsDone: 30, lessonsTotal: 42, minQuizScore: 4, failingQuiz: "Bài kiểm tra chương 2", minAssignmentScore: 0, failingAssignment: "Thiết kế lược đồ cho thư viện", eligible: false } },
  { id: "cr-4", userId: "u5", courseId: "c-db", status: "PENDING", requestedAt: hoursAgo(1), checks: { completionPercent: 100, lessonsDone: 42, lessonsTotal: 42, minQuizScore: null, failingQuiz: null, minAssignmentScore: null, failingAssignment: null, eligible: true } },
];

/** What useLearnerNames returns for the certificate requests (a Map, as CourseLearnerApi.getSummaries builds it). */
export const certNames = new Map([
  ["u1", { userId: "u1", name: "Phạm Quốc Bảo" }],
  ["u2", { userId: "u2", name: "Lê Thu Hà" }],
  ["u3", { userId: "u3", name: "nguyễn văn an" }],
  ["u5", { userId: "u5", name: "Vũ Ngọc Khánh Linh Hoàng Phương Thảo" }],
]);

export const activity: InstructorActivity[] = [
  { id: "a1", kind: "GRADING", action: "GRADED", courseId: "c-db", courseTitle: courseLive.title, targetId: "l-asg", itemCount: 3, summary: "Thiết kế lược đồ cho thư viện · 3 submissions", createdAt: hoursAgo(1) },
  { id: "a2", kind: "QUESTIONS", action: "ANSWERED_TOGETHER", courseId: "c-db", courseTitle: courseLive.title, targetId: "l-q", itemCount: 2, summary: "Quan hệ nhiều–nhiều · 2 questions", createdAt: hoursAgo(2) },
  { id: "a3", kind: "CERTIFICATES", action: "CERTIFICATE_APPROVED", courseId: "c-db", courseTitle: courseLive.title, targetId: "c-db", itemCount: 5, summary: `${courseLive.title} · 5 certificates`, createdAt: hoursAgo(26) },
  { id: "a4", kind: "REVIEWS", action: "REVIEW_REPLIED", courseId: "c-long", courseTitle: LONG_TITLE, targetId: "c-long", itemCount: 1, summary: `${LONG_TITLE} · 1 review`, createdAt: hoursAgo(28) },
  { id: "a5", kind: "CERTIFICATES", action: "CERTIFICATE_REJECTED", courseId: "c-db", courseTitle: courseLive.title, targetId: "c-db", itemCount: 1, summary: `${courseLive.title} · 1 certificate`, createdAt: hoursAgo(24 * 4) },
];

// ── course workspace ─────────────────────────────────────────────

export const learners: CourseLearnerRow[] = [
  { userId: "u1", name: "Phạm Quốc Bảo", avatarUrl: null, joinedAt: hoursAgo(24 * 60), progressPercent: 100, completedItems: 42, totalItems: 42, avgScore: 8.4, lastActivityAt: hoursAgo(3), activeSeconds: 41_000, certificate: "ISSUED", certificateRequestId: null },
  { userId: "u2", name: "Lê Thu Hà", avatarUrl: null, joinedAt: hoursAgo(24 * 20), progressPercent: 64, completedItems: 27, totalItems: 42, avgScore: 7.1, lastActivityAt: hoursAgo(26), activeSeconds: 12_400, certificate: "PENDING", certificateRequestId: "cr-2" },
  { userId: "u6", name: null, avatarUrl: null, joinedAt: hoursAgo(24 * 3), progressPercent: 12, completedItems: 5, totalItems: 42, avgScore: null, lastActivityAt: hoursAgo(30), activeSeconds: 1_800, certificate: "NONE", certificateRequestId: null },
  { userId: "u7", name: "Trịnh Gia Huy", avatarUrl: null, joinedAt: hoursAgo(24 * 2), progressPercent: 0, completedItems: 0, totalItems: 42, avgScore: 0, lastActivityAt: null, activeSeconds: 0, certificate: "NONE", certificateRequestId: null },
  { userId: "u8", name: "Hoàng Thị Mai Phương Nguyễn Ngọc Bích", avatarUrl: null, joinedAt: hoursAgo(24 * 90), progressPercent: 38, completedItems: 16, totalItems: 42, avgScore: 5.2, lastActivityAt: hoursAgo(24 * 33), activeSeconds: 7_100, certificate: "REJECTED", certificateRequestId: null },
];

export const learnerProgress = {
  items: [
    { itemId: "l1", isCompleted: true },
    { itemId: "l2", isCompleted: true },
    { itemId: "l3", isCompleted: true, score: 7.5 },
    { itemId: "l4", isCompleted: false },
    { itemId: "l5", isCompleted: true, score: 6 },
  ],
  sections: [
    { id: "s1", title: "Nền tảng", lessons: [{ id: "l1", title: "Giới thiệu", lessonType: "VIDEO" as const }, { id: "l2", title: "Cài đặt", lessonType: "VIDEO" as const }, { id: "l3", title: "Kiểm tra nhanh", lessonType: "QUIZ" as const }] },
    { id: "s2", title: "Thiết kế lược đồ cho hệ thống thương mại điện tử nhiều kho", lessons: [{ id: "l4", title: "Quan hệ nhiều–nhiều", lessonType: "VIDEO" as const }, { id: "l5", title: "Bài tập lược đồ thư viện", lessonType: "ASSIGNMENT" as const }] },
  ],
};

export const quizzes: QuizSummary[] = [
  { lessonId: "qz1", title: "Kiểm tra nhanh: khoá chính", position: 3, questionCount: 10, attempts: 1830, learnersAttempted: 1102, averageScore: 7.8, passRate: 88, pendingEssays: 0 },
  { lessonId: "qz2", title: "Bài kiểm tra chương 2: quan hệ và chuẩn hoá lược đồ cơ sở dữ liệu", position: 5, questionCount: 25, attempts: 640, learnersAttempted: 560, averageScore: 5.4, passRate: 47, pendingEssays: 6 },
  { lessonId: "qz3", title: "Kiểm tra cuối khoá", position: 41, questionCount: 40, attempts: 0, learnersAttempted: 0, averageScore: null, passRate: null, pendingEssays: 0 },
];

export const quizAccuracy = {
  analytics: [
    { questionId: "x1", totalAttempts: 1830, correctAttempts: 1700 },
    { questionId: "x2", totalAttempts: 1830, correctAttempts: 640 },
    { questionId: "x3", totalAttempts: 1830, correctAttempts: 1210 },
  ],
  questions: [
    { id: "x1", questionText: "Khoá chính có được phép NULL không?", questionType: "SINGLE_CHOICE" as const },
    { id: "x2", questionText: "Chọn mọi cột có thể làm khoá ứng viên của bảng Độc giả, biết rằng email và số điện thoại đều là duy nhất", questionType: "MULTI_CHOICE" as const },
    { id: "x3", questionText: "Giải thích vì sao nên dùng khoá thay thế.", questionType: "ESSAY" as const },
  ],
};

export const team: CollaboratorResponse[] = [
  { instructorId: "u-me", role: "OWNER", status: "ACTIVE", invitedBy: null, invitedAt: hoursAgo(24 * 200), acceptedAt: hoursAgo(24 * 200), revokedAt: null, primary: true, name: "Nguyễn Minh Anh", avatarUrl: null },
  { instructorId: "u-hoa", role: "MANAGER", status: "ACTIVE", invitedBy: "u-me", invitedAt: hoursAgo(24 * 90), acceptedAt: hoursAgo(24 * 88), revokedAt: null, primary: false, name: "Trần Thị Hoa", avatarUrl: null },
  { instructorId: "u-khoa", role: "EDITOR", status: "ACTIVE", invitedBy: "u-me", invitedAt: hoursAgo(24 * 30), acceptedAt: hoursAgo(24 * 29), revokedAt: null, primary: false, name: "Bùi Đăng Khoa Nguyễn Trường Giang", avatarUrl: null },
  { instructorId: "u-pending", role: "EDITOR", status: "PENDING", invitedBy: "u-me", invitedAt: hoursAgo(20), acceptedAt: null, revokedAt: null, primary: false, name: null, avatarUrl: null },
];

// ── notifications ────────────────────────────────────────────────

export const notifications: UserNotificationResponse[] = [
  { id: "nt1", type: "CERTIFICATE_REQUESTED", title: "Yêu cầu cấp chứng chỉ mới", message: "Phạm Quốc Bảo yêu cầu chứng chỉ khoá Thiết kế cơ sở dữ liệu quan hệ từ con số 0.", isRead: false, sentAt: hoursAgo(0.2) },
  { id: "nt2", type: "COURSE_QUESTION_CREATED", title: "Câu hỏi mới trong bài Quan hệ nhiều–nhiều", message: "Bảng trung gian có cần khoá chính riêng không?", isRead: false, sentAt: hoursAgo(3) },
  { id: "nt3", type: "COURSE_REVIEW_CREATED", title: "Đánh giá 2★ mới", message: "Âm thanh chương 3 khó nghe, mong thầy thu lại.", isRead: true, sentAt: hoursAgo(26) },
  { id: "nt4", type: "SUBTITLE_REVIEW", title: "Phụ đề tiếng Anh đã sẵn sàng để duyệt", message: "Bài Chuẩn hoá 1NF, 2NF, 3NF.", isRead: false, sentAt: hoursAgo(50) },
  { id: "nt5", type: "SUBTITLE_FAILED", title: "Tạo phụ đề thất bại", message: "Không đọc được âm thanh của bài Chỉ mục B-Tree.", isRead: true, sentAt: hoursAgo(24 * 4) },
  { id: "nt6", type: "COURSE_COLLABORATOR_INVITED", title: "Bạn được mời cùng soạn khoá Kubernetes cho lập trình viên backend", message: "Trần Thị Hoa mời bạn với vai trò Quản lý.", isRead: false, sentAt: hoursAgo(24 * 6) },
  { id: "nt7", type: "COURSE_PUBLISHED", title: "Khoá học đã xuất bản", message: `Khoá học "${LONG_TITLE}" đã được duyệt và xuất bản thành công.`, isRead: true, sentAt: hoursAgo(24 * 30) },
  { id: "nt8", type: "PAYMENT_SUCCEEDED", title: "Thanh toán thành công", message: "Đơn hàng đã được thanh toán.", isRead: true, sentAt: hoursAgo(24 * 2) },
];

export const notificationCounts: NotificationCounts = {
  total: 128,
  unread: 9,
  byType: { CERTIFICATE_REQUESTED: 31, COURSE_QUESTION_CREATED: 44, COURSE_REVIEW_CREATED: 20, SUBTITLE_REVIEW: 6, SUBTITLE_FAILED: 2, COURSE_COLLABORATOR_INVITED: 3, COURSE_PUBLISHED: 4, PAYMENT_SUCCEEDED: 18 },
};

// ── editor ───────────────────────────────────────────────────────

export const readinessAlmost: CourseReadiness = {
  ready: false,
  totalLessons: 12,
  readyLessons: 10,
  problems: [
    { code: "LESSON_EMPTY", lessonId: "l7", lessonTitle: "Chỉ mục B-Tree", lessonType: "VIDEO" },
    { code: "LESSON_EMPTY", lessonId: "l9", lessonTitle: "Bài tập tối ưu", lessonType: "ASSIGNMENT" },
  ],
};
export const readinessDone: CourseReadiness = { ready: true, totalLessons: 12, readyLessons: 12, problems: [] };

export const editorCourse: CourseResponse = {
  id: "c-db",
  title: courseLive.title,
  description: courseLive.description,
  category: { id: "cat-dev", name: "Lập trình" },
  images: [{ id: "img1", imageUrl: thumb(250, "Bìa 1") }, { id: "img2", imageUrl: thumb(190, "Bìa 2") }],
  price: 899_000,
  discountedPrice: 599_000,
  hasCertificate: true,
  certificateTitle: "Chứng nhận hoàn thành: Thiết kế cơ sở dữ liệu",
  status: "PUBLISHED",
  outcomes: ["Vẽ được sơ đồ ERD cho một nghiệp vụ thật", "Chuẩn hoá lược đồ đến 3NF", "Viết truy vấn JOIN nhiều bảng"],
  promoVideoUrl: null,
  promoVideoDuration: null,
};

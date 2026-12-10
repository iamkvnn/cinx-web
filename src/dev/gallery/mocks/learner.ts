import { chaptersOf, type JourneyChapter } from "@/features/catalog/components/course/course-model";
import type { CatalogState } from "@/features/catalog/components/courses/catalogUrl";
import type { Stage } from "@/features/paths/lib/paths-data";
import type { Milestone } from "@/features/week/components/RoadToFinish";
import type {
  AgentSessionSummary,
  CartLine,
  CategoryResponse,
  CourseCurriculumResponse,
  CourseResponse,
  LearningPathResponse,
  LessonNote,
  OrderResponse,
  OwlWardrobeItemResponse,
  PublishedPlan,
  QuizSessionQuestionResponse,
  QuizSessionResponse,
  ReviewResponse,
  ReviewStatisticsResponse,
  SubscriptionResponse,
  UserDto,
  UserNotificationResponse,
  VideoQuestionResponse,
} from "@/shared/types";
import type { DailyQuiz, FeaturedPath, FeaturedReview, PublicStats } from "@/shared/types/featured";
import type { MyCourse } from "@/shared/types/my-learning";
import type { PlanDay } from "@/shared/types/study-plan";
import type { WishLine } from "@/features/cart/lib/cart-data";

/** Local course covers in public/courses (no network). */
export const cover = (n: number) => `/courses/course-${String(n).padStart(2, "0")}.png`;
export const person = (n: number) => `/course-detail/person-${n}.png`;

export const LONG_TITLE = "Lập trình Fullstack JavaScript từ con số không đến khi đi làm: React 19, Node.js, PostgreSQL, Docker và triển khai thực tế trên AWS";
export const LONG_WORD = "Khoáhọc_TypeScript_nângcao_dànhchongườiđilàm_khôngcókhoảngtrắng_https://cinx.vn/khoa-hoc/typescript-nang-cao";

export const CATEGORIES: CategoryResponse[] = [
  { id: "cat-web", name: "Lập trình web", courseCount: 128 },
  { id: "cat-data", name: "Khoa học dữ liệu", courseCount: 64 },
  { id: "cat-mobile", name: "Lập trình di động", courseCount: 37 },
  { id: "cat-design", name: "Thiết kế UI/UX", courseCount: 0 },
  { id: "cat-long", name: "Kỹ năng mềm và quản lý dự án phần mềm cho trưởng nhóm kỹ thuật", courseCount: 9 },
];

export const INSTRUCTOR = { id: "ins-1", name: "Nguyễn Thị Hồng Nhung", avatarUrl: person(2), bio: "Kỹ sư phần mềm 10 năm ở các công ty sản phẩm tại Hà Nội và Singapore. Chị dạy React, kiến trúc frontend và cách viết code dễ bảo trì." };

export const COURSE: CourseResponse = {
  id: "c-react",
  title: "React 19 thực chiến: xây ứng dụng học trực tuyến",
  description: "Xây một ứng dụng hoàn chỉnh với React 19, React Router 7 và TanStack Query. Mỗi chương kết thúc bằng một tính năng chạy được.",
  category: CATEGORIES[0],
  instructor: INSTRUCTOR,
  images: [{ id: "img-1", imageUrl: cover(3) }],
  price: 799000,
  discountedPrice: 499000,
  discountRate: 38,
  rating: 4.8,
  ratingCount: 1284,
  enrollmentCount: 15320,
  duration: 1260,
  hasCertificate: true,
  outcomes: ["Dựng ứng dụng React 19 có định tuyến và tải dữ liệu", "Quản lý trạng thái máy chủ bằng TanStack Query", "Viết component dễ kiểm thử và tái sử dụng", "Triển khai lên môi trường thật"],
  updatedAt: "2026-09-02T08:00:00Z",
  promoVideoUrl: "/course-detail/trailer.png",
  promoVideoDuration: 125,
  aiAssisted: true,
};

export const COURSE_PLAIN: CourseResponse = {
  id: "c-sql",
  title: "SQL cho người mới bắt đầu",
  category: CATEGORIES[1],
  instructor: { id: "ins-2", name: "Trần Minh Quân" },
  price: 349000,
  rating: 4.2,
  ratingCount: 87,
  enrollmentCount: 940,
  duration: 300,
};

export const COURSE_LONG: CourseResponse = {
  ...COURSE,
  id: "c-long",
  title: LONG_TITLE,
  description: `${LONG_TITLE}. ${COURSE.description}`,
  category: CATEGORIES[4],
  images: [{ id: "img-2", imageUrl: cover(7) }],
  instructor: { id: "ins-3", name: "Phạm Hoàng Gia Bảo Ngọc Trâm Anh Thư", avatarUrl: person(5) },
};

export const COURSE_UNBROKEN: CourseResponse = { ...COURSE_PLAIN, id: "c-unbroken", title: LONG_WORD, images: [{ imageUrl: cover(11) }] };

export const COURSE_NO_INSTRUCTOR: CourseResponse = { ...COURSE_PLAIN, id: "c-noins", title: "Thiết kế hệ thống phân tán", instructor: undefined, images: [{ imageUrl: cover(14) }], discountRate: undefined };

export const COURSE_ZERO: CourseResponse = { id: "c-zero", title: "Khoá học chưa có đánh giá", price: 0, rating: 0, ratingCount: 0, enrollmentCount: 0, duration: 0 };

export const COURSES: CourseResponse[] = [
  COURSE,
  { ...COURSE_PLAIN, images: [{ imageUrl: cover(5) }] },
  { ...COURSE, id: "c-node", title: "Node.js và Express: API cho sản phẩm thật", images: [{ imageUrl: cover(8) }], discountRate: 20, discountedPrice: 639000, rating: 4.6, ratingCount: 512 },
  { ...COURSE_PLAIN, id: "c-flutter", title: "Flutter cơ bản: ứng dụng di động đầu tiên", category: CATEGORIES[2], images: [{ imageUrl: cover(12) }], hasCertificate: true },
];

export const CURRICULUM: CourseCurriculumResponse = {
  courseId: COURSE.id,
  sections: [
    {
      id: "s1",
      title: "Làm quen với React 19",
      lessons: [
        { id: "l1", title: "React đã thay đổi những gì", lessonType: "VIDEO", isPreview: true, videoDurationSeconds: 420 },
        { id: "l2", title: "Cài đặt Vite và cấu trúc thư mục", lessonType: "VIDEO", isPreview: true, videoDurationSeconds: 610 },
        { id: "l3", title: "Đọc thêm: JSX và component", lessonType: "ARTICLE", duration: 8 },
        { id: "l4", title: "Kiểm tra nhanh chương 1", lessonType: "QUIZ", duration: 10 },
      ],
    },
    {
      id: "s2",
      title: "Định tuyến với React Router 7",
      lessons: [
        { id: "l5", title: "Route, layout và loader", lessonType: "VIDEO", videoDurationSeconds: 900 },
        { id: "l6", title: "Điều hướng có view transition", lessonType: "VIDEO", videoDurationSeconds: 720 },
        { id: "l7", title: LONG_TITLE, lessonType: "VIDEO", videoDurationSeconds: 1500 },
        { id: "l8", title: "Bài tập: trang danh sách khoá học", lessonType: "ASSIGNMENT", duration: 45 },
        { id: "l9", title: "Lỗi thường gặp khi định tuyến", lessonType: "ARTICLE" },
        { id: "l10", title: "Tổng kết chương 2", lessonType: "VIDEO", videoDurationSeconds: 300 },
        { id: "l11", title: "Kiểm tra chương 2", lessonType: "QUIZ", duration: 15 },
      ],
    },
    {
      id: "s3",
      title: "Chương 3",
      lessons: [
        { id: "l12", title: "useQuery và khoá truy vấn", lessonType: "VIDEO", videoDurationSeconds: 840 },
        { id: "l13", title: "Mutation và cập nhật lạc quan", lessonType: "VIDEO", videoDurationSeconds: 960 },
      ],
    },
    { id: "s4", title: "Triển khai", lessons: [] },
  ],
};

export const CHAPTERS: JourneyChapter[] = chaptersOf(CURRICULUM);
export const LESSONS = CHAPTERS.flatMap((c) => c.lessons);

export const FEATURED_PATHS: FeaturedPath[] = [
  {
    id: "fp-fe", name: "Frontend", roleTitle: "Frontend Developer", estimatedMonths: 6, hoursPerWeek: 8, sortOrder: 1, active: true,
    courses: [
      { id: "c-html", title: "HTML và CSS nền tảng", thumbnailUrl: cover(1) },
      { id: "c-js", title: "JavaScript hiện đại", thumbnailUrl: cover(2) },
      { id: COURSE.id!, title: COURSE.title!, thumbnailUrl: cover(3) },
      { id: "c-ts", title: "TypeScript cho dự án lớn", thumbnailUrl: cover(4) },
      { id: "c-test", title: "Kiểm thử frontend", thumbnailUrl: cover(6) },
    ],
  },
  {
    id: "fp-be", name: "Backend", roleTitle: "Backend Developer", estimatedMonths: 8, hoursPerWeek: 10, sortOrder: 2, active: true,
    courses: [
      { id: "c-node", title: "Node.js và Express", thumbnailUrl: cover(8) },
      { id: "c-sql", title: "SQL cho người mới", thumbnailUrl: cover(5) },
      { id: "c-docker", title: "Docker và CI/CD", thumbnailUrl: cover(9) },
      { id: "c-sys", title: "Thiết kế hệ thống", thumbnailUrl: cover(10) },
      { id: "c-k8s", title: "Kubernetes thực hành", thumbnailUrl: cover(13) },
      { id: "c-obs", title: "Giám sát và log", thumbnailUrl: cover(15) },
      { id: "c-sec", title: "Bảo mật API", thumbnailUrl: cover(16) },
    ],
  },
  {
    id: "fp-data", name: "Phân tích dữ liệu", roleTitle: "Data Analyst", estimatedMonths: 4, hoursPerWeek: 6, sortOrder: 3, active: true,
    courses: [
      { id: "c-sql2", title: "SQL phân tích", thumbnailUrl: cover(17) },
      { id: "c-py", title: "Python cho dữ liệu", thumbnailUrl: cover(18) },
    ],
  },
];

export const CATALOG_STATE: CatalogState = { page: 1, size: 12, sort: "rating,desc", cert: false, sale: false, view: "grid" };
export const CATALOG_FILTERED: CatalogState = { ...CATALOG_STATE, query: "react", categoryId: "cat-web", rating: 4, priceFrom: 300000, priceTo: 500000, cert: true, sale: true };

// ---------------------------------------------------------------- week

const session = (lessonId: string, title: string, minutes: number, status: "DONE" | "PLANNED", lessonType: "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" = "VIDEO") => ({
  courseId: COURSE.id!, courseTitle: COURSE.title, lessonId, lessonTitle: title, sectionTitle: "Chương 2 · Định tuyến", lessonType, minutes, status,
});

export const TODAY = "2026-10-14";

export const WEEK: PlanDay[] = [
  { date: "2026-10-12", free: true, dayOff: false, capacityMinutes: 30, sessions: [session("l1", "React đã thay đổi những gì", 10, "DONE"), session("l2", "Cài đặt Vite", 15, "DONE")] },
  { date: "2026-10-13", free: false, dayOff: false, capacityMinutes: 0, sessions: [] },
  { date: TODAY, free: true, dayOff: false, capacityMinutes: 30, sessions: [session("l3", "Đọc thêm: JSX và component", 8, "DONE", "ARTICLE"), session("l5", "Route, layout và loader", 15, "PLANNED"), session("l4", "Kiểm tra nhanh chương 1", 10, "PLANNED", "QUIZ")] },
  { date: "2026-10-15", free: true, dayOff: true, capacityMinutes: 30, sessions: [] },
  { date: "2026-10-16", free: true, dayOff: false, capacityMinutes: 30, sessions: [session("l6", "Điều hướng có view transition", 12, "PLANNED"), session("l7", LONG_TITLE, 25, "PLANNED")] },
  { date: "2026-10-17", free: true, dayOff: false, capacityMinutes: 60, sessions: [session("l8", "Bài tập: trang danh sách khoá học", 45, "PLANNED", "ASSIGNMENT")] },
  { date: "2026-10-18", free: false, dayOff: false, capacityMinutes: 0, sessions: [] },
];

export const DAY_TODAY = WEEK[2];
export const DAY_REST = WEEK[1];
export const DAY_DONE: PlanDay = { ...WEEK[2], sessions: WEEK[2].sessions.map((s) => ({ ...s, status: "DONE" as const })) };
export const DAY_FUTURE = WEEK[4];
export const DAY_EMPTY: PlanDay = { date: "2026-10-16", free: true, dayOff: false, capacityMinutes: 30, sessions: [] };
export const NEXT_SESSION = { date: "2026-10-16", session: WEEK[4].sessions[0] };

export const MILESTONES: Milestone[] = [
  { courseId: "c-html", title: "HTML và CSS nền tảng", thumbnailUrl: cover(1), percent: 100 },
  { courseId: "c-js", title: "JavaScript hiện đại", thumbnailUrl: cover(2), percent: 100 },
  { courseId: COURSE.id!, title: "React 19 thực chiến", thumbnailUrl: cover(3), percent: 42 },
  { courseId: "c-ts", title: "TypeScript cho dự án lớn", thumbnailUrl: cover(4), percent: 0 },
  { courseId: "c-test", title: "Kiểm thử frontend", thumbnailUrl: null, percent: 0 },
];

export const PLAN_COURSES = [
  { id: COURSE.id!, title: COURSE.title! },
  { id: "c-node", title: "Node.js và Express: API cho sản phẩm thật" },
  { id: "c-long", title: LONG_TITLE },
];

// ---------------------------------------------------------------- reviews and landing

export const REVIEW_STATS: ReviewStatisticsResponse = { reviewCount: 214, averageRating: 4.6, ratingDistribution: { "5": 150, "4": 42, "3": 14, "2": 5, "1": 3 } };

export const REVIEWS: ReviewResponse[] = [
  {
    id: "r1", userId: "u-2", user: { name: "Lê Thu Trang", avatarUrl: person(1) }, rating: 5, createdAt: "2026-09-28T09:12:00Z",
    content: "Khoá học rất thực tế, mỗi chương đều có một tính năng chạy được. Phần TanStack Query giải thích dễ hiểu hơn tài liệu gốc nhiều.",
    reply: { content: "Cảm ơn Trang! Chương 5 sắp có thêm bài về prefetch.", instructor: { name: INSTRUCTOR.name } },
    reactions: [{ userId: "u-3", liked: true }, { userId: "u-4", liked: true }],
  },
  { id: "r2", userId: "u-3", user: { name: "Đỗ Văn Khánh" }, rating: 4, createdAt: "2026-09-20T15:40:00Z", content: LONG_WORD },
  { id: "r3", userId: "u-4", rating: 3, createdAt: "2026-08-01T10:00:00Z", content: "" },
];

export const FEATURED_REVIEWS: FeaturedReview[] = [
  { id: "fr1", sortOrder: 1, active: true, reviewId: "r1", rating: 5, content: "Sau 4 tháng học lộ trình Frontend, mình đã nhận được việc đầu tiên. Bạn cú nhắc học mỗi tối thật sự có tác dụng!", user: { name: "Lê Thu Trang", avatarUrl: person(1) }, course: { id: COURSE.id!, title: COURSE.title! } },
  { id: "fr2", sortOrder: 2, active: true, reviewId: "r2", rating: 5, content: "Giảng viên trả lời câu hỏi rất nhanh, bài tập sát với công việc.", user: { name: "Đỗ Văn Khánh" }, course: { id: "c-node", title: "Node.js và Express" } },
  { id: "fr3", sortOrder: 3, active: true, reviewId: "r3", rating: 4, content: "Lịch học tự sắp xếp lại khi mình bận, không bị dồn bài.", user: { name: "Phạm Ngọc Ánh", avatarUrl: person(4) }, course: null },
  { id: "fr4", sortOrder: 4, active: true, reviewId: "r4", rating: null, content: LONG_WORD, user: { name: "Vũ Minh" }, course: { id: "c-long", title: LONG_TITLE } },
];

export const PUBLIC_STATS: PublicStats = { learnerCount: 48210, instructorCount: 312, courseCount: 1045 };

export const DAILY_QUIZ: DailyQuiz = {
  id: "dq1",
  topic: "JavaScript",
  prompt: "Đoạn code sau in ra gì?",
  codeSnippet: "const a = [1, 2, 3];\nconsole.log(a.at(-1));",
  options: [{ key: "A", text: "1" }, { key: "B", text: "3" }, { key: "C", text: "undefined" }, { key: "D", text: "Lỗi cú pháp" }],
  answerKey: "B",
  explanation: "Array.prototype.at nhận chỉ số âm: -1 là phần tử cuối.",
};

// ---------------------------------------------------------------- player

export const VIDEO_SINGLE: VideoQuestionResponse = {
  id: "vq1", questionText: "Hook nào dùng để đọc dữ liệu từ máy chủ trong TanStack Query?", questionType: "SINGLE_CHOICE", timestampSeconds: 312,
  options: [{ id: "o1", optionText: "useQuery" }, { id: "o2", optionText: "useState" }, { id: "o3", optionText: "useMutation" }, { id: "o4", optionText: "useEffect" }],
};

export const VIDEO_MULTI: VideoQuestionResponse = {
  id: "vq2", questionText: "Những giá trị nào là falsy trong JavaScript? (chọn nhiều đáp án)", questionType: "MULTI_CHOICE", timestampSeconds: 645,
  options: [{ id: "m1", optionText: "0" }, { id: "m2", optionText: "\"\"" }, { id: "m3", optionText: "[]" }, { id: "m4", optionText: LONG_WORD }],
};

export const QUIZ_QUESTIONS: QuizSessionQuestionResponse[] = [
  { id: "q1", questionType: "SINGLE_CHOICE", questionText: "React 19 bổ sung hook nào để xử lý form action?", options: [{ id: "a", optionText: "useActionState" }, { id: "b", optionText: "useFormik" }, { id: "c", optionText: "useForm" }], userAnswer: "[\"a\"]", correctAnswer: "[\"a\"]", score: 1, explanation: "useActionState thay thế useFormState từ React 19." },
  { id: "q2", questionType: "MULTI_CHOICE", questionText: "Chọn các phương thức HTTP an toàn (safe).", options: [{ id: "g", optionText: "GET" }, { id: "p", optionText: "POST" }, { id: "h", optionText: "HEAD" }], userAnswer: "[\"g\",\"p\"]", correctAnswer: "[\"g\",\"h\"]", score: 0, aiAssisted: true },
  { id: "q3", questionType: "SHORT_TEXT", questionText: "Lệnh nào khởi tạo một dự án Vite mới?", userAnswer: "[\"npm create vite\"]", correctAnswer: "[\"npm create vite@latest\"]", score: 0 },
  {
    id: "q4", questionType: "MATCHING", questionText: "Nối mỗi hook với công dụng của nó.",
    options: [{ id: "x1", optionText: "useRef", side: "LEFT" }, { id: "x2", optionText: "useMemo", side: "LEFT" }, { id: "y1", optionText: "Giữ giá trị giữa các lần render", side: "RIGHT" }, { id: "y2", optionText: "Ghi nhớ kết quả tính toán", side: "RIGHT" }],
  },
  { id: "q5", questionType: "ORDERING", questionText: "Sắp xếp các bước triển khai theo đúng thứ tự.", options: [{ id: "s1", optionText: "Build" }, { id: "s2", optionText: "Kiểm thử" }, { id: "s3", optionText: "Đẩy lên máy chủ" }] },
];

export const QUIZ_SESSION_PASSED: QuizSessionResponse = { id: "qs1", status: "GRADED", quizSessionSubmission: { score: 8.5, totalCorrectAnswers: 4 } };
export const QUIZ_SESSION_FAILED: QuizSessionResponse = { id: "qs2", status: "GRADED", quizSessionSubmission: { score: 3, totalCorrectAnswers: 1 } };

export const NOTES: LessonNote[] = [
  { id: "n1", courseId: COURSE.id!, lessonId: "l5", content: "Loader chạy trước khi route render, nhớ trả về Promise để Suspense bắt được.", positionSeconds: 134, createdAt: "2026-10-10T08:00:00Z" },
  { id: "n2", courseId: COURSE.id!, lessonId: "l5", content: `Link tham khảo: ${LONG_WORD}`, positionSeconds: 402, createdAt: "2026-10-11T08:00:00Z" },
  { id: "n3", courseId: COURSE.id!, lessonId: "l2", lessonTitle: "Cài đặt Vite và cấu trúc thư mục", content: "Dùng alias @ trỏ vào src.", positionSeconds: 88, createdAt: "2026-10-09T08:00:00Z" },
];

// ---------------------------------------------------------------- plans

const feature = (key: string, enabled: boolean, quota?: number | "unlimited") => ({
  key, valueType: quota === undefined ? ("BOOLEAN" as const) : ("QUOTA" as const), enabled,
  quotaLimit: typeof quota === "number" ? quota : null, quotaUnlimited: quota === "unlimited",
});

export const PLANS: PublishedPlan[] = [
  {
    code: "LEARN_FREE", productLine: "LEARNING", version: 1, defaultLocale: "vi", name: "Miễn phí", purchasable: true,
    features: [feature("learning.subscription-catalog.access", false), feature("recommendation.agent.advanced", false), feature("assistant.credits", true, 20)],
    offers: [{ offerId: "o-free", market: "VN", status: "ACTIVE", amount: null }],
  },
  {
    code: "LEARN_PLUS", productLine: "LEARNING", version: 1, defaultLocale: "vi", name: "Cinx Plus", badge: "Phổ biến", purchasable: true,
    features: [feature("learning.subscription-catalog.access", true), feature("recommendation.agent.advanced", true), feature("assistant.credits", true, 500)],
    offers: [
      { offerId: "o-pm", market: "VN", status: "ACTIVE", amount: 199000, currency: "VND", billingInterval: "MONTH", intervalCount: 1 },
      { offerId: "o-py", market: "VN", status: "ACTIVE", amount: 1990000, currency: "VND", billingInterval: "YEAR", intervalCount: 1 },
    ],
  },
  {
    code: "LEARN_PRO", productLine: "LEARNING", version: 1, defaultLocale: "vi", name: "Cinx Pro cho đội nhóm và doanh nghiệp vừa", purchasable: true,
    features: [feature("learning.subscription-catalog.access", true), feature("recommendation.agent.advanced", true), feature("assistant.credits", true, "unlimited")],
    offers: [{ offerId: "o-xm", market: "VN", status: "ACTIVE", amount: 399000, currency: "VND", billingInterval: "MONTH", intervalCount: 1 }],
  },
];

export const SUB_ACTIVE: SubscriptionResponse = { subscriptionId: "sub1", planCode: "LEARN_PLUS", billingStatus: "ACTIVE", accessStatus: "ACTIVE", currentPeriodEnd: "2026-11-14T00:00:00Z", cancelAtPeriodEnd: false, entitlementVersion: 3 };
export const SUB_ENDING: SubscriptionResponse = { ...SUB_ACTIVE, cancelAtPeriodEnd: true, billingStatus: "CANCELED" };
export const SUB_GRACE: SubscriptionResponse = { ...SUB_ACTIVE, billingStatus: "GRACE", accessStatus: "GRACE" };
export const USAGE = { limit: 500, used: 412, unlimited: false, unit: "requests", resetsAt: "2026-11-01T00:00:00Z" };

// ---------------------------------------------------------------- my learning and profile

const myCourse = (patch: Partial<MyCourse>): MyCourse => ({
  courseId: COURSE.id!, title: COURSE.title!, thumbnailUrl: cover(3), category: { id: "cat-web", name: "Lập trình web" }, instructor: { id: INSTRUCTOR.id, name: INSTRUCTOR.name },
  grantedAt: "2026-08-01T00:00:00Z", totalItems: 24, completedItems: 10, completed: false, passed: null, avgScore: null, lastActivityAt: "2026-10-13T20:15:00Z",
  next: { lessonId: "l5", lessonTitle: "Route, layout và loader", lessonType: "VIDEO", sectionPosition: 2, lessonPosition: 1, positionSeconds: 312, remainingMinutes: 9 },
  hasCertificate: true, certificate: null, ...patch,
});

export const MY_DOING = myCourse({});
export const MY_NEW = myCourse({ courseId: "c-node", title: "Node.js và Express: API cho sản phẩm thật", thumbnailUrl: null, completedItems: 0, lastActivityAt: null, next: null, category: { id: "cat-web", name: "Lập trình web" } });
export const MY_DONE = myCourse({
  courseId: "c-html", title: "HTML và CSS nền tảng", thumbnailUrl: cover(1), completedItems: 24, completed: true, passed: true, avgScore: 8.75, next: null,
  certificate: { id: "cert1", status: "APPROVED", certificateUrl: "https://cinx.vn/certificates/cert1", requestedAt: "2026-09-01T00:00:00Z", approvedAt: "2026-09-03T00:00:00Z", rejectedAt: null, rejectionReason: null },
});
export const MY_PENDING = myCourse({ ...MY_DONE, courseId: "c-js", title: "JavaScript hiện đại", thumbnailUrl: cover(2), certificate: { ...MY_DONE.certificate!, id: "cert2", status: "PENDING", approvedAt: null } });
export const MY_REJECTED = myCourse({ ...MY_DONE, courseId: "c-ts", title: LONG_TITLE, thumbnailUrl: cover(4), certificate: { ...MY_DONE.certificate!, id: "cert3", status: "REJECTED", approvedAt: null, rejectedAt: "2026-09-10T00:00:00Z", rejectionReason: "Bài tập cuối khoá chưa đạt yêu cầu tối thiểu, vui lòng nộp lại phần kiểm thử." } });
export const MY_LONG = myCourse({ title: LONG_TITLE, thumbnailUrl: null, completedItems: 23, next: { ...MY_DOING.next!, lessonTitle: LONG_WORD } });

export const WEEK_ACTIVITY = [
  { date: "2026-10-12", seconds: 1500 }, { date: "2026-10-13", seconds: 0 }, { date: TODAY, seconds: 480 },
  { date: "2026-10-15", seconds: 0 }, { date: "2026-10-16", seconds: 0 }, { date: "2026-10-17", seconds: 0 }, { date: "2026-10-18", seconds: 0 },
];

export const USER: UserDto = {
  userId: "u-1", name: "Vũ Ngọc Minh Anh", email: "minhanh@example.vn", gender: "FEMALE", avatarUrl: person(3), phoneNumber: "0912345678",
  bio: "Đang chuyển nghề từ kế toán sang lập trình frontend. Mục tiêu: có việc đầu tiên trước Tết.", createdAt: "2025-03-14T00:00:00Z",
};
export const USER_BARE: UserDto = { userId: "u-9", name: "", email: "khach@example.vn" };

export const WARDROBE: OwlWardrobeItemResponse[] = [
  { code: "round-glasses", slot: "FACE", unlockRule: "STREAK", streakDays: 3, seasonOpen: false, unlocked: true, unlockedAt: "2026-09-02T00:00:00Z" },
  { code: "crown", slot: "HEAD", unlockRule: "STREAK", streakDays: 100, seasonOpen: false, unlocked: false },
  { code: "tet-scarf", slot: "PALETTE", unlockRule: "SEASON", seasonStartsOn: "2027-01-20", seasonEndsOn: "2027-02-20", seasonOpen: false, unlocked: false },
];

export const NOTIFICATIONS: UserNotificationResponse[] = [
  { id: "nt1", type: "STUDY_REMINDER", title: "Đến giờ học rồi!", message: "Bài “Route, layout và loader” đang chờ bạn, chỉ 15 phút thôi.", actionUrl: "/week", isRead: false, sentAt: "2026-10-13T12:00:00Z" },
  { id: "nt2", type: "CERTIFICATE_APPROVED", title: "Chứng chỉ đã được duyệt", message: "Chứng chỉ khoá “HTML và CSS nền tảng” đã sẵn sàng để tải.", isRead: true, sentAt: "2026-09-03T08:00:00Z" },
  { id: "nt3", type: "PAYMENT_SUCCEEDED", title: "", message: "", metadata: { orderId: { value: "OD-8F2A91" } }, isRead: false, sentAt: "2026-10-01T08:00:00Z" },
  { id: "nt4", type: "COURSE_ANSWER_CREATED", title: "Giảng viên đã trả lời câu hỏi của bạn", message: LONG_WORD, isRead: true, sentAt: "2026-08-20T08:00:00Z" },
];

// ---------------------------------------------------------------- cart and checkout

export const CART_LINES: CartLine[] = [
  { id: "ci1", courseId: COURSE.id!, title: COURSE.title!, price: 499000, addedAt: "2026-10-10T00:00:00Z", sellable: true, owned: false, course: COURSE },
  { id: "ci2", courseId: "c-sql", title: "SQL cho người mới bắt đầu", price: 349000, addedAt: "2026-10-11T00:00:00Z", sellable: true, owned: false, course: { ...COURSE_PLAIN, images: [{ imageUrl: cover(5) }] } },
];
export const CART_STOPPED: CartLine = { id: "ci3", courseId: "c-old", title: "Angular 1 cơ bản", price: 199000, addedAt: "2026-10-01T00:00:00Z", sellable: false, owned: false, course: { ...COURSE_PLAIN, title: "Angular 1 cơ bản", images: [{ imageUrl: cover(19) }] } };
export const CART_OWNED: CartLine = { id: "ci4", courseId: "c-html", title: "HTML và CSS nền tảng", price: 299000, addedAt: "2026-10-01T00:00:00Z", sellable: true, owned: true, course: { ...COURSE_PLAIN, title: "HTML và CSS nền tảng", images: [{ imageUrl: cover(1) }] } };
export const CART_LONG: CartLine = { id: "ci5", courseId: "c-long", title: LONG_TITLE, price: 0, addedAt: "2026-10-01T00:00:00Z", sellable: true, owned: false, course: { ...COURSE_LONG, price: 0, discountedPrice: undefined } };
export const CART_BARE: CartLine = { id: "ci6", courseId: "c-gone", title: null, price: null, addedAt: "2026-10-01T00:00:00Z", sellable: false, owned: false };

export const WISH_LINES: WishLine[] = [
  { courseId: "c-node", title: "Node.js và Express: API cho sản phẩm thật", price: 639000, addedAt: "2026-10-01T00:00:00Z", course: COURSES[2] },
  { courseId: "c-flutter", title: "Flutter cơ bản: ứng dụng di động đầu tiên", price: 349000, addedAt: "2026-10-01T00:00:00Z", course: COURSES[3] },
  { courseId: "c-long", title: LONG_TITLE, price: 499000, addedAt: "2026-10-01T00:00:00Z" },
  { courseId: "c-hidden", title: "Khoá thứ tư không hiện", price: 1, addedAt: "2026-10-01T00:00:00Z" },
];

export const ORDER_PAID: OrderResponse = {
  id: "8f2a91c4-77aa-4c1e-9b0d-1234567890ab", originalAmount: 1148000, discountAmount: 100000, totalAmount: 748000, status: "PAID",
  voucher: { code: "CHAOTHU10", type: "FIXED", value: 100000 }, paidAt: "2026-10-01T08:05:00Z", createdAt: "2026-10-01T08:00:00Z",
  items: [{ courseId: COURSE.id!, title: COURSE.title!, price: 499000 }, { courseId: "c-sql", title: "SQL cho người mới bắt đầu", price: 349000 }],
};
export const ORDER_PENDING: OrderResponse = { ...ORDER_PAID, id: "a1b2c3d4", status: "PENDING", voucher: null, discountAmount: 0, paidAt: null, items: [{ courseId: "c-long", title: LONG_TITLE, price: 499000 }], totalAmount: 499000 };
export const ORDER_CANCELLED: OrderResponse = { ...ORDER_PENDING, id: "ffee0011", status: "CANCELLED", createdAt: null, cancelledAt: "2026-10-02T00:00:00Z" };

// ---------------------------------------------------------------- paths

export const STAGES: Stage[] = [
  { courseId: "c-html", courseTitle: "HTML và CSS nền tảng", cover: cover(1), entitled: true, lessons: [
    { courseId: "c-html", lessonId: "h1", title: "Thẻ HTML ngữ nghĩa", type: "VIDEO", minutes: 12, done: true },
    { courseId: "c-html", lessonId: "h2", title: "Flexbox và Grid", type: "VIDEO", minutes: 25, done: true },
  ] },
  { courseId: COURSE.id!, courseTitle: COURSE.title!, cover: cover(3), entitled: true, lessons: [
    { courseId: COURSE.id!, lessonId: "l4", title: "Kiểm tra nhanh chương 1", type: "QUIZ", minutes: 10, done: true },
    { courseId: COURSE.id!, lessonId: "l5", title: "Route, layout và loader", type: "VIDEO", minutes: 15, done: false },
    { courseId: COURSE.id!, lessonId: "l7", title: LONG_TITLE, type: "ARTICLE", minutes: 25, done: false },
    { courseId: COURSE.id!, lessonId: "l8", title: "Bài tập: trang danh sách khoá học", type: "ASSIGNMENT", minutes: 45, done: false },
  ] },
  { courseId: "c-ts", courseTitle: "TypeScript cho dự án lớn", cover: null, entitled: false, lessons: [
    { courseId: "c-ts", lessonId: "t1", title: "Kiểu tổng quát", type: "VIDEO", minutes: 18, done: false },
  ] },
];

export const LEARNING_PATHS: LearningPathResponse[] = [
  { id: "p1", title: "Trở thành Frontend Developer", status: "ACTIVE", totalItems: 40, completedItems: 14, currentProgress: 35, createdAt: "2026-08-01T00:00:00", items: [{ courseId: "c-html" }, { courseId: COURSE.id }] },
  { id: "p2", title: LONG_TITLE, status: "COMPLETED", totalItems: 12, completedItems: 12, currentProgress: 100, createdAt: "2026-02-01T00:00:00", completedAt: "2026-05-01T00:00:00", items: [{ courseId: "c-js" }] },
  { id: "p3", title: "Học Python cho dữ liệu", status: "DROPPED", totalItems: 20, completedItems: 2, createdAt: "2026-01-01T00:00:00", droppedAt: "2026-01-20T00:00:00" },
];

export const DRAFTS: AgentSessionSummary[] = [
  { id: "d1", title: "Lộ trình Backend với Node.js", source: "AI", mode: "CREATE", learningPathId: null, turns: 4, proposal: { status: "READY", items: 18, courses: 3, courseIds: ["c-node", "c-sql"] }, updatedAt: "2026-10-12T10:00:00" },
];

export const PATH_COVERS = new Map<string, { title: string; cover: string | null }>([
  ["c-html", { title: "HTML và CSS nền tảng", cover: cover(1) }],
  [COURSE.id!, { title: COURSE.title!, cover: cover(3) }],
  ["c-js", { title: "JavaScript hiện đại", cover: cover(2) }],
  ["c-node", { title: "Node.js", cover: cover(8) }],
  ["c-sql", { title: "SQL", cover: cover(5) }],
]);

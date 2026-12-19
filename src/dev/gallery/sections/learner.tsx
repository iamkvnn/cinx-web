import type { ReactNode } from "react";
import { CircleAlert, Inbox, SearchX, ShoppingCart, Sparkles, WifiOff } from "lucide-react";
import { AssistantFab } from "@/features/assistant/components/AssistantFab";
import { CartLine } from "@/features/cart/components/CartLine";
import { CartSummary } from "@/features/cart/components/CartSummary";
import { WishlistStrip } from "@/features/cart/components/WishlistStrip";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnMark, LearnNav } from "@/features/catalog/components/LearnNav";
import { LearnNavMenu } from "@/features/catalog/components/LearnNavMenu";
import { CoursePurchaseBar } from "@/features/catalog/components/course/CoursePurchaseBar";
import { CourseReviewsSection } from "@/features/catalog/components/course/CourseReviewsSection";
import { ReviewComposer } from "@/features/catalog/components/course/ReviewComposer";
import { CoursesPagination } from "@/features/catalog/components/courses/CoursesPagination";
import { CoursesSearchForm } from "@/features/catalog/components/courses/CoursesSearchForm";
import { CoursesUserMenu } from "@/features/catalog/components/courses/CoursesUserMenu";
import { FeaturedPathHero, FeaturedPathHeroSkeleton } from "@/features/catalog/components/courses/FeaturedPathHero";
import { PathTrack } from "@/features/catalog/components/courses/PathTrack";
import { ClosingCall } from "@/features/catalog/components/landing/ClosingCall";
import { LandingFaq } from "@/features/catalog/components/landing/LandingFaq";
import { ReviewWall } from "@/features/catalog/components/landing/ReviewWall";
import { TopCourses } from "@/features/catalog/components/landing/TopCourses";
import { TryQuiz } from "@/features/catalog/components/landing/TryQuiz";
import { CertCard } from "@/features/catalog/components/landing/chapters/CertCard";
import { DailyCard } from "@/features/catalog/components/landing/chapters/DailyCard";
import { GoalCard } from "@/features/catalog/components/landing/chapters/GoalCard";
import { HelpCard } from "@/features/catalog/components/landing/chapters/HelpCard";
import "@/features/catalog/components/landing/landing.css";
import "@/features/catalog/components/landing/chapters/chapters.css";
import { PathCourseCard } from "@/features/catalog/components/path/PathCourseCard";
import { PathPurchaseBar } from "@/features/catalog/components/path/PathPurchaseBar";
import { OrderReceipt } from "@/features/checkout/components/OrderReceipt";
import { CoursePoster } from "@/features/my-learning/components/CoursePoster";
import { CourseRow } from "@/features/my-learning/components/CourseRow";
import { CourseTile } from "@/features/my-learning/components/CourseTile";
import { EmptyLibrary } from "@/features/my-learning/components/EmptyLibrary";
import { HabitStrip } from "@/features/my-learning/components/HabitStrip";
import { ProgressRing } from "@/features/my-learning/components/ProgressRing";
import { TodayHero } from "@/features/my-learning/components/TodayHero";
import { WeekCard } from "@/features/my-learning/components/WeekCard";
import { CertificatePaper } from "@/features/my-learning/components/certificates/CertificatePaper";
import { CertificateRequestRow } from "@/features/my-learning/components/certificates/CertificateRequestRow";
import { NextCertificateFrame } from "@/features/my-learning/components/certificates/NextCertificateFrame";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { NextCard, SceneHeader } from "@/features/paths/components/PathDetail";
import { PathCover } from "@/features/paths/components/PathCover";
import { PathTimeline } from "@/features/paths/components/PathTimeline";
import { CycleSwitch } from "@/features/plans/components/CycleSwitch";
import { PlanBanner } from "@/features/plans/components/PlanBanner";
import { PlanStrip } from "@/features/plans/components/PlanStrip";
import type { ActionContext } from "@/features/plans/lib/plans";
import { ArticleLesson } from "@/features/player/components/ArticleLesson";
import { InVideoQuestion } from "@/features/player/components/InVideoQuestion";
import { LessonHead } from "@/features/player/components/LessonHead";
import { LessonNotes } from "@/features/player/components/LessonNotes";
import { LockedLesson } from "@/features/player/components/LockedLesson";
import { PlayerHeader } from "@/features/player/components/PlayerHeader";
import { QuizReview } from "@/features/player/components/quiz/QuizReview";
import { playerKeys } from "@/features/player/lib/player-data";
import { NotificationsSection } from "@/features/profile/components/NotificationsSection";
import { OrdersSection } from "@/features/profile/components/OrdersSection";
import { NotificationRow } from "@/features/notifications/components/NotificationRow";
import { SecuritySection } from "@/features/profile/components/SecuritySection";
import { StudentCard } from "@/features/profile/components/StudentCard";
import { profileKeys } from "@/features/profile/api/queries";
import { profileDataKeys } from "@/features/profile/lib/profile-data";
import { REVIEW_TODAY_KEY } from "@/features/review/review-data";
import { RECOMMENDATIONS_KEY, type RecommendedSlate } from "@/features/week/api/recommendations";
import { DayAgenda } from "@/features/week/components/DayAgenda";
import { PlanSetupCard } from "@/features/week/components/PlanSetupCard";
import { ProfileInvite } from "@/features/week/components/ProfileInvite";
import { RecommendedRow } from "@/features/week/components/RecommendedRow";
import { ReminderSettings } from "@/features/week/components/ReminderSettings";
import { ReviewCard } from "@/features/week/components/ReviewCard";
import { RoadToFinish } from "@/features/week/components/RoadToFinish";
import type { LearningProfile } from "@/shared/types";
import { AiAssistedChip } from "@/shared/ui/learn/AiAssistedChip";
import { CourseCard, CourseListRow } from "@/shared/ui/learn/CourseCard";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { OwlStage } from "@/shared/ui/learn/OwlStage";
import { Portrait } from "@/shared/ui/learn/Portrait";
import { CourseCardSkeleton, Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import type { GallerySection, Specimen } from "../types";
import * as M from "../mocks/learner";
import {
  BottomSheetDemo, CatalogDemo, CycleDemo, FilterSheetDemo, FiltersDemo, FixedBox, HeroSkyDemo, JourneyDemo, Landing, LearningFieldsDemo,
  LibraryBarDemo, Mock, PathPanelDemo, PaymentDemo, PlanFieldsDemo, PlanCardsDemo, ProfileFormDemo, ProfileMenuDemo, QuizQuestionDemo, SortDemo, WeekStripDemo,
  WrongAnswerDemo, type Seed,
} from "../mocks/learner-demos";

// ---------------------------------------------------------------- seeds

const noop = () => {};
const noopAsync = async () => "wrong" as const;
const lessonPosition = () => 312;

const s = (name: string, source: string, render: () => ReactNode, extra: Partial<Specimen> = {}): Specimen => ({ name, source, render, ...extra });

const SIGNED_IN: Seed = {
  data: [
    [profileKeys.me, M.USER],
    [["learning", "streak"], { currentStreak: 12, highestStreak: 30 }],
    [["cart", "count"], 3],
    [["wishlist", "count"], 1],
    [["policies"], []],
  ],
};
const GUEST: Seed = { data: [[profileKeys.me, null], [["policies"], []]] };

const LEARNING_PROFILE_NONE: LearningProfile = { categoryIds: [], personalizationConsent: true, usageAnalyticsConsent: false, status: "NONE", updatedAt: null };

const reviewsSeed = (courseId: string, reviews = M.REVIEWS, stats = M.REVIEW_STATS): Seed => ({
  data: [
    [["reviews", courseId, "stats"], stats],
    [["reviews", courseId, "list"], { pages: [{ data: reviews, meta: { totalPages: reviews.length ? 2 : 1 } }], pageParams: [1] }],
  ],
});

const notesSeed = (courseId: string, lessonId: string, lesson = M.NOTES.filter((n) => n.lessonId === lessonId), all = M.NOTES): Seed => ({
  data: [[[...playerKeys.notes(courseId), lessonId], lesson], [[...playerKeys.notes(courseId), "all"], all]],
});

const notificationsSeed = (items = M.NOTIFICATIONS, unread = 2): Seed => ({
  data: [
    [profileDataKeys.notifications, { pages: [{ data: items, meta: { totalPages: 1 } }], pageParams: [1] }],
    [profileDataKeys.unread, unread],
  ],
});

const LANDING_SEED: Seed = {
  data: [
    [["home", "public-stats"], M.PUBLIC_STATS],
    [["home", "featured-reviews"], M.FEATURED_REVIEWS],
    [["home", "featured-paths"], M.FEATURED_PATHS],
    [["home", "daily-quiz"], M.DAILY_QUIZ],
    [["courses", "categories"], M.CATEGORIES],
    [["home", "top-rated", "all", 5], [...M.COURSES, M.COURSE_LONG]],
  ],
};

// ---------------------------------------------------------------- sections

const CARD_GRID = "grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4";
const IN_CART = <span className="inline-flex h-7 items-center gap-1 rounded-full bg-ok-subtle px-2.5 text-xs font-extrabold text-ok-strong"><ShoppingCart aria-hidden className="size-3.5" />Đã trong giỏ</span>;
const NOTE_LINE = <span className="flex items-start gap-1.5 text-[12.5px] font-semibold leading-snug text-fg-muted"><Sparkles aria-hidden className="mt-px size-3.5 shrink-0 text-brand" /><span className="line-clamp-2">Vì bạn đã học “JavaScript hiện đại”</span></span>;
const RESUME = { courseId: M.COURSE.id!, lessonId: "l5", lessonTitle: "Route, layout và loader", positionSeconds: 312, remainingMinutes: 9, lastActivityAt: "2026-10-13T20:15:00Z" };
const SLATE: RecommendedSlate = {
  items: [
    { course: M.COURSES[2], reasonCode: "SIMILAR_TO_ENROLLED", basedOnTitle: "React 19 thực chiến", recommendationId: "rec1", rankerVersion: "gallery" },
    { course: M.COURSES[3], reasonCode: "POPULAR", recommendationId: "rec2", rankerVersion: "gallery" },
    { course: M.COURSE_LONG, reasonCode: "MATCHES_CATEGORY", goal: "CAREER_START", recommendationId: "rec3", rankerVersion: "gallery" },
  ],
  hidden: [],
};
const MINUTES = M.LESSONS.reduce((n, l) => n + (l.minutes ?? 0), 0);
const NO_ACTIVITY = M.WEEK_ACTIVITY.map((d) => ({ ...d, seconds: 0 }));

const cards: GallerySection = {
  id: "learn-cards",
  title: "Learn · Thẻ khoá học",
  group: "Learner",
  specimens: [
    s("CourseCard · đầy đủ", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSE} /></div>, { note: "Ảnh, giảm giá −38%, chứng chỉ, đánh giá, học viên, số giờ." }),
    s("CourseCard · có gợi ý + nút", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSES[2]} note={NOTE_LINE} action={<button type="button" className="rounded-lg px-1.5 py-1 text-[12.5px] font-bold text-fg-subtle hover:bg-soft">Ẩn</button>} /></div>, { note: "note và action (như RecommendedRow)." }),
    s("CourseCard · đã trong giỏ", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSES[1]} action={IN_CART} /></div>, { note: "CourseCard không có trạng thái giỏ riêng: trang gọi tự vẽ vào ô action." }),
    s("CourseCard · không ảnh, không giảm giá", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSE_PLAIN} /></div>),
    s("CourseCard · tên rất dài", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSE_LONG} /></div>, { note: "Tiêu đề kẹp 2 dòng; tên giảng viên dài bị cắt." }),
    s("CourseCard · chuỗi liền không khoảng trắng", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSE_UNBROKEN} /></div>),
    s("CourseCard · không giảng viên", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSE_NO_INSTRUCTOR} /></div>, { note: "Dòng giảng viên rỗng vẫn chiếm chỗ." }),
    s("CourseCard · toàn số 0", "src/shared/ui/learn/CourseCard.tsx", () => <div className={CARD_GRID}><CourseCard course={M.COURSE_ZERO} /></div>, { note: "Giá 0 ₫, rating 0 vẫn hiện “0.0”, không danh mục." }),
    s("CourseListRow · thêm vào giỏ", "src/shared/ui/learn/CourseCard.tsx", () => <CourseListRow course={M.COURSE} onAddToCart={noop} onToggleWishlist={noop} />),
    s("CourseListRow · đang thêm (disabled)", "src/shared/ui/learn/CourseCard.tsx", () => <CourseListRow course={M.COURSE_LONG} onAddToCart={noop} adding />),
    s("CourseListRow · đã sở hữu", "src/shared/ui/learn/CourseCard.tsx", () => <CourseListRow course={M.COURSES[2]} enrolled />),
    s("CourseListRow · không handler, không ảnh", "src/shared/ui/learn/CourseCard.tsx", () => <CourseListRow course={M.COURSE_NO_INSTRUCTOR} />, { note: "Không onAddToCart: nút giỏ là Link về trang khoá." }),
    s("CourseCardSkeleton", "src/shared/ui/learn/Skeleton.tsx", () => <div className={CARD_GRID}><CourseCardSkeleton /><CourseCardSkeleton /></div>),
  ],
};

const states: GallerySection = {
  id: "learn-states",
  title: "Learn · Trạng thái & khung",
  group: "Learner",
  specimens: [
    s("StateCard · trung tính", "src/shared/ui/learn/StateCard.tsx", () => <StateCard icon={<Inbox aria-hidden />} title="Chưa có khoá học nào" text="Khám phá danh mục để bắt đầu khoá đầu tiên." actions={<button type="button" className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand">Khám phá</button>} />),
    s("StateCard · lỗi", "src/shared/ui/learn/StateCard.tsx", () => <StateCard tone="error" icon={<WifiOff aria-hidden />} title="Không tải được dữ liệu" text="Kiểm tra kết nối mạng rồi thử lại." actions={<button type="button" className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand">Thử lại</button>} />, { note: "role=alert." }),
    s("StateCard · framed", "src/shared/ui/learn/StateCard.tsx", () => <StateCard framed icon={<SearchX aria-hidden />} title="Không tìm thấy khoá học phù hợp" />, { note: "Chỉ có tiêu đề, không text, không action." }),
    s("StateCard · headingLevel 2, chữ dài", "src/shared/ui/learn/StateCard.tsx", () => <StateCard framed headingLevel={2} icon={<CircleAlert aria-hidden />} title={M.LONG_WORD} text={M.LONG_TITLE} />),
    s("Skeleton", "src/shared/ui/learn/Skeleton.tsx", () => <div className="flex flex-col gap-2.5"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-full" /><Skeleton className="h-24 w-full rounded-2xl" /></div>),
    s("BottomSheet · mở", "src/shared/ui/learn/BottomSheet.tsx", () => <BottomSheetDemo />, { note: "Sheet portal vào document.body và fixed toàn màn hình, nên không đặt được trong khung: bấm nút để mở, Esc để đóng." }),
    s("AiAssistedChip", "src/shared/ui/learn/AiAssistedChip.tsx", () => <div className="flex flex-wrap items-center gap-3"><AiAssistedChip /><span className="rounded-xl bg-ink p-3"><AiAssistedChip className="bg-white/15 text-[12px] text-white/80 shadow-none" /></span></div>, { note: "Mặc định và biến thể trên nền tối (CourseHero)." }),
    s("Portrait · ảnh và chữ cái", "src/shared/ui/learn/Portrait.tsx", () => (
      <div className="flex flex-wrap items-end gap-4">
        <Portrait src={M.person(6)} name="Nguyễn Văn An" size={96} />
        <Portrait name="Trần Thị Bích Ngọc" size={72} />
        <Portrait src="/khong-ton-tai.png" name="Lê Minh" size={56} />
        <Portrait name="Quân" size={40} />
      </div>
    ), { note: "Ảnh · không ảnh · ảnh lỗi (rơi về chữ cái) · một từ." }),
    s("Portrait · fill", "src/shared/ui/learn/Portrait.tsx", () => <div style={{ width: 200 }}><Portrait name="Phạm Hoàng Yến" size="fill" /></div>),
  ],
};

const owl: GallerySection = {
  id: "learn-owl",
  title: "Learn · Cú",
  group: "Learner",
  specimens: [
    s("OwlAvatar · trạng thái", "src/shared/ui/learn/OwlAvatar.tsx", () => (
      <div className="flex flex-wrap items-end gap-6">
        <OwlAvatar size={72} label="Cú đang nghỉ" />
        <OwlAvatar size={72} state="thinking" label="Cú đang nghĩ" />
        <OwlAvatar size={72} state="talking" label="Cú đang nói" />
        <OwlAvatar size={40} state="listening" />
      </div>
    ), { note: "Không có chế độ tĩnh riêng: SVG chỉ giữ nguyên khi giảm chuyển động, còn lại Rive (public/rive/owl.riv) thay vào khi cú lọt vào khung nhìn." }),
    s("OwlAvatar · mặc đồ", "src/shared/ui/learn/OwlAvatar.tsx", () => <OwlAvatar size={96} outfit={{ palette: "snow", head: "crown", face: "round-glasses", effect: null, hold: null }} label="Cú đội vương miện" />, { note: "Trang phục chỉ hiện ở bản Rive." }),
    s("OwlStage · still", "src/shared/ui/learn/OwlStage.tsx", () => <OwlStage outfit={{ palette: null, head: "grad-cap", face: null, effect: null, hold: null }} still size={180} />, { note: "Canvas Rive, dừng sau màn chào (~4 giây)." }),
    s("OwlStage · mặc định", "src/shared/ui/learn/OwlStage.tsx", () => <OwlStage outfit={{ palette: "tet-scarf", head: "non-la", face: null, effect: "sparkle-trail", hold: "star-lantern" }} size={140} />),
  ],
};

const chrome: GallerySection = {
  id: "learn-chrome",
  title: "Learn · Thanh điều hướng",
  group: "Learner",
  specimens: [
    s("LearnNav · khách", "src/features/catalog/components/LearnNav.tsx", () => <Mock seed={GUEST}><div className="relative"><LearnNav /></div></Mock>, { bleed: true, note: "Bố cục theo breakpoint của cửa sổ, không theo khung: dùng nút bề rộng ở thanh trên để xem 768/390." }),
    s("LearnNav · đã đăng nhập", "src/features/catalog/components/LearnNav.tsx", () => <Mock seed={SIGNED_IN}><div className="relative"><LearnNav /></div></Mock>, { bleed: true, note: "Người dùng, streak 12 ngày và giỏ 3 lấy từ cache giả. NotificationBell bên trong gọi NotificationApi trực tiếp (không qua React Query) nên mẫu này có gọi mạng." }),
    s("LearnMark", "src/features/catalog/components/LearnNav.tsx", () => <LearnMark />),
    s("LearnNavMenu · khách", "src/features/catalog/components/LearnNavMenu.tsx", () => <div className="relative flex h-16 items-center justify-end bg-surface px-4"><LearnNavMenu signedIn={false} onSearch={noop} /></div>, { note: "Nút chỉ hiện dưới lg (lg:hidden); bấm để mở panel." }),
    s("LearnNavMenu · đã đăng nhập", "src/features/catalog/components/LearnNavMenu.tsx", () => <div className="relative flex h-16 items-center justify-end bg-surface px-4"><LearnNavMenu signedIn onSearch={noop} /></div>),
    s("LearnFooter", "src/features/catalog/components/LearnFooter.tsx", () => <Mock seed={GUEST}><LearnFooter /></Mock>, { bleed: true, note: "Chính sách rỗng: link rơi về /policies." }),
    s("CoursesUserMenu", "src/features/catalog/components/courses/CoursesUserMenu.tsx", () => <div className="flex min-h-[320px] justify-end"><CoursesUserMenu user={M.USER} /></div>, { note: "Bấm để mở menu; mục kênh giảng viên theo vai trò của phiên hiện tại." }),
    s("CoursesUserMenu · không tên, không ảnh", "src/features/catalog/components/courses/CoursesUserMenu.tsx", () => <div className="flex justify-end"><CoursesUserMenu user={M.USER_BARE} /></div>),
    s("NotificationBell · đóng", "src/features/notifications/components/NotificationBell.tsx", () => <div className="flex justify-end"><NotificationBell /></div>, { note: "Gọi NotificationApi (và STOMP nếu có token) ngay khi mount: không giả lập được, hiện đúng theo phiên." }),
    s("AssistantFab", "src/features/assistant/components/AssistantFab.tsx", () => (
      <FixedBox height={140}><AssistantFab open={false} onClick={() => undefined} /></FixedBox>
    ), { note: "Nút fixed của trợ lý khi cột đang đóng, đặt trong hộp transform: translateZ(0) để nằm trong khung. Panel đầy đủ xem ở /dev/preview?route=assistant." }),
  ],
};

const week: GallerySection = {
  id: "learn-week",
  title: "Learn · Tuần của tôi",
  group: "Learner",
  specimens: [
    s("WeekStrip · tuần thường", "src/features/week/components/WeekStrip.tsx", () => <WeekStripDemo />, { note: "Hôm nay 14/10 đang chọn; 13 và 18 nghỉ, 15 bận; bấm hoặc ←/→ để chọn." }),
    s("WeekStrip · vừa dời bài", "src/features/week/components/WeekStrip.tsx", () => <WeekStripDemo moved={{ "2026-10-16": 2, "2026-10-17": 12 }} />, { note: "Huy hiệu “+n dời”." }),
    s("DayAgenda · hôm nay, có bài tiếp", "src/features/week/components/DayAgenda.tsx", () => <DayAgenda day={M.DAY_TODAY} isToday last={RESUME} streak={12} onBusy={noop} />, { note: "Bài đầu PLANNED là hành động chính, tiếp tục ở 05:12." }),
    s("DayAgenda · đang dời (busyPending)", "src/features/week/components/DayAgenda.tsx", () => <DayAgenda day={M.DAY_TODAY} isToday busyPending onBusy={noop} />),
    s("DayAgenda · hôm nay nghỉ", "src/features/week/components/DayAgenda.tsx", () => <DayAgenda day={M.DAY_REST} isToday next={M.NEXT_SESSION} onBusy={noop} />),
    s("DayAgenda · hôm nay xong", "src/features/week/components/DayAgenda.tsx", () => <DayAgenda day={M.DAY_DONE} isToday next={M.NEXT_SESSION} streak={13} onBusy={noop} />),
    s("DayAgenda · vừa bấm bận", "src/features/week/components/DayAgenda.tsx", () => <DayAgenda day={M.DAY_TODAY} isToday busyMoved={2} onBusy={noop} />),
    s("DayAgenda · ngày khác, tên dài", "src/features/week/components/DayAgenda.tsx", () => <DayAgenda day={M.DAY_FUTURE} isToday={false} onBusy={noop} />),
    s("DayAgenda · trống", "src/features/week/components/DayAgenda.tsx", () => <DayAgenda day={M.DAY_EMPTY} isToday={false} onBusy={noop} />),
    s("RoadToFinish · đang đi", "src/features/week/components/RoadToFinish.tsx", () => (
      <RoadToFinish title="Chào Minh Anh, còn 3 khoá nữa" subtitle="Lộ trình Frontend · 5 khoá" milestones={M.MILESTONES} finish={{ date: "28/12/2026", tone: "ok", caption: "Đúng hẹn" }} avatarUrl={M.USER.avatarUrl} label="Lộ trình Frontend: xong 2/5 khoá" animate={false} />
    ), { bleed: true, note: "Dải tràn lề có chủ đích: mx-[calc(50%-50vw)] nên luôn vượt khung khi stage hẹp hơn cửa sổ." }),
    s("RoadToFinish · trễ hẹn", "src/features/week/components/RoadToFinish.tsx", () => (
      <RoadToFinish title="Bạn đang chậm 6 ngày" subtitle="Bấm “Ngày rảnh & thời lượng” để xếp lại" milestones={M.MILESTONES.slice(0, 3)} finish={{ date: "05/01/2027", tone: "late", caption: "Trễ 6 ngày" }} label="Trễ hẹn" animate={false} />
    ), { bleed: true }),
    s("RoadToFinish · đã về đích", "src/features/week/components/RoadToFinish.tsx", () => (
      <RoadToFinish title="Bạn đã về đích!" subtitle={M.LONG_TITLE} milestones={M.MILESTONES.map((m) => ({ ...m, percent: 100 }))} finish={{ tone: "done", caption: "Hoàn thành" }} label="Xong 5/5 khoá" animate={false} />
    ), { bleed: true, note: "Không có ngày: dùng nhãn noneDate." }),
    s("RoadToFinish · chưa có khoá", "src/features/week/components/RoadToFinish.tsx", () => (
      <RoadToFinish title="Chưa có kế hoạch" subtitle="Chọn khoá để bắt đầu" milestones={[]} finish={{ tone: "none", caption: "Chưa xếp lịch" }} label="Chưa có kế hoạch" animate={false} />
    ), { bleed: true }),
    s("PlanFields · theo lộ trình", "src/features/week/components/PlanFields.tsx", () => <PlanFieldsDemo initial={{ source: "PATH", freeDays: [1, 3, 5], minutesPerDay: 30 }} pathTitle="Trở thành Frontend Developer" courses={M.PLAN_COURSES} />, { note: "Phần trường chung của PlanSetupCard và PlanSettingsDialog (dialog là modal portal + gọi preview qua mạng nên không đặt ở đây)." }),
    s("PlanFields · theo khoá, không lộ trình", "src/features/week/components/PlanFields.tsx", () => <PlanFieldsDemo initial={{ source: "COURSES", courseIds: ["c-long"], freeDays: [], minutesPerDay: 120 }} courses={M.PLAN_COURSES} />, { note: "Thẻ PATH bị disabled; chưa chọn ngày rảnh." }),
    s("PlanSetupCard · chưa có khoá", "src/features/week/components/PlanSetupCard.tsx", () => <Mock seed={{ data: [[profileKeys.learning, { ...LEARNING_PROFILE_NONE, minutesPerDay: 45 }]] }}><PlanSetupCard courses={[]} saving={false} onCreate={noop} /></Mock>, { note: "Chỉ trạng thái không hợp lệ: khi hợp lệ thẻ gọi StudyPlanApi.preview trực tiếp (không qua React Query)." }),
    s("ReminderSettings", "src/features/week/components/ReminderSettings.tsx", () => <Mock seed={{ data: [[["learning", "study-reminder"], { enabled: true, hour: 19 }]] }}><div style={{ maxWidth: 320 }}><ReminderSettings /></div></Mock>, { note: "input checkbox và select còn giao diện gốc của trình duyệt (accent-color)." }),
    s("ReminderSettings · tắt", "src/features/week/components/ReminderSettings.tsx", () => <Mock seed={{ data: [[["learning", "study-reminder"], { enabled: false, hour: 8 }]] }}><div style={{ maxWidth: 320 }}><ReminderSettings /></div></Mock>),
    s("ReviewCard · có câu ôn", "src/features/week/components/ReviewCard.tsx", () => <Mock seed={{ data: [[REVIEW_TODAY_KEY, { dueTotal: 27, dailyCap: 20, items: [] }]] }}><div style={{ maxWidth: 320 }}><ReviewCard /></div></Mock>, { note: "dueTotal 27, giới hạn 20/ngày." }),
    s("ProfileInvite", "src/features/week/components/ProfileInvite.tsx", () => <Mock seed={{ data: [[profileKeys.learning, LEARNING_PROFILE_NONE]] }}><div style={{ maxWidth: 320 }}><ProfileInvite /></div></Mock>),
    s("TryQuiz · thẻ câu hỏi (compact)", "src/features/catalog/components/landing/TryQuiz.tsx", () => <Mock seed={LANDING_SEED}><div style={{ maxWidth: 340 }}><TryQuiz compact title="Câu hỏi 30 giây" /></div></Mock>),
    s("TryQuiz · đang tải", "src/features/catalog/components/landing/TryQuiz.tsx", () => <Mock><div style={{ maxWidth: 340 }}><TryQuiz compact title="Câu hỏi 30 giây" /></div></Mock>),
    s("RecommendedRow", "src/features/week/components/RecommendedRow.tsx", () => <Mock seed={{ data: [[RECOMMENDATIONS_KEY, SLATE], [["enrollments", "ids"], new Set<string>()]] }}><RecommendedRow /></Mock>, { note: "Lý do gợi ý trên mỗi thẻ; “Ẩn” sẽ gọi API thật." }),
  ],
};

const course: GallerySection = {
  id: "learn-course",
  title: "Learn · Trang khoá học",
  group: "Learner",
  specimens: [
    s("CoursePurchaseBar · đang tải", "src/features/catalog/components/course/CoursePurchaseBar.tsx", () => <FixedBox height={110}><CoursePurchaseBar mode="loading" minutes={0} lessonCount={0} previewCount={0} /></FixedBox>, { bleed: true, note: "Thanh fixed: đặt trong hộp transform: translateZ(0)." }),
    s("CoursePurchaseBar · mua", "src/features/catalog/components/course/CoursePurchaseBar.tsx", () => <FixedBox height={110}><CoursePurchaseBar course={M.COURSE} mode="buy" minutes={MINUTES} lessonCount={13} previewCount={2} onAdd={noop} onBuyNow={noop} onToggleWishlist={noop} /></FixedBox>, { bleed: true }),
    s("CoursePurchaseBar · mua, đã thích, bận", "src/features/catalog/components/course/CoursePurchaseBar.tsx", () => <FixedBox height={110}><CoursePurchaseBar course={M.COURSE_LONG} mode="buy" minutes={45} lessonCount={1} previewCount={0} wishlisted busy onAdd={noop} onBuyNow={noop} onToggleWishlist={noop} /></FixedBox>, { bleed: true }),
    s("CoursePurchaseBar · trong giỏ", "src/features/catalog/components/course/CoursePurchaseBar.tsx", () => <FixedBox height={110}><CoursePurchaseBar course={M.COURSE} mode="incart" minutes={MINUTES} lessonCount={13} previewCount={2} onRemove={noop} /></FixedBox>, { bleed: true }),
    s("CoursePurchaseBar · đã sở hữu", "src/features/catalog/components/course/CoursePurchaseBar.tsx", () => <FixedBox height={110}><CoursePurchaseBar course={M.COURSE} mode="owned" minutes={MINUTES} lessonCount={13} previewCount={2} progress={{ done: 5, total: 13 }} /></FixedBox>, { bleed: true }),
    s("CourseReviewsSection · có đánh giá", "src/features/catalog/components/course/CourseReviewsSection.tsx", () => <Mock seed={reviewsSeed(M.COURSE.id!)}><CourseReviewsSection courseId={M.COURSE.id!} canWrite={false} currentUserId="u-1" /></Mock>, { note: "Phản hồi của giảng viên, chuỗi liền, đánh giá không tên/không nội dung, nút Xem thêm." }),
    s("CourseReviewsSection · chủ khoá, đánh giá của tôi", "src/features/catalog/components/course/CourseReviewsSection.tsx", () => <Mock seed={reviewsSeed("c-mine")}><CourseReviewsSection courseId="c-mine" canWrite currentUserId="u-2" /></Mock>),
    s("CourseReviewsSection · trống, được viết", "src/features/catalog/components/course/CourseReviewsSection.tsx", () => <Mock seed={reviewsSeed("c-empty", [], { reviewCount: 0, averageRating: 0, ratingDistribution: {} })}><CourseReviewsSection courseId="c-empty" canWrite currentUserId="u-1" /></Mock>),
    s("CourseReviewsSection · đang tải", "src/features/catalog/components/course/CourseReviewsSection.tsx", () => <Mock><CourseReviewsSection courseId="c-loading" canWrite={false} currentUserId={null} /></Mock>),
    s("CourseReviewsSection · lỗi", "src/features/catalog/components/course/CourseReviewsSection.tsx", () => <Mock seed={{ data: [[["reviews", "c-err", "stats"], M.REVIEW_STATS]], errors: [["reviews", "c-err", "list"]] }}><CourseReviewsSection courseId="c-err" canWrite={false} currentUserId={null} /></Mock>),
    s("ReviewComposer · mới", "src/features/catalog/components/course/ReviewComposer.tsx", () => <ReviewComposer onSubmit={noop} />),
    s("ReviewComposer · sửa, đang lưu", "src/features/catalog/components/course/ReviewComposer.tsx", () => <ReviewComposer editing busy initial={{ rating: 4, content: "Nội dung tốt nhưng phần Docker hơi nhanh." }} onSubmit={noop} onCancel={noop} />),
  ],
};

const catalog: GallerySection = {
  id: "learn-catalog",
  title: "Learn · Danh mục khoá học",
  group: "Learner",
  specimens: [
    s("CoursesActionBar · mặc định", "src/features/catalog/components/courses/CoursesActionBar.tsx", () => <CatalogDemo initial={M.CATALOG_STATE} total={1045} />, { bleed: true, note: "Thanh sticky top-16; nút “Bộ lọc” chỉ hiện dưới lg." }),
    s("CoursesActionBar · đang lọc + tìm", "src/features/catalog/components/courses/CoursesActionBar.tsx", () => <CatalogDemo initial={M.CATALOG_FILTERED} total={0} />, { bleed: true, note: "6 chip lọc, 0 kết quả." }),
    s("CoursesActionBar · đang tải", "src/features/catalog/components/courses/CoursesActionBar.tsx", () => <CatalogDemo initial={M.CATALOG_STATE} />, { bleed: true, note: "total undefined: ẩn số đếm." }),
    s("CoursesFilterSidebar", "src/features/catalog/components/courses/CoursesFilterSidebar.tsx", () => <div style={{ maxWidth: 300, display: "grid" }}><FiltersDemo /></div>, { note: "max-lg:hidden: biến mất khi cửa sổ < 1024px." }),
    s("CoursesFilterSheet · nút mở", "src/features/catalog/components/courses/CoursesFilterSheet.tsx", () => <FilterSheetDemo />, { note: "Dùng BottomSheet (portal, fixed): bấm để mở." }),
    s("CoursesSearchForm · trống", "src/features/catalog/components/courses/CoursesSearchForm.tsx", () => <CoursesSearchForm onChange={noop} placeholder="Tìm khoá học, giảng viên…" />, { note: "w-[420px] cố định, không co theo khung." }),
    s("CoursesSearchForm · có chữ", "src/features/catalog/components/courses/CoursesSearchForm.tsx", () => <CoursesSearchForm value={M.LONG_WORD} onChange={noop} placeholder="Tìm khoá học" />),
    s("CoursesSortForm + ViewToggle", "src/features/catalog/components/courses/CoursesSortForm.tsx", () => <SortDemo />),
    s("CoursesPagination · trang đầu", "src/features/catalog/components/courses/CoursesPagination.tsx", () => <CoursesPagination currentPage={1} totalPages={12} href={(p) => `/courses?page=${p}`} />),
    s("CoursesPagination · giữa", "src/features/catalog/components/courses/CoursesPagination.tsx", () => <CoursesPagination currentPage={7} totalPages={120} href={(p) => `/courses?page=${p}`} />, { note: "Chỉ 5 số, không có dấu … hay trang cuối." }),
    s("CoursesPagination · 1 trang", "src/features/catalog/components/courses/CoursesPagination.tsx", () => <><CoursesPagination currentPage={1} totalPages={1} href={(p) => `/courses?page=${p}`} /><small className="text-fg-subtle">(không vẽ gì khi chỉ có 1 trang)</small></>),
    s("FeaturedPathHero", "src/features/catalog/components/courses/FeaturedPathHero.tsx", () => <FeaturedPathHero paths={M.FEATURED_PATHS} cycleMs={60000} onOpenPath={noop} />, { bleed: true, note: "Tự đổi lộ trình mỗi cycleMs (ở đây 60 giây); PathTrack ẩn dưới lg." }),
    s("FeaturedPathHero · 1 lộ trình", "src/features/catalog/components/courses/FeaturedPathHero.tsx", () => <FeaturedPathHero paths={[M.FEATURED_PATHS[2]]} onOpenPath={noop} />, { bleed: true, note: "Không có nút tạm dừng." }),
    s("FeaturedPathHeroSkeleton", "src/features/catalog/components/courses/FeaturedPathHero.tsx", () => <FeaturedPathHeroSkeleton />, { bleed: true }),
    s("PathTrack · compact > 5 chặng", "src/features/catalog/components/courses/PathTrack.tsx", () => <PathTrack stops={M.FEATURED_PATHS[1].courses.map((c) => ({ courseId: c.id, title: c.title, thumbnailUrl: c.thumbnailUrl }))} ownedIds={new Set(["c-node"])} animate={false} />, { note: "7 chặng: 2 đầu · +3 · 2 cuối." }),
    s("PathTrack · wide", "src/features/catalog/components/courses/PathTrack.tsx", () => <PathTrack size="wide" stops={M.FEATURED_PATHS[0].courses.map((c) => ({ courseId: c.id, title: c.title, thumbnailUrl: c.thumbnailUrl }))} animate={false} />, { note: "Khung 1400×330 cố định." }),
  ],
};

const landing: GallerySection = {
  id: "learn-landing",
  title: "Learn · Trang chủ khách",
  group: "Learner",
  specimens: [
    s("HeroSky · lời chào + tìm kiếm", "src/features/catalog/components/landing/HeroSky.tsx", () => <Mock seed={LANDING_SEED}><Landing sky="night"><HeroSkyDemo /></Landing></Mock>, { bleed: true, note: "Chế độ still (ảnh đảo tĩnh, không WebGL); bầu trời của SkyStage không vẽ ở đây nên nền là màu .ld. min-height 100svh." }),
    s("GoalCard (chương 1)", "src/features/catalog/components/landing/chapters/GoalCard.tsx", () => <Mock seed={LANDING_SEED}><Landing><div className="ld-chapters is-still" style={{ padding: 16 }}><GoalCard still onCue={noop} /></div></Landing></Mock>, { bleed: true }),
    s("DailyCard (chương 2)", "src/features/catalog/components/landing/chapters/DailyCard.tsx", () => <Landing><div className="ld-chapters is-still" style={{ padding: 16 }}><DailyCard still /></div></Landing>, { bleed: true, note: "SceneTabs ở khung cuối (still)." }),
    s("HelpCard (chương 3)", "src/features/catalog/components/landing/chapters/HelpCard.tsx", () => <Landing><div className="ld-chapters is-still" style={{ padding: 16 }}><HelpCard still onGraded={noop} /></div></Landing>, { bleed: true }),
    s("CertCard (chương 4)", "src/features/catalog/components/landing/chapters/CertCard.tsx", () => <Mock seed={LANDING_SEED}><Landing><div className="ld-chapters is-still" style={{ padding: 16 }}><CertCard still onCue={noop} /></div></Landing></Mock>, { bleed: true }),
    s("TopCourses", "src/features/catalog/components/landing/TopCourses.tsx", () => <Mock seed={LANDING_SEED}><Landing><div className="ld-after"><TopCourses /></div></Landing></Mock>, { bleed: true }),
    s("ReviewWall · tĩnh", "src/features/catalog/components/landing/ReviewWall.tsx", () => <Mock seed={LANDING_SEED}><Landing><div className="ld-after"><ReviewWall still /></div></Landing></Mock>, { bleed: true, note: "Cần ≥ 3 đánh giá có nội dung, ít hơn thì không vẽ gì." }),
    s("LandingFaq", "src/features/catalog/components/landing/LandingFaq.tsx", () => <Landing><div className="ld-after"><LandingFaq /></div></Landing>, { bleed: true }),
    s("ClosingCall", "src/features/catalog/components/landing/ClosingCall.tsx", () => <Landing><div className="ld-after"><ClosingCall /></div></Landing>, { bleed: true }),
  ],
};

const player: GallerySection = {
  id: "learn-player",
  title: "Learn · Trình phát",
  group: "Learner",
  specimens: [
    s("PlayerHeader", "src/features/player/components/PlayerHeader.tsx", () => <PlayerHeader courseTitle={M.COURSE.title!} lesson={M.LESSONS[4]} chapters={M.CHAPTERS} completed={new Set(["l1", "l2", "l3", "l4"])} percent={31} />, { bleed: true }),
    s("PlayerHeader · tên dài, chương chung", "src/features/player/components/PlayerHeader.tsx", () => <PlayerHeader courseTitle={M.LONG_TITLE} lesson={M.LESSONS[11]} chapters={M.CHAPTERS} completed={new Set()} percent={0} />, { bleed: true, note: "Chương tên “Chương 3” trùng nhãn chung: dòng phụ rút gọn." }),
    s("LessonHead · có bài trước/tiếp", "src/features/player/components/LessonHead.tsx", () => <LessonHead lesson={M.LESSONS[4]} chapterSize={7} rule="Xem 90% video" onPrev={noop} onNext={noop} />),
    s("LessonHead · bài đầu, thêm hành động", "src/features/player/components/LessonHead.tsx", () => <LessonHead lesson={M.LESSONS[2]} chapterSize={4} rule="Đánh dấu đã đọc" onNext={noop} nextIsPrimary={false} actions={<button type="button" className="inline-flex h-11 items-center rounded-[14px] bg-pop px-4 text-sm font-extrabold text-on-pop">Đánh dấu đã đọc</button>} />, { note: "Không onPrev: nút Bài trước disabled." }),
    s("LessonHead · tên dài, khoá", "src/features/player/components/LessonHead.tsx", () => <LessonHead lesson={M.LESSONS[6]} chapterSize={7} showNav={false} />),
    s("PlayerJourney · cột", "src/features/player/components/PlayerJourney.tsx", () => <JourneyDemo />, { note: "nav sticky cao 100dvh-60px, cắt trong hộp 560px. Bài khoá, bài đạt/không đạt, chương rỗng." }),
    s("PlayerJourney · trong sheet", "src/features/player/components/PlayerJourney.tsx", () => <JourneyDemo sheet />, { note: "Nút đóng là X." }),
    s("LockedLesson", "src/features/player/components/LockedLesson.tsx", () => <LockedLesson lesson={M.LESSONS[7]} prerequisites={[{ lesson: M.LESSONS[5], done: true }, { lesson: M.LESSONS[6], done: false }]} onOpen={noop} />),
    s("ArticleLesson · chưa có tài liệu", "src/features/player/components/ArticleLesson.tsx", () => <ArticleLesson article={null} title="Đọc thêm: JSX và component" />),
    s("InVideoQuestion · một đáp án", "src/features/player/components/InVideoQuestion.tsx", () => <div className="relative aspect-video overflow-hidden rounded-xl bg-ink"><InVideoQuestion question={M.VIDEO_SINGLE} index={0} total={3} atSeconds={312} onAnswer={noopAsync} onRewind={noop} /></div>, { note: "Lớp phủ absolute trên khung video. Lấy focus nút đầu khi mount (trang có thể cuộn tới đây)." }),
    s("InVideoQuestion · nhiều đáp án", "src/features/player/components/InVideoQuestion.tsx", () => <div className="relative aspect-video overflow-hidden rounded-xl bg-ink"><InVideoQuestion question={M.VIDEO_MULTI} index={2} total={3} atSeconds={645} onAnswer={noopAsync} onRewind={noop} /></div>, { note: "Có đáp án là chuỗi liền dài." }),
    s("InVideoQuestion · trả lời sai", "src/features/player/components/InVideoQuestion.tsx", () => <WrongAnswerDemo />, { note: "Mẫu tự chọn A và bấm Trả lời một lần." }),
    s("LessonNotes · video, có ghi chú", "src/features/player/components/LessonNotes.tsx", () => <Mock seed={notesSeed(M.COURSE.id!, "l5")}><LessonNotes courseId={M.COURSE.id!} lessonId="l5" isVideo position={lessonPosition} onSeek={noop} textareaId="gal-notes-1" /></Mock>),
    s("LessonNotes · trống", "src/features/player/components/LessonNotes.tsx", () => <Mock seed={notesSeed("c-empty", "l1", [], [])}><LessonNotes courseId="c-empty" lessonId="l1" isVideo={false} position={() => null} textareaId="gal-notes-2" /></Mock>),
    s("QuizQuestion · một đáp án", "src/features/player/components/quiz/QuizQuestion.tsx", () => <QuizQuestionDemo index={0} />),
    s("QuizQuestion · nhiều đáp án", "src/features/player/components/quiz/QuizQuestion.tsx", () => <QuizQuestionDemo index={1} />),
    s("QuizQuestion · tự luận ngắn", "src/features/player/components/quiz/QuizQuestion.tsx", () => <QuizQuestionDemo index={2} />),
    s("QuizQuestion · nối cặp", "src/features/player/components/quiz/QuizQuestion.tsx", () => <QuizQuestionDemo index={3} />, { note: "select gốc của trình duyệt." }),
    s("QuizQuestion · sắp xếp", "src/features/player/components/quiz/QuizQuestion.tsx", () => <QuizQuestionDemo index={4} />, { note: "Nút ↑/↓ 28px, thứ tự xáo ngẫu nhiên mỗi lần render." }),
    s("QuizReview · đạt", "src/features/player/components/quiz/QuizReview.tsx", () => <QuizReview session={M.QUIZ_SESSION_PASSED} questions={M.QUIZ_QUESTIONS.slice(0, 3)} title="Kiểm tra nhanh chương 1" onExit={noop} />),
    s("QuizReview · chưa đạt", "src/features/player/components/quiz/QuizReview.tsx", () => <QuizReview session={M.QUIZ_SESSION_FAILED} questions={M.QUIZ_QUESTIONS.slice(1, 3)} title={M.LONG_TITLE} onExit={noop} />),
  ],
};

const SUB_CTX: ActionContext = { signedIn: true, current: M.SUB_ACTIVE, currentPlan: M.PLANS[1], pending: false, busy: false };

const plans: GallerySection = {
  id: "learn-plans",
  title: "Learn · Gói hội viên",
  group: "Learner",
  specimens: [
    s("CycleSwitch", "src/features/plans/components/CycleSwitch.tsx", () => <CycleDemo />, { note: "Chip “−17%” trên Theo năm, cùng dòng với nhãn." }),
    s("CycleSwitch · không tiết kiệm", "src/features/plans/components/CycleSwitch.tsx", () => <CycleSwitch value="month" onChange={noop} savingPercent={0} />),
    s("PlanCards · khách", "src/features/plans/components/PlanCards.tsx", () => <PlanCardsDemo ctx={{ signedIn: false, current: null, pending: false, busy: false }} />, { note: "Kính mờ · kính lỏng (đề xuất) · vàng; hover chỉ đổi ánh sáng." }),
    s("PlanCards · đang dùng Plus", "src/features/plans/components/PlanCards.tsx", () => <PlanCardsDemo ctx={SUB_CTX} />, { note: "Pro không có giá năm: “—” khi chuyển sang Theo năm; tên gói dài." }),
    s("PlanCards · đang xác nhận thanh toán", "src/features/plans/components/PlanCards.tsx", () => <PlanCardsDemo ctx={{ ...SUB_CTX, current: null, pending: true }} />),
    s("PlanCompare · đang dùng Plus", "src/features/plans/components/PlanCompare.tsx", () => <PlanCardsDemo ctx={SUB_CTX} compare />, { note: "Đầu bảng ghim khi cuộn; nhóm gập được." }),
    s("PlanStrip · đang tải", "src/features/plans/components/PlanStrip.tsx", () => <PlanStrip status="loading" subscription={null} pending={false} busy={false} onCancel={noop} onResume={noop} onRetry={noop} onUndoScheduled={noop} />),
    s("PlanStrip · lỗi", "src/features/plans/components/PlanStrip.tsx", () => <PlanStrip status="error" subscription={null} pending={false} busy={false} onCancel={noop} onResume={noop} onRetry={noop} onUndoScheduled={noop} />),
    s("PlanStrip · chưa có gói", "src/features/plans/components/PlanStrip.tsx", () => <PlanStrip status="ready" subscription={null} pending={false} busy={false} onCancel={noop} onResume={noop} onRetry={noop} onUndoScheduled={noop} />),
    s("PlanStrip · đang dùng", "src/features/plans/components/PlanStrip.tsx", () => <PlanStrip status="ready" subscription={M.SUB_ACTIVE} plan={M.PLANS[1]} usage={M.USAGE} pending={false} busy={false} onCancel={noop} onResume={noop} onRetry={noop} onUndoScheduled={noop} />),
    s("PlanStrip · sắp chuyển gói", "src/features/plans/components/PlanStrip.tsx", () => <PlanStrip status="ready" subscription={{ ...M.SUB_ACTIVE, scheduledChange: { planCode: M.PLANS[1].code, offerId: "o1", effectiveAt: "2027-01-17T00:00:00+07:00" } }} plan={M.PLANS[2]} scheduledPlan={M.PLANS[1]} usage={M.USAGE} pending={false} busy={false} onCancel={noop} onResume={noop} onRetry={noop} onUndoScheduled={noop} />, { note: "Dòng “Sắp chuyển sang …” và nút Huỷ thay đổi." }),
    s("PlanStrip · sắp kết thúc", "src/features/plans/components/PlanStrip.tsx", () => <PlanStrip status="ready" subscription={M.SUB_ENDING} plan={M.PLANS[1]} usage={{ ...M.USAGE, used: 0 }} pending={false} busy onCancel={noop} onResume={noop} onRetry={noop} onUndoScheduled={noop} />, { note: "busy: nút Tiếp tục gói." }),
    s("PlanStrip · ân hạn + đang xử lý", "src/features/plans/components/PlanStrip.tsx", () => <PlanStrip status="ready" subscription={M.SUB_GRACE} plan={M.PLANS[2]} pending busy={false} onCancel={noop} onResume={noop} onRetry={noop} onUndoScheduled={noop} />, { note: "Tên gói dài." }),
    s("PlanBanner · 4 tông", "src/features/plans/components/PlanBanner.tsx", () => (
      <div className="flex flex-col gap-2.5">
        <PlanBanner tone="info">Thanh toán đang tạm tắt, bạn vẫn xem được các gói.</PlanBanner>
        <PlanBanner tone="busy">Đang xác nhận thanh toán với cổng VNPay…</PlanBanner>
        <PlanBanner tone="warn" action={<button type="button">Tiếp tục gói</button>}>Gói Cinx Plus sẽ kết thúc ngày 14/11/2026.</PlanBanner>
        <PlanBanner tone="bad" action={<button type="button">Làm mới</button>}>{M.LONG_WORD}</PlanBanner>
      </div>
    )),
  ],
};

const myLearning: GallerySection = {
  id: "learn-my",
  title: "Learn · Học tập của tôi",
  group: "Learner",
  specimens: [
    s("TodayHero · học tiếp", "src/features/my-learning/components/TodayHero.tsx", () => <TodayHero course={M.MY_DOING} name="Minh Anh" mode="resume" />),
    s("TodayHero · bắt đầu, không ảnh", "src/features/my-learning/components/TodayHero.tsx", () => <TodayHero course={M.MY_NEW} name="" mode="start" />),
    s("TodayHero · đã xong hết", "src/features/my-learning/components/TodayHero.tsx", () => <TodayHero name="Minh Anh" mode="allDone" />),
    s("WeekCard · có kế hoạch", "src/features/my-learning/components/WeekCard.tsx", () => <WeekCard weekSeconds={1980} goalMinutes={150} days={M.WEEK_ACTIVITY} today={M.TODAY} streak={12} />),
    s("WeekCard · không kế hoạch", "src/features/my-learning/components/WeekCard.tsx", () => <WeekCard weekSeconds={0} goalMinutes={null} days={NO_ACTIVITY} today={M.TODAY} streak={0} />),
    s("WeekCard · không có dữ liệu", "src/features/my-learning/components/WeekCard.tsx", () => <WeekCard weekSeconds={null} goalMinutes={60} days={[]} today={M.TODAY} streak={null} />),
    s("HabitStrip", "src/features/my-learning/components/HabitStrip.tsx", () => <HabitStrip streak={12} longest={30} totalSeconds={186400} done={5} />, { note: "Màu từng ô là hex cố định." }),
    s("HabitStrip · chưa có số", "src/features/my-learning/components/HabitStrip.tsx", () => <HabitStrip streak={null} longest={null} totalSeconds={null} done={0} />),
    s("CoursePoster · đang học", "src/features/my-learning/components/CoursePoster.tsx", () => <div style={{ maxWidth: 300 }}><CoursePoster course={M.MY_DOING} pathStep={{ step: 3, title: "Frontend Developer" }} /></div>),
    s("CoursePoster · không ảnh, tên dài", "src/features/my-learning/components/CoursePoster.tsx", () => <div style={{ maxWidth: 300 }}><CoursePoster course={M.MY_LONG} /></div>),
    s("CourseTile · 4 trạng thái", "src/features/my-learning/components/CourseTile.tsx", () => (
      <div className={CARD_GRID}>
        <CourseTile course={M.MY_DOING} pathStep={{ step: 3, title: "Frontend Developer" }} />
        <CourseTile course={M.MY_NEW} />
        <CourseTile course={M.MY_DONE} />
        <CourseTile course={M.MY_LONG} />
      </div>
    ), { note: "Đang học · mới · xong có chứng chỉ · tên dài + chuỗi liền." }),
    s("CourseRow · danh sách", "src/features/my-learning/components/CourseRow.tsx", () => (
      <div className="overflow-hidden rounded-2xl bg-surface">
        <CourseRow course={M.MY_DOING} />
        <CourseRow course={M.MY_NEW} />
        <CourseRow course={M.MY_PENDING} />
        <CourseRow course={M.MY_REJECTED} pathStep={{ step: 4, title: "Frontend Developer" }} />
      </div>
    ), { note: "Lưới 4 cột cố định ~132px cột cuối." }),
    s("LibraryBar", "src/features/my-learning/components/LibraryBar.tsx", () => <LibraryBarDemo />),
    s("EmptyLibrary", "src/features/my-learning/components/EmptyLibrary.tsx", () => <EmptyLibrary name="Yến" />),
    s("ProgressRing", "src/features/my-learning/components/ProgressRing.tsx", () => <div className="flex items-center gap-4"><ProgressRing value={0} label="0%" /><ProgressRing value={42} label="42%" size={80} /><ProgressRing value={100} color="var(--color-ok)" label="100%" size={48} /><ProgressRing value={140} label="140%" size={40} /></div>, { note: "Giá trị > 100 bị kẹp." }),
    s("CertificatePaper", "src/features/my-learning/components/certificates/CertificatePaper.tsx", () => <div style={{ maxWidth: 460 }}><CertificatePaper course={M.MY_DONE} learnerName="Vũ Ngọc Minh Anh" /></div>),
    s("CertificateRequestRow · đang chờ", "src/features/my-learning/components/certificates/CertificateRequestRow.tsx", () => <CertificateRequestRow course={M.MY_PENDING} />),
    s("CertificateRequestRow · bị từ chối", "src/features/my-learning/components/certificates/CertificateRequestRow.tsx", () => <CertificateRequestRow course={M.MY_REJECTED} onReapply={noop} />),
    s("NextCertificateFrame", "src/features/my-learning/components/certificates/NextCertificateFrame.tsx", () => <div style={{ maxWidth: 320 }}><NextCertificateFrame course={M.MY_DOING} /></div>),
  ],
};

const profile: GallerySection = {
  id: "learn-profile",
  title: "Learn · Hồ sơ",
  group: "Learner",
  specimens: [
    s("StudentCard · đầy đủ", "src/features/profile/components/StudentCard.tsx", () => <Mock><div style={{ maxWidth: 340 }}><StudentCard data={{ me: M.USER, streak: 12, totalHours: 52, done: 1, certs: 1, unread: 3, courses: [M.MY_DOING, M.MY_DONE] }} onPickPhoto={noop} onOwl={noop} /></div></Mock>, { note: "Ba con dấu bấm được; con dấu mới tăng dập một lần (nhớ theo trình duyệt)." }),
    s("StudentCard · người mới", "src/features/profile/components/StudentCard.tsx", () => <Mock><div style={{ maxWidth: 340 }}><StudentCard data={{ me: M.USER_BARE, streak: 0, totalHours: 0, done: 0, certs: 0, unread: 0, courses: [] }} onPickPhoto={noop} onOwl={noop} /></div></Mock>, { note: "Dấu 0: viền đứt nét, mờ 30%, “Chưa có”." }),
    s("ProfileMenu", "src/features/profile/components/ProfileMenu.tsx", () => <Mock><ProfileMenuDemo /></Mock>, { note: "Mục “Trí nhớ trợ lý” theo quyền của phiên hiện tại." }),
    s("ProfileMenu · danh sách điện thoại", "src/features/profile/components/ProfileMenu.tsx", () => <Mock><ProfileMenuDemo list /></Mock>),
    s("ProfileForm", "src/features/profile/components/ProfileForm.tsx", () => <Mock><ProfileFormDemo user={M.USER} /></Mock>, { note: "Lưu sẽ gọi API thật." }),
    s("ProfileForm · hồ sơ trống", "src/features/profile/components/ProfileForm.tsx", () => <Mock><ProfileFormDemo user={M.USER_BARE} /></Mock>),
    s("SecuritySection", "src/features/profile/components/SecuritySection.tsx", () => <SecuritySection />),
    s("LearningProfileFields", "src/features/profile/components/LearningProfileFields.tsx", () => <LearningFieldsDemo />),
    s("NotificationRow · hồ sơ và chuông", "src/features/notifications/components/NotificationRow.tsx", () => (
      <ul className="m-0 flex max-w-xl list-none flex-col gap-1 p-0">
        <NotificationRow n={M.NOTIFICATIONS[0]} now={new Date(M.TODAY)} showKind onOpen={noop} onToggle={noop} onDelete={noop} />
        <NotificationRow n={M.NOTIFICATIONS[1]} now={new Date(M.TODAY)} dense onOpen={noop} onToggle={noop} onDelete={noop} />
      </ul>
    ), { note: "Trên: hàng ở hồ sơ (có tên loại). Dưới: hàng gọn trong chuông, chỉ menu ⋯." }),
    s("NotificationsSection · có thông báo", "src/features/profile/components/NotificationsSection.tsx", () => <Mock seed={notificationsSeed()}><NotificationsSection /></Mock>, { note: "Hàng dùng NotificationRow. Thông báo không tiêu đề dùng metadata." }),
    s("NotificationsSection · trống", "src/features/profile/components/NotificationsSection.tsx", () => <Mock seed={notificationsSeed([], 0)}><NotificationsSection /></Mock>),
    s("NotificationsSection · đang tải", "src/features/profile/components/NotificationsSection.tsx", () => <Mock><NotificationsSection /></Mock>),
    s("OrdersSection · lịch sử", "src/features/profile/components/OrdersSection.tsx", () => (
      <Mock seed={{ data: [[profileDataKeys.orders, { pages: [{ data: [M.ORDER_PAID, M.ORDER_PENDING, M.ORDER_CANCELLED], meta: { totalPages: 1, totalElements: 3 } }], pageParams: [0] }], [[...profileDataKeys.orders, "courses", 3], new Map([[M.COURSE.id!, M.COURSE], ["c-long", M.COURSE_LONG]])]] }}>
        <OrdersSection />
      </Mock>
    )),
    s("OrdersSection · trống", "src/features/profile/components/OrdersSection.tsx", () => <Mock seed={{ data: [[profileDataKeys.orders, { pages: [{ data: [], meta: { totalPages: 0, totalElements: 0 } }], pageParams: [0] }]] }}><OrdersSection /></Mock>),
  ],
};

const cart: GallerySection = {
  id: "learn-cart",
  title: "Learn · Giỏ hàng & thanh toán",
  group: "Learner",
  specimens: [
    s("CartLine · giảm giá", "src/features/cart/components/CartLine.tsx", () => <CartLine line={M.CART_LINES[0]} wished={false} selected onSelect={noop} onToggleWish={noop} onRemove={noop} />),
    s("CartLine · đã thích, đang xử lý", "src/features/cart/components/CartLine.tsx", () => <CartLine line={M.CART_LINES[1]} wished busy selected={false} onSelect={noop} onToggleWish={noop} onRemove={noop} />),
    s("CartLine · ngừng bán", "src/features/cart/components/CartLine.tsx", () => <CartLine line={M.CART_STOPPED} wished={false} selected={false} onSelect={noop} onToggleWish={noop} onRemove={noop} />),
    s("CartLine · đã sở hữu", "src/features/cart/components/CartLine.tsx", () => <CartLine line={M.CART_OWNED} wished={false} selected={false} onSelect={noop} onToggleWish={noop} onRemove={noop} />),
    s("CartLine · tên dài, giá 0", "src/features/cart/components/CartLine.tsx", () => <CartLine line={M.CART_LONG} wished={false} selected={false} onSelect={noop} onToggleWish={noop} onRemove={noop} />),
    s("CartLine · thiếu dữ liệu khoá", "src/features/cart/components/CartLine.tsx", () => <CartLine line={M.CART_BARE} wished={false} selected={false} onSelect={noop} onToggleWish={noop} onRemove={noop} />, { note: "title null, không course: rơi về “ngừng bán”." }),
    s("CartSummary · chưa có mã", "src/features/cart/components/CartSummary.tsx", () => <div style={{ maxWidth: 380 }}><CartSummary lines={M.CART_LINES} voucher={null} onApply={noop} blocked={null} title="Tóm tắt đơn hàng" action={<button type="button" className="tactile inline-flex h-12 w-full items-center justify-center rounded-[14px] bg-brand text-[15px] font-extrabold text-on-brand">Thanh toán</button>} /></div>),
    s("CartSummary · đã áp mã", "src/features/cart/components/CartSummary.tsx", () => <div style={{ maxWidth: 380 }}><CartSummary lines={M.CART_LINES} voucher={{ code: "CHAOTHU10", discount: 100000 }} onApply={noop} onClear={noop} blocked={null} title="Tóm tắt đơn hàng" action={null} /></div>),
    s("CartSummary · mã lỗi, bị chặn", "src/features/cart/components/CartSummary.tsx", () => <div style={{ maxWidth: 380 }}><CartSummary lines={[...M.CART_LINES, M.CART_STOPPED]} voucher={{ code: "HETHAN2025", error: "Mã giảm giá đã hết hạn sử dụng từ ngày 31/12/2025." }} onApply={noop} blocked={{ kind: "stopped", count: 1 }} title="Tóm tắt đơn hàng" action={null} /></div>),
    s("CartSummary · checkout (chỉ đọc), giỏ trống", "src/features/cart/components/CartSummary.tsx", () => <div style={{ maxWidth: 380 }}><CartSummary lines={[]} voucher={null} blocked={null} title="Đơn hàng" action={null} footnote={<span>Bạn có 14 ngày để hoàn tiền.</span>} /></div>, { note: "Tổng 0 ₫." }),
    s("WishlistStrip", "src/features/cart/components/WishlistStrip.tsx", () => <WishlistStrip items={M.WISH_LINES} onAdd={noop} onUnwish={noop} busy="c-flutter" />, { note: "Chỉ 3 mục đầu; một mục không có course (không ảnh)." }),
    s("WishlistStrip · trống", "src/features/cart/components/WishlistStrip.tsx", () => <><WishlistStrip items={[]} onAdd={noop} onUnwish={noop} /><small className="text-fg-subtle">(không vẽ gì khi trống)</small></>),
    s("OrderReceipt · đã thanh toán", "src/features/checkout/components/OrderReceipt.tsx", () => <div style={{ maxWidth: 380 }}><OrderReceipt order={M.ORDER_PAID} /></div>),
    s("OrderReceipt · chờ thanh toán, tên dài", "src/features/checkout/components/OrderReceipt.tsx", () => <div style={{ maxWidth: 380 }}><OrderReceipt order={M.ORDER_PENDING} /></div>),
    s("OrderReceipt · đã huỷ", "src/features/checkout/components/OrderReceipt.tsx", () => <div style={{ maxWidth: 380 }}><OrderReceipt order={M.ORDER_CANCELLED} /></div>, { note: "createdAt null: dùng paidAt (cũng null) nên không có dòng thời gian." }),
    s("PaymentMethods", "src/features/checkout/components/PaymentMethods.tsx", () => <PaymentDemo />),
  ],
};

const paths: GallerySection = {
  id: "learn-paths",
  title: "Learn · Lộ trình",
  group: "Learner",
  specimens: [
    s("PathTimeline · đang học", "src/features/paths/components/PathTimeline.tsx", () => <PathTimeline stages={M.STAGES} title="Toàn bộ bài học" count="7 bài · 3 khoá" hereLabel="BẠN Ở ĐÂY" priceOf={() => "499.000 ₫"} onPlay={noop} />, { note: "Chặng xong gập sẵn; chặng chưa mua có giá." }),
    s("PathTimeline · bản nháp", "src/features/paths/components/PathTimeline.tsx", () => <PathTimeline stages={M.STAGES.slice(1)} title="Bản nháp" count="5 bài" hereLabel={null} />),
    s("PathCover · các biến thể", "src/features/paths/components/PathCover.tsx", () => (
      <div className="flex flex-wrap items-center gap-8 p-2">
        <PathCover covers={[M.cover(1), M.cover(2), M.cover(3)]} />
        <PathCover covers={[M.cover(8), null]} variant="draft" />
        <PathCover covers={[M.cover(5)]} variant="dropped" />
        <PathCover covers={[M.cover(4), M.cover(6), M.cover(9)]} variant="completed" />
        <PathCover covers={[]} variant="empty" />
      </div>
    )),
    s("PathPanel · danh sách", "src/features/paths/components/PathPanel.tsx", () => <PathPanelDemo />, { note: "Đang học, bản nháp AI, đã học/bỏ dở; tên lộ trình dài." }),
    s("PathPanel · gập", "src/features/paths/components/PathPanel.tsx", () => <PathPanelDemo folded />),
    s("PathPanel · đang tải / trống", "src/features/paths/components/PathPanel.tsx", () => <div className="flex gap-4"><PathPanelDemo loading empty /><PathPanelDemo empty /></div>),
    s("PathCourseCard", "src/features/catalog/components/path/PathCourseCard.tsx", () => <div className={CARD_GRID}><PathCourseCard course={M.COURSE} tag="BẮT ĐẦU Ở ĐÂY" /><PathCourseCard course={M.COURSE_LONG} tag="CHẶNG 2" owned /><PathCourseCard course={M.COURSE_ZERO} tag="ĐÍCH" /></div>),
    s("PathPurchaseBar · còn khoá cần mua", "src/features/catalog/components/path/PathPurchaseBar.tsx", () => <FixedBox height={110}><PathPurchaseBar name="Trở thành Frontend Developer" courseCount={5} hours={86} total={1890000} original={2650000} ownedCount={2} toBuyCount={3} onAddAll={noop} /></FixedBox>, { bleed: true, note: "Thanh fixed trong hộp translateZ(0)." }),
    s("PathPurchaseBar · đã có đủ", "src/features/catalog/components/path/PathPurchaseBar.tsx", () => <FixedBox height={110}><PathPurchaseBar name={M.LONG_TITLE} courseCount={5} hours={86} total={0} original={0} ownedCount={5} toBuyCount={0} continueCourseId={M.COURSE.id} onAddAll={noop} /></FixedBox>, { bleed: true }),
    s("SceneHeader + NextCard", "src/features/paths/components/PathDetail.tsx", () => (
      <div className="relative h-[380px] overflow-hidden rounded-xl bg-ink font-learn text-white">
        <SceneHeader eyebrow="LỘ TRÌNH CỦA BẠN" icon={<Sparkles aria-hidden />} title={["Trở thành", "Frontend Developer"]} goal="Có việc frontend đầu tiên trước Tết, mỗi ngày 30 phút." />
        <NextCard k="BÀI TIẾP THEO" hint="15 phút" covers={[M.cover(3), M.cover(4)]} title="Route, layout và loader" meta="React 19 thực chiến · Chương 2" action={<button type="button" className="tactile inline-flex h-11 items-center justify-center rounded-[14px] bg-brand text-sm font-extrabold text-on-brand">Học tiếp</button>} />
      </div>
    ), { bleed: true, note: "Hai mảnh absolute của cảnh 3D; SideBox/Kv của PathDetail không được export nên không đặt riêng được." }),
  ],
};

export const learnerSections: GallerySection[] = [cards, states, owl, chrome, week, course, catalog, landing, player, plans, myLearning, profile, cart, paths];

import { COURSE, FEATURED_REVIEWS, LONG_TITLE, person } from "@/dev/gallery/mocks/learner";
import type { FeaturedReview } from "@/shared/types/featured";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

const review = (n: number, rating: number | null, content: string, name: string, avatar: number | null, course: string | null): FeaturedReview => ({
  id: `fr-l${n}`, sortOrder: 10 + n, active: true, reviewId: `r-l${n}`, rating, content, user: { name, avatarUrl: avatar ? person(avatar) : undefined }, course: course ? { id: `c-l${n}`, title: course } : null,
});

// enough for the wall's two rows; a long title and a long name among them
const REVIEWS: FeaturedReview[] = [
  ...FEATURED_REVIEWS.slice(0, 3),
  review(1, 5, "Mình làm kế toán, tối nào cũng học 20 phút. Sau 7 tháng đã chuyển sang làm tester ở một công ty phần mềm.", "Nguyễn Hoàng Bảo Ngọc", 2, "Kiểm thử phần mềm cho người mới"),
  review(2, 5, "Gia sư cú giải thích useEffect dễ hiểu hơn mọi video mình từng xem.", "Trần Quốc Việt", null, COURSE.title!),
  review(3, 5, "Bài tập có test chạy tự động, sai chỗ nào biết ngay chỗ đó.", "Lý Thanh Hà", null, "Node.js và Express"),
  review(4, 4, "Lịch học tự dời khi mình đi công tác, về vẫn kịp tiến độ.", "Hồ Minh Khang", null, null),
  review(5, 5, "Chứng chỉ có ghi rõ lộ trình, nhà tuyển dụng hỏi đúng những phần mình đã học.", "Phạm Thị Thanh Xuân Mai", null, LONG_TITLE),
  review(6, 5, "Chuỗi 60 ngày, cú của mình đã đội vương miện.", "Đặng Gia Huy", null, "Python cho phân tích dữ liệu"),
  review(7, 4, "Giảng viên góp ý trên từng dòng code, rất kỹ.", "Vũ Ngọc Lan", null, "Spring Boot thực chiến"),
];

/** The guest landing: featured reviews, and the hero's stats and paths in the non-default states (their data is in catalog.ts). */
export function landingRoutes({ state }: FixtureContext): FixtureRoute[] {
  const fail = () => problem(500, "Preview error");
  const reviews: FixtureRoute = { method: "GET", path: "/community/reviews/featured", reply: () => (state === "empty" ? ok([]) : state === "error" ? fail() : state === "loading" ? "never" : ok(REVIEWS)) };
  if (state === "default") return [reviews];
  return [
    reviews,
    { method: "GET", path: "/learning/featured-paths", reply: () => (state === "empty" ? ok([]) : state === "error" ? fail() : "never") },
    { method: "GET", path: "/courses/stats/public", reply: () => (state === "error" ? fail() : state === "loading" ? "never" : ok({ courseCount: 0, learnerCount: 0, instructorCount: 0 })) },
  ];
}

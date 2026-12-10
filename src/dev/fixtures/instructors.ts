import { CATEGORIES, COURSE, COURSE_PLAIN, COURSES, INSTRUCTOR, cover } from "@/dev/gallery/mocks/learner";
import type { CourseResponse, InstructorPublicResponse } from "@/shared/types";
import { catalogRoutes } from "./catalog";
import { ok, paged, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// the public instructor page: ins-1 (the course pages' instructor) has eight courses in four categories, ins-new none;
// any other id is a 404, as for an unknown, unverified or terminated instructor
const [WEB, DATA, MOBILE, DESIGN] = [CATEGORIES[0], CATEGORIES[1], CATEGORIES[2], CATEGORIES[3]];
const BY = { instructor: INSTRUCTOR };

const COURSES_OF_NHUNG: CourseResponse[] = [
  { ...COURSE, createdAt: "2025-06-10T08:00:00Z" },
  { ...COURSES[2], createdAt: "2025-09-22T08:00:00Z", enrollmentCount: 8740 },
  { ...COURSE_PLAIN, ...BY, id: "c-ts", title: "TypeScript cho dự án lớn", category: WEB, images: [{ imageUrl: cover(4) }], rating: 4.5, ratingCount: 340, enrollmentCount: 2960, hasCertificate: true, createdAt: "2025-12-01T08:00:00Z" },
  { ...COURSE_PLAIN, ...BY, id: "c-fetest", title: "Kiểm thử frontend với Vitest và Playwright", category: WEB, images: [{ imageUrl: cover(13) }], price: 549000, rating: 4.7, ratingCount: 190, enrollmentCount: 1730, hasCertificate: true, createdAt: "2026-03-14T08:00:00Z" },
  { ...COURSE_PLAIN, ...BY, id: "c-rn", title: "React Native: một mã nguồn cho iOS và Android", category: MOBILE, images: [{ imageUrl: cover(15) }], price: 649000, discountedPrice: 459000, discountRate: 29, rating: 4.6, ratingCount: 268, enrollmentCount: 3120, duration: 980, hasCertificate: true, createdAt: "2026-01-20T08:00:00Z" },
  { ...COURSE_PLAIN, ...BY, id: "c-expo", title: "Expo và EAS: phát hành ứng dụng di động lên cửa hàng", category: MOBILE, images: [{ imageUrl: cover(16) }], price: 399000, rating: 4.4, ratingCount: 72, enrollmentCount: 860, duration: 420, createdAt: "2026-07-05T08:00:00Z" },
  { ...COURSE_PLAIN, ...BY, id: "c-viz", title: "Trực quan hoá dữ liệu trên web với D3 và Observable Plot", category: DATA, images: [{ imageUrl: cover(17) }], price: 499000, rating: 4.8, ratingCount: 115, enrollmentCount: 1240, duration: 640, createdAt: "2026-05-18T08:00:00Z" },
  { ...COURSE_PLAIN, ...BY, id: "c-ds", title: "Design system cho lập trình viên frontend: token, component và tài liệu", category: DESIGN, images: [{ imageUrl: cover(18) }], price: 0, rating: 4.9, ratingCount: 402, enrollmentCount: 5480, duration: 210, createdAt: "2026-09-28T08:00:00Z" },
];

const BIO_NHUNG = [
  "Mình là Hồng Nhung, kỹ sư phần mềm với hơn mười năm làm sản phẩm web và di động. Mình bắt đầu ở một công ty thương mại điện tử tại Hà Nội, rồi chuyển sang Singapore làm trưởng nhóm frontend cho một nền tảng thanh toán phục vụ hơn ba triệu người dùng mỗi tháng.",
  "Phần lớn thời gian ở đó mình làm ba việc: dựng kiến trúc frontend cho các đội cùng làm trên một mã nguồn, viết bộ component dùng chung, và hướng dẫn các bạn mới vào nghề. Chính việc hướng dẫn ấy làm mình nhận ra người học không thiếu tài liệu, mà thiếu một lộ trình đi từ ví dụ nhỏ đến một sản phẩm chạy thật.",
  "Vì vậy mọi khoá học của mình đều xoay quanh một ứng dụng hoàn chỉnh. Mỗi chương kết thúc bằng một tính năng chạy được, có kiểm thử, có triển khai. Bạn sẽ thấy cả những quyết định mình từng làm sai và cách sửa chúng, vì đó mới là phần khó học nhất khi tự mày mò.",
  "Ngoài React và TypeScript, mình dạy React Native cho các bạn muốn làm thêm ứng dụng di động, và một khoá miễn phí về design system vì tin rằng lập trình viên hiểu thiết kế sẽ làm việc với đội thiết kế dễ hơn rất nhiều.",
  "Ngoài giờ dạy, mình viết blog về hiệu năng web, thỉnh thoảng nói chuyện ở các meetup frontend tại Hà Nội, và trả lời câu hỏi trong phần thảo luận của từng khoá, thường trong vòng một ngày.",
].join("\n\n");

/** Figures summed the way the server sums them (InstructorPublicResponse.java): enrollments per course, rating weighted by count. */
function profileOf(base: Pick<InstructorPublicResponse, "id" | "name" | "avatarUrl" | "bio" | "joinedAt">, courses: CourseResponse[]): InstructorPublicResponse {
  const ratingCount = courses.reduce((sum, c) => sum + (c.ratingCount ?? 0), 0);
  const weighted = courses.reduce((sum, c) => sum + (c.rating ?? 0) * (c.ratingCount ?? 0), 0);
  const categories = [WEB, MOBILE, DATA, DESIGN]
    .map((cat) => ({ id: cat.id!, name: cat.name!, courseCount: courses.filter((c) => c.category?.id === cat.id).length }))
    .filter((cat) => cat.courseCount > 0);
  return {
    ...base,
    publishedCourseCount: courses.length,
    enrollmentCount: courses.reduce((sum, c) => sum + (c.enrollmentCount ?? 0), 0),
    ratingAverage: ratingCount ? Math.round((weighted / ratingCount) * 10) / 10 : null,
    ratingCount,
    categories,
  };
}

export const INSTRUCTOR_RICH = profileOf({ id: INSTRUCTOR.id, name: INSTRUCTOR.name, avatarUrl: INSTRUCTOR.avatarUrl, bio: BIO_NHUNG, joinedAt: "2025-03-12" }, COURSES_OF_NHUNG);

/** Verified, but nothing published yet: the page's empty state. */
export const INSTRUCTOR_NEW = profileOf({ id: "ins-new", name: "Võ Thanh Tâm", avatarUrl: null, bio: "Kỹ sư dữ liệu, đang chuẩn bị khoá đầu tiên về SQL nâng cao và tối ưu truy vấn cho hệ thống báo cáo.", joinedAt: "2026-10-02" }, []);

const PROFILES = [INSTRUCTOR_RICH, INSTRUCTOR_NEW];

/** `{"enrollmentCount":"DESC"}` (catalogUrl.ts sortParam) as a comparator. */
function comparator(sort: string | null) {
  let field = "enrollmentCount";
  let desc = true;
  try {
    const [[key, dir]] = Object.entries(JSON.parse(sort ?? "{}") as Record<string, string>);
    [field, desc] = [key, dir !== "ASC"];
  } catch {
    // no sort, or not JSON: the page's default
  }
  const value = (c: CourseResponse): number => {
    if (field === "createdAt") return Date.parse(c.createdAt ?? "") || 0;
    if (field === "discountedPrice") return c.discountedPrice ?? c.price ?? 0;
    return Number(c[field as keyof CourseResponse] ?? 0);
  };
  return (a: CourseResponse, b: CourseResponse) => (desc ? value(b) - value(a) : value(a) - value(b));
}

export function instructorRoutes(ctx: FixtureContext): FixtureRoute[] {
  const catalogCourses = catalogRoutes(ctx).find((r) => r.method === "GET" && r.path === "/courses")!;
  return [
    {
      method: "GET",
      path: /^\/instructors\/([^/]+)$/,
      reply: (_req, m) => {
        const profile = PROFILES.find((p) => p.id === m![1]);
        return profile ? ok(profile) : problem(404, "Instructor not found");
      },
    },
    // the instructor's course list; any other /courses query falls through to the catalog's answer
    {
      method: "GET",
      path: "/courses",
      reply: (req, m) => {
        const id = req.query.get("instructorId");
        if (!id || !PROFILES.some((p) => p.id === id)) return catalogCourses.reply(req, m);
        const size = Number(req.query.get("size") ?? 12);
        const page = Math.max(1, Number(req.query.get("page") ?? 1));
        const categoryId = req.query.get("categoryId");
        const list = (id === INSTRUCTOR_RICH.id ? COURSES_OF_NHUNG : [])
          .filter((c) => !categoryId || c.category?.id === categoryId)
          .sort(comparator(req.query.get("sort")));
        const reply = paged(list.slice((page - 1) * size, page * size), size);
        return { body: { ...reply.body, meta: { ...reply.body.meta, page, totalElements: list.length, totalPages: Math.ceil(list.length / size) } } };
      },
    },
  ];
}

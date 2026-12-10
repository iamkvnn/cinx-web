import { CART_LINES, COURSE, COURSES, LEARNING_PATHS, MY_DOING, MY_DONE, MY_NEW, PLAN_COURSES, TODAY, WEEK, WISH_LINES, cover } from "@/dev/gallery/mocks/learner";
import type { CartItemResponse, EnrollmentResponse, LastActivity, LearningPathResponse, StudyPlan, WishlistItemResponse } from "@/shared/types";
import type { MyRecommendations } from "@/shared/types/course-recommendation";
import type { MyCourse } from "@/shared/types/my-learning";

// HTTP bodies built from the gallery's mocks, so the gallery and the previews show the same learner

export const CART_ITEMS: CartItemResponse[] = CART_LINES.map(({ course: _course, ...item }) => item);

export const WISHLIST: WishlistItemResponse[] = WISH_LINES.map(({ courseId, title, price, addedAt }) => ({ courseId, title, price, addedAt }));

export const MY_COURSES: MyCourse[] = [MY_DOING, MY_NEW, MY_DONE];

export const ENROLLMENTS: EnrollmentResponse[] = MY_COURSES.map((c, i) => ({ id: `en-${i + 1}`, courseId: c.courseId, grantedAt: c.grantedAt ?? "2026-08-01T00:00:00Z" }));

export const STUDY_PLAN: StudyPlan = {
  source: "PATH",
  minutesPerDay: 30,
  freeDays: [1, 3, 4, 5, 6],
  today: TODAY,
  startDate: "2026-08-01",
  finishDate: "2026-12-20",
  baselineFinishDate: "2026-12-18",
  lateDays: 2,
  missedDaysLastWeek: 1,
  remainingLessons: 46,
  remainingMinutes: 690,
  pathTitle: LEARNING_PATHS[0].title,
  courses: PLAN_COURSES.map((c, i) => ({ courseId: c.id, title: c.title, thumbnailUrl: cover(3 + i), completedItems: [10, 0, 0][i], totalItems: [24, 18, 30][i] })),
  week: { from: WEEK[0].date, to: WEEK[6].date, days: WEEK },
};

export const LAST_ACTIVITY: LastActivity = {
  courseId: COURSE.id!,
  courseTitle: COURSE.title,
  lessonId: "l5",
  lessonTitle: "Route, layout và loader",
  sectionTitle: "Chương 2 · Định tuyến",
  lessonType: "VIDEO",
  positionSeconds: 312,
  remainingMinutes: 9,
  lastActivityAt: "2026-10-13T20:15:00Z",
};

export const ACTIVE_PATH: LearningPathResponse = LEARNING_PATHS[0];

export const RECOMMENDATIONS: MyRecommendations = {
  userId: "u-learner",
  recommendationId: "rec-1",
  rankerVersion: "preview",
  recommendations: COURSES.slice(1, 5).map((c, i) => ({
    courseId: c.id!,
    rank: i + 1,
    reasonCode: i === 0 ? "SIMILAR_TO_ENROLLED" : "MATCHES_CATEGORY",
    source: "preview",
    scoreBand: "HIGH",
    recommendationId: "rec-1",
    rankerVersion: "preview",
    basedOnCourseId: i === 0 ? COURSE.id : undefined,
    course: {
      title: c.title!,
      categoryId: c.category?.id ?? null,
      categoryName: c.category?.name ?? null,
      instructorId: c.instructor?.id ?? null,
      instructorName: c.instructor?.name ?? null,
      imageUrls: (c.images ?? []).map((img) => img.imageUrl!).filter(Boolean),
      price: c.price ?? null,
      discountedPrice: c.discountedPrice ?? null,
      rating: c.rating ?? null,
      enrollmentCount: c.enrollmentCount ?? null,
      hasCertificate: true,
      isInSubscription: false,
    },
  })),
};

/** About six months of daily study seconds ending today, for the achievements heatmap; seeded so every load looks the same. */
export function activityHistory(days = 190, end = new Date()): { date: string; seconds: number }[] {
  let seed = 7;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out: { date: string; seconds: number }[] = [];
  for (let i = days; i >= 1; i--) {
    const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i, 12);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const roll = next();
    // weekdays are busier; a streak of quiet days now and then
    const quiet = roll < (weekend ? 0.5 : 0.22) || (i > 60 && i < 75 && roll < 0.8);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({ date, seconds: quiet ? 0 : Math.round((8 + next() * 70) * 60) });
  }
  return out;
}

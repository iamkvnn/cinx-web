import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { CertificateApi, LearningPathApi, MyCoursesApi, StreakApi } from "@/shared/api/endpoints/learning-api";
import { localeOf } from "@/shared/i18n";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { toApiError } from "@/shared/api/errors";
import type { CourseLinkState } from "@/shared/lib/course-link";
import { useToastStore } from "@/shared/stores/toast-store";
import type { MyCourse } from "@/shared/types/my-learning";

// the path and streak keys are the week page's (same fetch, same 404 → null), so both pages share that cache;
// the plan has its own key because the week page keeps a 404 as an error, not as null
export const myLearningKeys = {
  courses: ["my-learning", "courses"] as const,
  summary: ["my-learning", "activity-summary"] as const,
  plan: ["my-learning", "study-plan"] as const,
  path: ["learning-paths", "active"] as const,
  streak: ["learning", "streak"] as const,
};

/** 404 is an answer here (no plan / no path), not an error. */
async function orNullOn404<T>(load: () => Promise<{ data?: T }>) {
  try {
    return (await load()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

export function useMyCourses() {
  return useQuery({
    queryKey: myLearningKeys.courses,
    queryFn: async ({ signal }) => (await MyCoursesApi.list({ signal })).data ?? [],
    staleTime: 30_000,
  });
}

export function useActivitySummary() {
  return useQuery({
    queryKey: myLearningKeys.summary,
    queryFn: async ({ signal }) => (await StudyPlanApi.activitySummary({ signal })).data ?? null,
    retry: false,
    staleTime: 60_000,
  });
}

export function useWeekPlan() {
  return useQuery({
    queryKey: myLearningKeys.plan,
    queryFn: ({ signal }) => orNullOn404(() => StudyPlanApi.get(undefined, { signal })),
    retry: false,
  });
}

export function useActivePath() {
  return useQuery({
    queryKey: myLearningKeys.path,
    queryFn: () => orNullOn404(() => LearningPathApi.getActiveLearningPath()),
    retry: false,
  });
}

export function useStreak() {
  return useQuery({
    queryKey: myLearningKeys.streak,
    queryFn: async () => (await StreakApi.getMyStreak()).data ?? null,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/** "Gửi lại" on a refused certificate: re-apply, then refresh the list so the row turns pending. */
export function useReapplyCertificate() {
  const { t } = useTranslation("myLearning");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function reapply(courseId: string) {
    setBusyId(courseId);
    try {
      await CertificateApi.applyForCertificate(courseId);
      addToast(t("toast.reapplied"), "success");
    } catch (error) {
      const code = toApiError(error)?.code;
      if (code === "COURSE_NOT_COMPLETED") addToast(t("toast.notCompleted"), "error");
      else if (code !== "CERTIFICATE_ALREADY_APPLIED") addToast(t("toast.reapplyFailed"), "error");
    } finally {
      setBusyId(null);
      await queryClient.invalidateQueries({ queryKey: myLearningKeys.courses });
    }
  }

  return { reapply, busyId };
}

// ------------------------------------------------------------------ derivations

export type CourseState = "doing" | "new" | "done";
export type LibraryTab = "all" | CourseState | "certificates";
export type LibrarySort = "recent" | "granted" | "title";

export function stateOf(course: MyCourse): CourseState {
  if (course.completed) return "done";
  return course.completedItems === 0 && !course.lastActivityAt ? "new" : "doing";
}

export function percentOf(course: MyCourse) {
  if (course.completed) return 100;
  return course.totalItems > 0 ? Math.min(100, Math.round((course.completedItems / course.totalItems) * 100)) : 0;
}

/** Topic colour: a fixed palette picked by category id, so a category keeps its colour everywhere. */
const TINTS = ["#4338ca", "#0284c7", "#0d9488", "#d97706", "#be185d", "#7c3aed"];
export function tintOf(course: MyCourse) {
  const key = course.category?.id ?? course.courseId;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + (key.codePointAt(i) ?? 0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

export type HeroPick = { course: MyCourse; mode: "resume" | "start" } | { course?: undefined; mode: "allDone" };

/** The band's course: the latest one in progress, else the newest not started, else "all done". */
export function pickHero(courses: MyCourse[]): HeroPick {
  const doing = courses.find((c) => stateOf(c) === "doing");
  if (doing) return { course: doing, mode: "resume" };
  const fresh = [...courses].filter((c) => stateOf(c) === "new").sort((a, b) => (b.grantedAt ?? "").localeCompare(a.grantedAt ?? ""))[0];
  if (fresh) return { course: fresh, mode: "start" };
  return { mode: "allDone" };
}

export function sortCourses(courses: MyCourse[], sort: LibrarySort, locale: string) {
  const list = [...courses];
  if (sort === "title") return list.sort((a, b) => a.title.localeCompare(b.title, locale));
  if (sort === "granted") return list.sort((a, b) => (b.grantedAt ?? "").localeCompare(a.grantedAt ?? ""));
  return list; // the API already orders by last activity, then purchase
}

export function matches(course: MyCourse, query: string) {
  const q = query.trim().toLocaleLowerCase();
  return !q || course.title.toLocaleLowerCase().includes(q);
}

/** The unfinished course with a certificate that is closest to qualifying. */
export function nextCertificate(courses: MyCourse[]) {
  return courses
    .filter((c) => c.hasCertificate && !c.completed && !c.certificate)
    .sort((a, b) => percentOf(b) - percentOf(a))[0];
}

/** "Chặng N · path" for courses of the learner's active path, by the path's course order. */
export function pathSteps(path: { title?: string; items?: { courseId?: string; orderIndex?: number }[] } | null | undefined) {
  const steps = new Map<string, { step: number; title: string }>();
  if (!path?.title || !path.items) return steps;
  const ordered = [...path.items].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  for (const item of ordered) {
    if (item.courseId && !steps.has(item.courseId)) steps.set(item.courseId, { step: steps.size + 1, title: path.title });
  }
  return steps;
}

/** A short, stable code shown on the paper; derived from the request id (no stored code yet). */
export function verificationCode(requestId: string) {
  return `CX-${requestId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;
}

export function playerHref(course: MyCourse) {
  return course.next ? `/learning/${course.courseId}?lessonId=${encodeURIComponent(course.next.lessonId)}` : `/learning/${course.courseId}`;
}

export function courseState(course: MyCourse): CourseLinkState | undefined {
  return course.category ? { categoryId: course.category.id, categoryName: course.category.name } : undefined;
}

/** Days between an ISO timestamp and now, by calendar day in the browser's zone. */
export function daysAgo(iso: string, now = new Date()) {
  const then = new Date(iso);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(0, Math.round((start(now) - start(then)) / 86_400_000));
}

/** "Hôm nay" · "Hôm qua" · "3 ngày trước" · "2 tuần trước" · "4 tháng trước". */
export function whenLabel(iso: string, t: TFunction<"myLearning">) {
  const n = daysAgo(iso);
  if (n === 0) return t("when.today");
  if (n === 1) return t("when.yesterday");
  if (n < 14) return t("when.days", { n });
  if (n < 60) return t("when.weeks", { n: Math.floor(n / 7) });
  return t("when.months", { n: Math.floor(n / 30) });
}

/** The finish date of a completed course: its certificate approval, else the last activity. */
export function finishedOn(course: MyCourse) {
  const iso = course.certificate?.approvedAt ?? course.lastActivityAt ?? course.grantedAt;
  return iso ? dayMonth(iso) : "";
}

/** One decimal in the reader's locale: "8,8" in Vietnamese. */
export function round1(value: number) {
  return (Math.round(value * 10) / 10).toLocaleString(localeOf());
}

export function mmss(seconds: number) {
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export function dayMonth(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function fullDate(iso: string) {
  const d = new Date(iso);
  return `${dayMonth(iso)}/${d.getFullYear()}`;
}

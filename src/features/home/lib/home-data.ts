import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import type { LearningPathResponse, StudyPlan } from "@/shared/types";
import type { MyCourse } from "@/shared/types/my-learning";

export type HomeLight = "dawn" | "day" | "golden" | "dusk" | "night";
export type HomeGreeting = "night" | "dawn" | "day" | "noon" | "golden" | "dusk";

/** The landing's five lights by the clock, without its sun maths: the home only needs the right still. */
export function skyAt(hour: number): { light: HomeLight; greeting: HomeGreeting } {
  if (hour < 5 || hour >= 19) return { light: "night", greeting: "night" };
  if (hour < 6) return { light: "dawn", greeting: "dawn" };
  if (hour < 11) return { light: "day", greeting: "day" };
  if (hour < 15.5) return { light: "day", greeting: "noon" };
  if (hour < 17.5) return { light: "golden", greeting: "golden" };
  return { light: "dusk", greeting: "dusk" };
}

/** The visitor's clock, refreshed each minute; dev builds take ?t=<hour> as the landing does. */
export function useSky() {
  const read = () => {
    const now = new Date();
    const pinned = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get("t")) : Number.NaN;
    const hour = Number.isFinite(pinned) && pinned > 0 ? pinned : now.getHours() + now.getMinutes() / 60;
    const h = Math.floor(hour), m = Math.floor((hour - h) * 60);
    return { ...skyAt(hour), time: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
  };
  const [sky, setSky] = useState(read);
  useEffect(() => {
    const timer = window.setInterval(() => setSky(read()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return sky;
}

/** A catalog shelf: the newest courses, eight of them. */
export function useNewCourses() {
  return useQuery({
    queryKey: ["home", "shelf", "new"],
    queryFn: async ({ signal }) => (await CourseApi.getAllCourses({ page: 1, size: 8, sort: JSON.stringify({ createdAt: "DESC" }) }, { signal })).data ?? [],
    staleTime: 5 * 60_000,
  });
}

export function todayOf(plan: StudyPlan | null | undefined) {
  return plan?.week.days.find((day) => day.date === plan.today);
}

/** Minutes the plan gives this week: its free days that are not days off. */
export function weekGoal(plan: StudyPlan | null | undefined) {
  return plan ? plan.week.days.reduce((sum, d) => sum + (d.free && !d.dayOff ? d.capacityMinutes ?? 0 : 0), 0) : null;
}

export interface PathStop {
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  done: number;
  total: number;
  state: "done" | "current" | "next";
  phase: string | null;
}

/** The path's courses in order, each with its lessons done; titles come from the path, else the learner's courses. */
export function pathStops(path: LearningPathResponse | null | undefined, courses: MyCourse[], plan: StudyPlan | null | undefined): PathStop[] {
  if (!path?.items?.length) return [];
  const mine = new Map(courses.map((c) => [c.courseId, c]));
  const planned = new Map((plan?.courses ?? []).map((c) => [c.courseId, c]));
  const stops = new Map<string, PathStop>();
  for (const item of [...path.items].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))) {
    if (!item.courseId) continue;
    const stop = stops.get(item.courseId) ?? {
      courseId: item.courseId,
      title: item.courseTitle ?? mine.get(item.courseId)?.title ?? planned.get(item.courseId)?.title ?? "",
      thumbnailUrl: item.courseThumbnailUrl ?? mine.get(item.courseId)?.thumbnailUrl ?? planned.get(item.courseId)?.thumbnailUrl ?? null,
      done: 0,
      total: 0,
      state: "next" as const,
      phase: item.phase ?? null,
    };
    stop.total += 1;
    if (item.isCompleted) stop.done += 1;
    stops.set(item.courseId, stop);
  }
  const list = [...stops.values()];
  let current = false;
  for (const stop of list) {
    if (stop.total > 0 && stop.done >= stop.total) stop.state = "done";
    else if (!current) { stop.state = "current"; current = true; }
  }
  return list;
}

/** "Chặng n/m" as the path page counts it: runs of one named phase, else runs of one course; n is the first run not finished. */
export function pathStep(path: LearningPathResponse): { n: number; total: number } {
  const items = [...(path.items ?? [])].filter((i) => i.courseId && i.lessonId).sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  const byPhase = items.length > 0 && items.every((i) => i.phase);
  const runs: boolean[] = [];
  let last: string | undefined;
  for (const item of items) {
    const key = byPhase ? item.phase! : item.courseId!;
    if (key !== last) { runs.push(true); last = key; }
    if (!item.isCompleted) runs[runs.length - 1] = false;
  }
  const at = runs.findIndex((done) => !done);
  return { n: at < 0 ? runs.length : at + 1, total: runs.length };
}

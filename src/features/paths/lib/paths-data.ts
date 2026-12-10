import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import type { AgentSessionSummary, LearningPathItemResponse, LearningPathResponse } from "@/shared/types";
import type { StudyPlan } from "@/shared/types/study-plan";
import { localeOf } from "@/shared/i18n";

// the active key is the week page's and "Học tập của tôi"'s: any change here refreshes them too
export const pathsKeys = {
  all: ["learning-paths"] as const,
  list: ["learning-paths", "list"] as const,
  one: (id: string) => ["learning-paths", "one", id] as const,
  active: ["learning-paths", "active"] as const,
  featured: ["featured-paths"] as const,
};

export function usePaths() {
  return useQuery({
    queryKey: pathsKeys.list,
    queryFn: async () => (await LearningPathApi.getLearningPaths()).data ?? [],
    staleTime: 15_000,
  });
}

/** Covers for the panel's mini 3D covers: one batched course lookup for every path and draft listed. */
export function useCourseCovers(courseIds: string[]) {
  const ids = [...new Set(courseIds)].sort((a, b) => a.localeCompare(b));
  return useQuery({
    queryKey: ["learning-paths", "covers", ids.join(",")],
    queryFn: async () => {
      const courses = await fetchCoursesById(ids);
      return new Map([...courses].map(([id, course]) => [id, { title: course.title ?? "", cover: course.images?.[0]?.imageUrl ?? null }]));
    },
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
  });
}

/** One path with its lessons enriched; 404 is null (someone else's id, or deleted). */
export function usePath(id: string | null) {
  return useQuery({
    queryKey: pathsKeys.one(id ?? ""),
    queryFn: async () => {
      try {
        return (await LearningPathApi.getLearningPath(id!)).data ?? null;
      } catch (error) {
        if (toApiError(error)?.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(id),
    retry: false,
  });
}

export function useFeaturedPaths() {
  return useQuery({
    queryKey: pathsKeys.featured,
    queryFn: async () => (await FeaturedApi.getFeaturedPaths()).data ?? [],
    staleTime: 5 * 60_000,
  });
}

/** Everything a path change can show up in: the list, that path, the week, "Học tập của tôi", the drafts, the cart. */
export function useInvalidatePaths() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: pathsKeys.all }),
      // drafts are assistant pending actions now (assistant-draft.ts)
      queryClient.invalidateQueries({ queryKey: ["assistant"] }),
      queryClient.invalidateQueries({ queryKey: ["my-learning"] }),
      queryClient.invalidateQueries({ queryKey: ["week"] }),
      queryClient.invalidateQueries({ queryKey: ["cart"] }),
    ]);
}

// ----------------------------------------------------------------- selection

export type Selection = { kind: "path"; id: string } | { kind: "draft"; id: string } | null;

/** The URL choice, else the current path, else the newest draft, else the newest finished path. */
export function resolveSelection(params: URLSearchParams, paths: LearningPathResponse[], drafts: AgentSessionSummary[]): Selection {
  const path = params.get("path");
  if (path) return { kind: "path", id: path };
  const draft = params.get("draft");
  if (draft) return { kind: "draft", id: draft };
  const current = paths.find((p) => p.status === "ACTIVE" || p.status === "PENDING_PAYMENT");
  if (current?.id) return { kind: "path", id: current.id };
  if (drafts[0]) return { kind: "draft", id: drafts[0].id };
  const done = paths.find((p) => p.id);
  return done?.id ? { kind: "path", id: done.id } : null;
}

// ----------------------------------------------------------------- stages

export interface StageLesson {
  courseId: string;
  lessonId: string;
  title: string;
  type: LearningPathItemResponse["lessonType"];
  minutes: number;
  done: boolean;
}

export interface Stage {
  courseId: string;
  courseTitle: string;
  cover: string | null;
  entitled: boolean;
  lessons: StageLesson[];
}


export interface Phase {
  name: string;
  cover: string | null;
  lessons: { lessonId: string; done: boolean }[];
}

/** Runs of consecutive items with the same phase, in path order; null when any item has no phase. */
export function phasesOf(items: LearningPathItemResponse[] | undefined): Phase[] | null {
  const sorted = [...(items ?? [])].filter((i) => i.courseId && i.lessonId).sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  if (!sorted.length || sorted.some((i) => !i.phase)) return null;
  const phases: Phase[] = [];
  for (const item of sorted) {
    let phase = phases[phases.length - 1];
    if (!phase || phase.name !== item.phase) {
      phase = { name: item.phase!, cover: item.courseThumbnailUrl ?? null, lessons: [] };
      phases.push(phase);
    }
    phase.lessons.push({ lessonId: item.lessonId!, done: Boolean(item.isCompleted) });
  }
  return phases;
}

/** A stage is a run of consecutive lessons of one course, in path order. */
export function stagesOf(items: LearningPathItemResponse[] | undefined, untitled: string): Stage[] {
  const stages: Stage[] = [];
  for (const item of [...(items ?? [])].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))) {
    if (!item.courseId || !item.lessonId) continue;
    let stage = stages[stages.length - 1];
    if (!stage || stage.courseId !== item.courseId) {
      stage = { courseId: item.courseId, courseTitle: item.courseTitle ?? untitled, cover: item.courseThumbnailUrl ?? null, entitled: item.entitled !== false, lessons: [] };
      stages.push(stage);
    }
    stage.lessons.push({
      courseId: item.courseId,
      lessonId: item.lessonId,
      title: item.lessonTitle ?? untitled,
      type: item.lessonType ?? null,
      minutes: item.durationMinutes ?? 10,
      done: Boolean(item.isCompleted),
    });
  }
  return stages;
}

/** The first lesson not done in an owned stage, with its stage number. */
export function nextLesson(stages: Stage[]): { stage: number; lesson: StageLesson; course: string } | null {
  for (let i = 0; i < stages.length; i++) {
    if (!stages[i].entitled) continue;
    const lesson = stages[i].lessons.find((l) => !l.done);
    if (lesson) return { stage: i, lesson, course: stages[i].courseTitle };
  }
  return null;
}

export const minutesOf = (stages: Stage[], onlyLeft = false) =>
  stages.reduce((sum, s) => sum + s.lessons.reduce((m, l) => m + (onlyLeft && l.done ? 0 : l.minutes), 0), 0);

// ----------------------------------------------------------------- scene mode, dates

export type SceneMode = "active" | "pending" | "created" | "completed" | "dropped" | "draft" | "empty" | "loading";

export function sceneModeOf(path: LearningPathResponse, justCreated: boolean): SceneMode {
  if (path.status === "PENDING_PAYMENT") return "pending";
  if (path.status === "COMPLETED") return "completed";
  if (path.status === "DROPPED") return "dropped";
  return justCreated ? "created" : "active";
}

const DAY = 86_400_000;

/** Server dates are UTC without an offset. */
export function parseServerDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(/(?:[zZ]|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function shortDate(date: Date | null, language: string) {
  return date ? new Intl.DateTimeFormat(localeOf(language), { day: "2-digit", month: "2-digit" }).format(date) : null;
}

/** "Tuần 3/4": weeks since the path was created, against the plan's finish date. Null without both. */
export function weekOf(path: LearningPathResponse, plan: StudyPlan | null | undefined): { week: number; weeks: number } | null {
  const created = parseServerDate(path.createdAt);
  const finish = plan?.source === "PATH" && plan.finishDate ? new Date(`${plan.finishDate}T00:00:00`) : null;
  if (!created || !finish) return null;
  const weeks = Math.max(1, Math.ceil((finish.getTime() - created.getTime()) / (7 * DAY)));
  const week = Math.min(weeks, Math.max(1, Math.floor((Date.now() - created.getTime()) / (7 * DAY)) + 1));
  return { week, weeks };
}

/** "3 ngày trước", "Hôm qua", "Tuần trước", else the date. */
export function relativeWhen(value: string | null | undefined, t: TFunction, language: string) {
  const date = parseServerDate(value);
  if (!date) return "";
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return t("time.justNow");
  if (diff < 3_600_000) return t("time.minutes", { count: Math.round(diff / 60_000) });
  if (diff < DAY) return t("time.hours", { count: Math.round(diff / 3_600_000) });
  if (diff < 2 * DAY) return t("time.yesterday");
  if (diff < 7 * DAY) return t("time.days", { count: Math.floor(diff / DAY) });
  if (diff < 14 * DAY) return t("time.weeks");
  return shortDate(date, language) ?? "";
}

/** Course ids of a path's stages, for the mini 3D cover. */
export const coverCourseIds = (items: { courseId?: string }[] | undefined) =>
  [...new Set((items ?? []).map((i) => i.courseId).filter(Boolean) as string[])].slice(0, 3);

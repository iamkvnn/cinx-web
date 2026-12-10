import type { LucideIcon } from "lucide-react";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";
import type { CourseCurriculumResponse, EditorLessonType } from "@/shared/types";

/** The three course-level pages of the tree's "Khoá" group. */
export type EditorPageKey = "info" | "intro" | "price";
export const EDITOR_PAGES: EditorPageKey[] = ["info", "intro", "price"];

/** What the centre shows: a course page, a lesson (and the second a review note points at), or nothing yet. */
export type Selection =
  | { kind: "page"; page: EditorPageKey }
  | { kind: "lesson"; lessonId: string; second: number | null }
  | null;

/** The Studio shows a lesson kind with the icon the learner sees. */
export const TYPE_ICON: Record<EditorLessonType, LucideIcon> = LESSON_KIND_ICON;

/** A lesson of the curriculum with the place it sits in; `id` is the stableId every lesson endpoint takes. */
export interface FlatLesson {
  id: string;
  title: string;
  type: EditorLessonType;
  sectionId: string;
  sectionTitle: string;
  isPreview: boolean;
  prerequisiteIds: string[];
  /** minutes, as the lesson stores it (a video's real length comes from its VideoLesson) */
  duration: number;
  /** a video's length as the curriculum reports it; null when it has no file or the length is unknown */
  videoSeconds?: number | null;
}

export function flattenLessons(curriculum: CourseCurriculumResponse | undefined): FlatLesson[] {
  const out: FlatLesson[] = [];
  for (const section of curriculum?.sections ?? []) {
    for (const lesson of section.lessons ?? []) {
      if (!lesson.id || !section.id) continue;
      out.push({
        id: lesson.id,
        title: lesson.title ?? "",
        type: lesson.lessonType ?? "VIDEO",
        sectionId: section.id,
        sectionTitle: section.title ?? "",
        isPreview: Boolean(lesson.isPreview),
        prerequisiteIds: lesson.prerequisiteIds ?? [],
        duration: lesson.duration ?? 0,
        videoSeconds: lesson.videoDurationSeconds ?? null,
      });
    }
  }
  return out;
}

/** ?page=info|intro|price or ?lesson=<stableId>&t=<second> (the old ?lesson=first is resolved by the page). */
export function parseSelection(params: URLSearchParams): Selection {
  const lesson = params.get("lesson");
  if (lesson) {
    const second = Number(params.get("t"));
    return { kind: "lesson", lessonId: lesson, second: params.get("t") !== null && Number.isFinite(second) && second >= 0 ? Math.floor(second) : null };
  }
  const page = params.get("page");
  if (page === "info" || page === "intro" || page === "price") return { kind: "page", page };
  return null;
}

export function selectionQuery(selection: Selection): string {
  if (!selection) return "";
  if (selection.kind === "page") return `?page=${selection.page}`;
  return `?lesson=${encodeURIComponent(selection.lessonId)}${selection.second !== null ? `&t=${selection.second}` : ""}`;
}

export function editorPath(courseId: string, selection: Selection = null) {
  return `/instructor/courses/${courseId}/edit${selectionQuery(selection)}`;
}

/** Course minutes: video seconds summed then rounded up, plus other lessons' minutes; a missing video counts as 0. */
export function computeDurationMinutes(lessons: FlatLesson[], seconds: Map<string, number>) {
  let videoSeconds = 0;
  let other = 0;
  for (const lesson of lessons) {
    if (lesson.type === "VIDEO") videoSeconds += seconds.get(lesson.id) ?? 0;
    else other += lesson.duration;
  }
  return Math.ceil(videoSeconds / 60) + other;
}

/** Lessons the server says still have no content, as a set of stable ids. */
export function missingIds(readiness: { problems: { code: string; lessonId?: string }[] } | null | undefined) {
  return new Set((readiness?.problems ?? []).flatMap((p) => (p.code === "LESSON_EMPTY" && p.lessonId ? [p.lessonId] : [])));
}

/** The empty lesson before or after `currentId` in curriculum order; forward wraps, the lesson itself is skipped. */
export function neighbourMissing(lessons: FlatLesson[], missing: Set<string>, currentId: string | null, dir: 1 | -1): FlatLesson | undefined {
  const at = lessons.findIndex((l) => l.id === currentId);
  const empty = lessons.filter((l) => missing.has(l.id) && l.id !== currentId);
  if (dir > 0) return lessons.slice(at + 1).find((l) => missing.has(l.id)) ?? empty[0];
  return lessons.slice(0, Math.max(0, at)).reverse().find((l) => missing.has(l.id));
}

/** The storage key of an uploaded file, from the CDN URL the API returns (cdnUrl + "/" + fileKey). */
export function keyFromUrl(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
  } catch {
    return url;
  }
}

/** Case- and accent-insensitive matching for the tree filter and the palette. */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").replaceAll("Đ", "D").toLowerCase();

/** Reads the video's length in seconds from the file itself (0 when the browser cannot tell). */
export function readVideoSeconds(file: File): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const finish = (value: number) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => finish(Number.isFinite(video.duration) ? Math.round(video.duration) : 0);
    video.onerror = () => finish(0);
    video.src = url;
  });
}

export function fileTitle(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || name;
}

import type { TFunction } from "i18next";
import type { CourseCurriculumResponse, CourseResponse, LessonResponse } from "@/shared/types";

import type { LessonKind } from "@/shared/lib/lesson-kinds";

export type { LessonKind };

/** One published lesson, flattened out of the curriculum with its place in it. */
export interface JourneyLesson {
  id: string;
  title: string;
  kind: LessonKind;
  /** null when neither the video length nor the lesson's own duration is known */
  minutes: number | null;
  preview: boolean;
  chapter: number;
  chapterTitle: string;
  /** 1-based position inside its chapter */
  index: number;
}

export interface JourneyChapter {
  id: string;
  title: string;
  lessons: JourneyLesson[];
}

/** Video lessons: the real length. Otherwise `duration`, read as minutes (the unit formatDuration assumes). */
export function lessonMinutes(lesson: LessonResponse): number | null {
  if (lesson.videoDurationSeconds && lesson.videoDurationSeconds > 0) return Math.max(1, Math.ceil(lesson.videoDurationSeconds / 60));
  if (lesson.duration && lesson.duration > 0) return Math.round(lesson.duration);
  return null;
}

export function chaptersOf(curriculum?: CourseCurriculumResponse | null): JourneyChapter[] {
  return (curriculum?.sections ?? []).map((section, c) => ({
    id: section.id ?? String(c),
    title: section.title ?? "",
    lessons: (section.lessons ?? [])
      .filter((lesson): lesson is LessonResponse & { id: string } => Boolean(lesson.id))
      .map((lesson, i) => ({
        id: lesson.id,
        title: lesson.title ?? "",
        kind: lesson.lessonType ?? "VIDEO",
        minutes: lessonMinutes(lesson),
        preview: Boolean(lesson.isPreview),
        chapter: c + 1,
        chapterTitle: section.title ?? "",
        index: i + 1,
      })),
  }));
}

export const sumMinutes = (lessons: JourneyLesson[]) => lessons.reduce((sum, l) => sum + (l.minutes ?? 0), 0);

/** Minutes for the meta row and the bar: the curriculum's known minutes, else the course's own duration (minutes). */
export function courseMinutes(course: CourseResponse, lessons: JourneyLesson[]) {
  return sumMinutes(lessons) || course.duration || 0;
}

/** "45 phút" under an hour, else rounded hours ("5 giờ"); empty when the length is unknown. */
export function durationLabel(t: TFunction<"course">, minutes: number) {
  if (minutes <= 0) return "";
  return minutes < 60 ? t("journey.minutes", { m: minutes }) : t("journey.hours", { h: Math.round(minutes / 60) });
}

/** 125 → "02:05" */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** One chapter's lesson kinds and length, e.g. "4 video · 1 quiz · 1 giờ 57 phút". */
export function mixOf(t: TFunction<"course">, lessons: JourneyLesson[]) {
  const kinds: LessonKind[] = ["VIDEO", "ARTICLE", "QUIZ", "ASSIGNMENT", "LAB"];
  const parts = kinds.map((kind) => [kind, lessons.filter((l) => l.kind === kind).length] as const)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => t(`journey.mix.${kind}`, { n: count }));
  const minutes = sumMinutes(lessons);
  if (minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    parts.push(h === 0 ? t("journey.minutes", { m }) : m === 0 ? t("journey.hours", { h }) : t("journey.hoursMinutes", { h, m }));
  }
  return parts.join(" · ");
}

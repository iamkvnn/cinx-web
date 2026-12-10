import type { CourseCurriculumResponse, ReviewNote } from "@/shared/types";
import { flattenLessons, fold, type FlatLesson } from "../editor-model";

export type TreeFilterKind = "all" | "missing" | "flagged";

export interface TreeSection {
  id: string;
  title: string;
  lessons: FlatLesson[];
  /** lessons of the chapter before any filter (the count the header shows when nothing is filtered) */
  total: number;
}

interface BuildOptions {
  kind: TreeFilterKind;
  query: string;
  /** lessons the server says have no content */
  missing: Set<string>;
  /** lessons a review note points at */
  flagged: Set<string>;
  /** lessons and chapters deleted and waiting out their 8 seconds */
  hidden: Set<string>;
}

/** The chapters and lessons the tree draws now: hidden ones removed, then the chips and the text filter applied. */
export function buildSections(curriculum: CourseCurriculumResponse, options: BuildOptions): TreeSection[] {
  const needle = fold(options.query.trim());
  const all = flattenLessons(curriculum);
  const out: TreeSection[] = [];
  for (const section of curriculum.sections ?? []) {
    if (!section.id || options.hidden.has(section.id)) continue;
    const own = all.filter((l) => l.sectionId === section.id && !options.hidden.has(l.id));
    const lessons = own.filter((l) => {
      if (options.kind === "missing" && !options.missing.has(l.id)) return false;
      if (options.kind === "flagged" && !options.flagged.has(l.id)) return false;
      return !needle || fold(l.title).includes(needle);
    });
    const filtering = options.kind !== "all" || needle !== "";
    if (filtering && lessons.length === 0) continue;
    out.push({ id: section.id, title: section.title ?? "", lessons, total: own.length });
  }
  return out;
}

/** Lessons of the tree in the order they are drawn, for ↑/↓ and the "next lesson" footer. */
export const orderedLessons = (sections: TreeSection[]) => sections.flatMap((s) => s.lessons);

export function flaggedLessonIds(notes: ReviewNote[]) {
  return new Set(notes.flatMap((n) => (n.target === "LESSON" && n.lessonId ? [n.lessonId] : [])));
}

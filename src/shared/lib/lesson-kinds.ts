import { CirclePlay, ClipboardList, FileText, ListChecks, SquareCode, type LucideIcon } from "lucide-react";

export type LessonKind = "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";

export const LESSON_KINDS: LessonKind[] = ["VIDEO", "ARTICLE", "QUIZ", "ASSIGNMENT", "LAB"];

/** The icon of each lesson kind, the same on every screen, learner and Studio alike. */
export const LESSON_KIND_ICON: Record<LessonKind, LucideIcon> = {
  VIDEO: CirclePlay,
  ARTICLE: FileText,
  QUIZ: ListChecks,
  ASSIGNMENT: ClipboardList,
  LAB: SquareCode,
};

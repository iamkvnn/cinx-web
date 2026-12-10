import type { FlatLesson } from "../editor-model";

/** The kind tile: each lesson kind keeps one tint across the tree, the workbench and the lesson's main card. */
export const KIND_TINT: Record<FlatLesson["type"], string> = {
  VIDEO: "bg-brand-subtle text-brand",
  ARTICLE: "bg-ai-subtle text-ai",
  QUIZ: "bg-pop-subtle text-fg",
  ASSIGNMENT: "bg-warn-subtle text-warn-strong",
  LAB: "bg-ok-subtle text-ok-strong",
};

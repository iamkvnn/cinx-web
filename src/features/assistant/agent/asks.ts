import type { AssistantPlacement, TutorMode } from "@/shared/types";

export interface QuickAsk {
  key: string;
  /** The capability that answers it; the ask is hidden when the page does not offer it. */
  capability: string;
  /** A tutor mode the ask switches on; it stays on for the next messages until cleared. */
  mode?: TutorMode;
}

const LEARNER: QuickAsk[] = [
  { key: "today", capability: "learner.progress_coach" },
  { key: "findCourse", capability: "learner.course_search" },
  { key: "plan", capability: "learner.learning_path" },
];

const BY_PLACEMENT: Partial<Record<AssistantPlacement, QuickAsk[]>> = {
  lesson_player: [
    { key: "summary", capability: "learner.lesson_tutor" },
    { key: "explain", capability: "learner.lesson_tutor", mode: "EXPLAIN" },
    { key: "hint", capability: "learner.lesson_tutor", mode: "GIVE_HINT" },
    { key: "quiz", capability: "learner.lesson_tutor", mode: "CHECK_UNDERSTANDING" },
  ],
  lab_player: [
    { key: "labError", capability: "learner.lab_tutor", mode: "EXPLAIN" },
    { key: "labConcept", capability: "learner.lab_tutor" },
    { key: "labReview", capability: "learner.lab_tutor" },
  ],
  instructor_studio: [{ key: "classOverview", capability: "instructor.class_insights" }],
  instructor_course: [
    { key: "draftSummary", capability: "instructor.course_author" },
    { key: "draftOutline", capability: "instructor.course_author" },
    { key: "dropOff", capability: "instructor.class_insights" },
    { key: "subtitles", capability: "instructor.subtitles" },
  ],
};

/** The asks a page offers before the capabilities say which of them it can answer. */
export function quickAsksFor(placement: AssistantPlacement): QuickAsk[] {
  return BY_PLACEMENT[placement] ?? LEARNER;
}

/** Which copy the panel speaks with: the lesson tutor, the learner assistant or the instructor copilot. */
export type PanelVariant = "tutor" | "drawer" | "instructor";

export function variantFor(placement: AssistantPlacement): PanelVariant {
  if (placement.startsWith("instructor_")) return "instructor";
  return placement === "lesson_player" || placement === "lab_player" ? "tutor" : "drawer";
}

import type { JourneyLesson } from "@/features/catalog/components/course/course-model";

/** What the player hands the LAB lesson screen. */
export interface LabLessonProps {
  lessonId: string;
  lesson: JourneyLesson;
  chapterSize: number;
  /** Wide layout (lg and up) vs the phone/tablet column. */
  wide: boolean;
  /** The outline column is folded; the lab may fold it for room and must not unfold it on its own. */
  slim: boolean;
  setSlim: (slim: boolean) => void;
  onPrev?: () => void;
  onNext?: () => void;
  nextTitle?: string;
  /** A submission reached the pass score: the player refreshes progress. */
  onPassed: () => void;
  /** Ask CozX about the current attempt (opens the assistant with the text). */
  onAskTutor: (text: string) => void;
}

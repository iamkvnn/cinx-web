import type { LayoutSet, LessonStyle } from "@/features/instructor/lesson-ai/style/spec";
import type { Scene } from "@/shared/api/endpoints/lesson-draft-api";

/**
 * A scene of the draft as the worker hands it over: the frames its narration (or its estimate) lasts, and the frame each
 * narration sentence starts at, from the measured audio (BR-AIS-15).
 */
export type LessonVideoScene = Scene & { durationInFrames: number; sentenceFrames?: number[] };

/** What `renderMedia` passes as `inputProps`: the script, the course's style and one narration file per scene. */
export type LessonVideoProps = {
  lessonTitle: string;
  language: "vi" | "en";
  scenes: LessonVideoScene[];
  /** `src` is an http URL the worker serves */
  audio: { sceneId: string; src: string }[];
  /** the course's style at export, its image keys replaced by URLs the worker serves; absent draws the Cinx default */
  style?: LessonStyle | null;
  /** the lesson's own layout set when the worker does not fold it into `style.layoutSet` (BR-AIS-29); a scene's `page` rides on the scene */
  lessonSet?: LayoutSet | null;
};

export const FPS = 30;
export const WIDTH = 1280;
export const HEIGHT = 720;

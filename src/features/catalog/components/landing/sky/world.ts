import type { SkyState } from "./skies";

/** What the stage measures each frame and hands to the world. */
export interface FrameInput {
  time: number;
  sky: SkyState;
  scrollY: number;
  /** the page's scroll range, for how far the camera has tilted up */
  scrollMax: number;
  /** the pointer from the screen centre, −0.5…0.5 */
  pointer: { x: number; y: number };
  /** the courses cover the whole sky: nothing to draw */
  covered: boolean;
}

/** A hill drawn behind the landing: the 3D one (ghibli.ts) or its 2D painting (hill.ts). */
export interface SkyWorld {
  resize(width: number, height: number): void;
  frame(input: FrameInput): void;
  /** a press on the hill's side of the hero */
  press(): void;
  dispose(): void;
}

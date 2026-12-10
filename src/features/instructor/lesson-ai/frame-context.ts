import { createContext, useContext, type CSSProperties } from "react";
import type { Scene } from "./model";
import type { Look } from "./style/looks";
import { lineAt, type SceneClock } from "./style/timing";

/** Where a scene sits in its lesson, for the page frame: brand, title, progress and the page number (BR-AIS-17). */
export interface ScenePage {
  index: number;
  total: number;
  lessonTitle: string;
  /** the other scenes' headings, for the title scene's agenda */
  agenda?: string[];
  /** video only: each scene's share of the length and how much of it has played, 0 to 1 */
  progress?: { weight: number; done: number }[];
}

/** Which spots of the page frame sit on something dark (a layout's dark page or shape) and so take white: the four corners and the two bands. */
export interface ChromeDark {
  tl: boolean;
  tr: boolean;
  bl: boolean;
  br: boolean;
  /** the top and bottom bands, where a frame style may run its progress */
  tm: boolean;
  bm: boolean;
}

export interface Frame {
  look: Look;
  scene: Scene;
  clock?: SceneClock;
  page?: ScenePage;
  /** object key → URL for the images a style names; a key with no entry is used as the URL itself (render passes URLs) */
  assets?: Record<string, string>;
  chromeDark?: ChromeDark;
  /** a layout-set scene reports whether any text still overflows at its smallest size (`data-overflow` on the scene root) */
  onOverflow?: (overflowing: boolean) => void;
}

export const FrameContext = createContext<Frame | null>(null);
export const useFrame = () => useContext(FrameContext) as Frame;

// ---- motion helpers --------------------------------------------------------------------------------------------------

/** 0 before `from`, rising to 1 over `dur` seconds; always 1 without a clock. */
export function useTween() {
  const { clock } = useFrame();
  return (from: number, dur = 0.45) => {
    if (!clock) return 1;
    const p = Math.min(1, Math.max(0, (clock.t - from) / dur));
    return 1 - (1 - p) ** 3;
  };
}

export const rise = (p: number, cqw = 1.4): CSSProperties => ({ opacity: p, transform: `translateY(${((1 - p) * cqw).toFixed(3)}cqw)` });

/** Which line is being spoken: the last one whose time has come; -1 before the first, every line without a clock. */
export function useActive(count: number) {
  const { clock, scene } = useFrame();
  if (!clock) return count;
  let active = -1;
  for (let i = 0; i < count; i += 1) if (clock.t >= lineAt(scene, i, count, clock)) active = i;
  return active;
}

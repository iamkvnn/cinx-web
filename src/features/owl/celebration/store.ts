import { create } from "zustand";
import type { OwlOutfit, OwlWardrobeItemResponse } from "@/shared/types";

export interface Celebration {
  id: number;
  /** milestone: the best streak crossed 3/7/30/100. */
  kind: "lesson" | "milestone";
  streak: number | null;
  /** This lesson raised the current streak (the first lesson of the day): the flame in the caption bounces. */
  extended: boolean;
  /** This lesson relit a lost streak: the badge starts as the grey flame and catches a spark. */
  relit: boolean;
  /** The item this lesson opened (a streak milestone or a season grant). */
  unlocked: OwlWardrobeItemResponse | null;
  outfit: OwlOutfit | null;
}

interface CelebrationState {
  current: Celebration | null;
  celebrate: (celebration: Omit<Celebration, "id">) => void;
  done: (id: number) => void;
}

/** One celebration at a time over the page; a newer one replaces a running one. */
export const useOwlCelebration = create<CelebrationState>()((set) => ({
  current: null,
  celebrate: (celebration) => set({ current: { ...celebration, id: Date.now() } }),
  done: (id) => set((state) => (state.current?.id === id ? { current: null } : state)),
}));

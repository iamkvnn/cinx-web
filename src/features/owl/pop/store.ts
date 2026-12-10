import { useEffect } from "react";
import { create } from "zustand";

/** The corner owl's Rive canvas starts once a screen that praises opens, so the splash has played before the first answer. */
export const useOwlPop = create<{ armed: boolean; arm: () => void }>()((set) => ({
  armed: false,
  arm: () => set({ armed: true }),
}));

/** Call on a screen whose answers make the owl praise or cheer (the player). */
export function useArmOwlPop() {
  useEffect(() => useOwlPop.getState().arm(), []);
}

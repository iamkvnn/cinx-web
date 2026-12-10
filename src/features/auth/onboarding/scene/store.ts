import { create } from "zustand";

/** What the welcome scene needs from the onboarding page. */
export interface WelcomeStart {
  /** The topic names the learner picked: they choose the things that float around the owl. */
  topics: string[];
  /** Where the app opens (the onboarding's returnUrl). */
  to: string;
}

interface WelcomeSceneState {
  /** The onboarding page is open: the egg's Rive canvas sits in the aside and passes the splash. */
  armed: boolean;
  /** The profile is saved: the scene plays and opens the app. */
  start: WelcomeStart | null;
  /** The landing page keeps a place for the owl beside its greeting (only right after onboarding). */
  spot: boolean;
  /** The owl has reached that place. */
  landed: boolean;
  arm: () => void;
  disarm: () => void;
  play: (start: WelcomeStart) => void;
  reserveSpot: () => void;
  land: () => void;
  end: () => void;
}

/** The end of onboarding flowing into the app (docs/overflow-moments.md); it outlives the onboarding page. */
export const useWelcomeScene = create<WelcomeSceneState>()((set) => ({
  armed: false,
  start: null,
  spot: false,
  landed: false,
  arm: () => set({ armed: true, spot: false, landed: false }),
  disarm: () => set((s) => (s.start ? s : { armed: false })),
  play: (start) => set({ start }),
  reserveSpot: () => set({ spot: true }),
  land: () => set({ landed: true }),
  end: () => set({ armed: false, start: null }),
}));

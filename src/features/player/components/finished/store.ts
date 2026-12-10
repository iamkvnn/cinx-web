import { create } from "zustand";

/**
 * The course-finished moment (plan moments): `off` until the dialog opens, `fly` while the owl brings the scroll,
 * `paper` while the certificate unrolls and is stamped, `grow` while the dialog's words come in, `done` at rest.
 */
export type FinishedPhase = "off" | "fly" | "paper" | "grow" | "done";

export interface FinishedTargets {
  dialog: HTMLElement;
  slot: HTMLElement;
  icon: HTMLElement | null;
}

interface FinishedState {
  /** The stage's canvases are past the free-plan splash. */
  ready: boolean;
  phase: FinishedPhase;
  /** Set for a beat when the stamp lands, so the dialog can take the hit. */
  hit: boolean;
  targets: FinishedTargets | null;
  setReady: () => void;
  start: (targets: FinishedTargets) => void;
  setPhase: (phase: FinishedPhase) => void;
  setHit: (hit: boolean) => void;
  stop: () => void;
}

export const useFinishedMoment = create<FinishedState>()((set) => ({
  ready: false,
  phase: "off",
  hit: false,
  targets: null,
  setReady: () => set({ ready: true }),
  start: (targets) => set({ targets, phase: "fly", hit: false }),
  setPhase: (phase) => set({ phase }),
  setHit: (hit) => set({ hit }),
  stop: () => set({ phase: "off", hit: false, targets: null }),
}));

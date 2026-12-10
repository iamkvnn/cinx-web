import { create } from "zustand";

interface EffectsState {
  /** The account's choice; true for visitors and until the profile says otherwise. */
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

/** The account's "Hiệu ứng trang trí" switch, copied from the profile so shared UI can read it without the profile feature. */
export const useEffectsStore = create<EffectsState>((set) => ({
  enabled: true,
  setEnabled: (enabled) => set({ enabled }),
}));

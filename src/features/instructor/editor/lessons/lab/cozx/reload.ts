import { create } from "zustand";

interface LabReload {
  /** the lab editor is mounted again when this changes, so it reads the lab afresh */
  rev: number;
  /** the author left for the chat: mount again once the address no longer asks for the workspace */
  leaving: boolean;
  leave: () => void;
  bump: () => void;
}

export const useLabReload = create<LabReload>()((set) => ({
  rev: 0,
  leaving: false,
  leave: () => set({ leaving: true }),
  bump: () => set((s) => ({ rev: s.rev + 1, leaving: false })),
}));

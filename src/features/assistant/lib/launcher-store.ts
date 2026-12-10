import { create } from "zustand";

type LauncherState = {
  /** The current page's "open the assistant", set by the assistant dock; null where there is none. */
  open: (() => void) | null;
  setOpen: (open: (() => void) | null) => void;
};

/**
 * Below md the floating button gives way to the phone tab bar's "Trợ lý": the dock (or the workspace, which keeps
 * its own chat) hands its opener over, so the bar opens the same panel.
 */
export const useLauncherStore = create<LauncherState>()((set) => ({
  open: null,
  setOpen: (open) => set({ open }),
}));

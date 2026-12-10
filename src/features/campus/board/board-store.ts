import { create } from "zustand";

export type BoardTab = "qna" | "threads";

/** Where the board opens: a tab, a thread (the discussion tab), or a course (the Q&A tab). */
export interface BoardAt {
  tab?: BoardTab;
  threadId?: string | null;
  courseId?: string | null;
}

interface BoardState {
  open: boolean;
  /** Null: the place's first tab. */
  tab: BoardTab | null;
  threadId: string | null;
  courseId: string | null;
  /** Posts and replies that arrived while the board was closed, for the HUD button's badge. */
  unread: number;
  /** Threads the viewer posted on this visit: the room's word of them is not news to them. */
  posted: string[];
  show: (at?: BoardAt) => void;
  hide: () => void;
  setTab: (tab: BoardTab) => void;
  setThread: (threadId: string | null) => void;
  setCourse: (courseId: string) => void;
  bump: () => void;
  markPosted: (threadId: string) => void;
  /** Leaving the place: the next one starts closed and unread-free. */
  reset: () => void;
}

const CLOSED = { open: false, tab: null, threadId: null, courseId: null, unread: 0, posted: [] };

/** The community board's open state, shared by the HUD button, the world's board, toasts and the deep link. */
export const useBoard = create<BoardState>()((set) => ({
  ...CLOSED,
  show: (at = {}) => set((s) => ({
    open: true,
    unread: 0,
    tab: at.threadId ? "threads" : at.courseId ? "qna" : (at.tab ?? s.tab),
    threadId: at.threadId !== undefined ? at.threadId : s.threadId,
    courseId: at.courseId !== undefined ? at.courseId : s.courseId,
  })),
  hide: () => set({ open: false }),
  setTab: (tab) => set({ tab }),
  setThread: (threadId) => set({ threadId }),
  setCourse: (courseId) => set({ courseId }),
  bump: () => set((s) => ({ unread: s.unread + 1 })),
  markPosted: (threadId) => set((s) => ({ posted: [...s.posted.slice(-20), threadId] })),
  reset: () => set(CLOSED),
}));

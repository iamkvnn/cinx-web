import { create } from "zustand";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import type { AssistantContextRef, AssistantPageContext, AssistantPlacement } from "@/shared/types";

/** What the page under the assistant tells it: who answers, what it is looking at, what "@" may attach. */
/** Where the conversation in progress is kept for this tab, kept by the dock. */
export const AGENT_SESSION_KEY = "cinx.assistant.session";

export interface AgentPageInfo {
  placement: AssistantPlacement;
  pageName: string;
  /** Read when a question is sent, so the player's position is the one it was asked at. */
  context: () => AssistantPageContext;
  attachable: AssistantContextRef[];
  onSeek?: (seconds: number) => void;
  /** The player's Q&A tab: the way out when credits run out. */
  onOpenQnA?: () => void;
  /** The page turns the assistant off (a lab whose instructor turned CozX off): no panel, not even the drawer. */
  off?: boolean;
}

const OPEN_KEY = "cinx.assistant.open";

// a preview frame opens from its flag and remembers nothing: frames on one board share the storage
const inPreview = () => import.meta.env.DEV && isPreviewFrame();

function storedOpen(): boolean {
  if (inPreview()) return previewProposal("assistant");
  try {
    return window.localStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

type AgentState = {
  page: AgentPageInfo | null;
  /** Whether the panel is open; remembered across visits. */
  open: boolean;
  /** A question sent from the page (the quiz result's "Hỏi trợ lý…"); the dock opens and sends it. */
  pendingAsk: { id: number; text: string } | null;
  /** A lab excerpt from the page ("Hỏi CozX về đoạn này"); the panel opens with it in the composer. */
  pendingAttach: { id: number; ref: AssistantContextRef } | null;
  /** Where a page hosts the panel itself (the lab's CozX tab); null docks it beside the page. */
  host: HTMLElement | null;
  /** The column's width in px, shared by the dock and the studio's frame. */
  width: number;
  setWidth: (width: number) => void;
  /** A conversation to show (a finished turn's toast); the dock opens and loads it. */
  pendingSession: { id: number; sessionId: string } | null;
  setPage: (page: AgentPageInfo | null) => void;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  ask: (text: string) => void;
  attach: (ref: AssistantContextRef) => void;
  setHost: (host: HTMLElement | null) => void;
  showSession: (sessionId: string) => void;
};

export const MIN_W = 340;
export const MAX_W = 560;
const WIDTH_KEY = "cinx.assistant.width";
const clampWidth = (width: number) => Math.min(MAX_W, Math.max(MIN_W, width));

function storedWidth(): number {
  try {
    return clampWidth(Number(window.localStorage.getItem(WIDTH_KEY)) || 400);
  } catch {
    return 400;
  }
}

/** The one assistant's page registry: pages fill it with `AgentPage`; `AgentDock` reads it. */
export const useAgentStore = create<AgentState>()((set, get) => ({
  page: null,
  open: storedOpen(),
  pendingAsk: null,
  pendingAttach: null,
  host: null,
  width: storedWidth(),
  setWidth: (next) => {
    const width = clampWidth(next);
    try {
      window.localStorage.setItem(WIDTH_KEY, String(width));
    } catch {
      // storage blocked: the width lasts for this page view
    }
    set({ width });
  },
  pendingSession: null,
  setPage: (page) => set({ page }),
  setOpen: (open) => {
    if (inPreview()) {
      set({ open });
      return;
    }
    try {
      window.localStorage.setItem(OPEN_KEY, open ? "1" : "0");
    } catch {
      // storage blocked: the choice lasts for this page view
    }
    set({ open });
  },
  toggle: () => get().setOpen(!get().open),
  // a question from the page opens the panel and is sent there
  ask: (text) => {
    get().setOpen(true);
    set({ pendingAsk: { id: Date.now(), text } });
  },
  attach: (ref) => {
    get().setOpen(true);
    set({ pendingAttach: { id: Date.now(), ref } });
  },
  setHost: (host) => set({ host }),
  showSession: (sessionId) => {
    get().setOpen(true);
    set({ pendingSession: { id: Date.now(), sessionId } });
  },
}));

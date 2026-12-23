import { create } from "zustand";
import { useAgentStore } from "@/features/assistant";
import { previewProposal } from "@/shared/config/preview";

/** The draft panel's width when it opens; "expanded" covers the editor and the chat, as Claude's expanded artifact does. */
export const ART_WIDTH = 640;
export const ART_EXPANDED = 10_000;

/** A build CozX asked leave for from the panel's foot: the permission card in the chat, until the instructor decides. */
export interface LocalPermit {
  id: number;
  courseId: string;
  buildId?: string;
  draftId: string;
  lessonId: string;
  seconds: number;
  voice: string;
  /** redrawn from the server after a reload: it must not take the focus */
  restored?: boolean;
}

type CompanionState = {
  /** the artifact panel: closed, or open beside the chat over the open lesson's draft */
  art: "closed" | "side";
  artTab: "preview" | "script";
  /** the panel's width as dragged; ART_EXPANDED covers the editor and the chat */
  artWidth: number;
  /** the draft version shown; the newest when null */
  version: number | null;
  /** the scene the artifact shows */
  scene: number;
  /** a scene id the panel moves to once it has the draft ("Xem" on a change card) */
  focus: string | null;
  /** x where the draft panel starts: right of the editor's lesson tree, 0 on the other pages */
  artLeft: number;
  /** scenes written and planned while CozX writes a first draft, read from its todo card; null otherwise */
  writing: { done: number; total: number } | null;
  /** a request typed into the composer without sending ("Tạo bằng AI" on an empty lesson, "Nhờ sửa" on a plan) */
  prefill: { id: number; text: string } | null;
  permit: LocalPermit | null;
  set: (patch: Partial<Omit<CompanionState, "set" | "prefill" | "permit" | "ask" | "requestBuild" | "trackBuild" | "clearPermit" | "openDraft">>) => void;
  /** opens the panel with the text in its composer */
  ask: (text: string) => void;
  requestBuild: (permit: Omit<LocalPermit, "id">) => void;
  trackBuild: (id: number, buildId: string) => void;
  clearPermit: () => void;
  /** opens the panel on the open lesson's draft, at a scene when one is named */
  openDraft: (sceneId?: string) => void;
};

const inPreview = () => import.meta.env.DEV;
const openDock = () => useAgentStore.getState().setOpen(true);

export const useCompanion = create<CompanionState>()((set) => ({
  art: inPreview() && (previewProposal("co-art-side") || previewProposal("co-art-wide")) ? "side" : "closed",
  artTab: inPreview() && previewProposal("co-art-script") ? "script" : "preview",
  artWidth: inPreview() && previewProposal("co-art-wide") ? ART_EXPANDED : ART_WIDTH,
  version: inPreview() && previewProposal("co-art-v1") ? 1 : null,
  scene: 2,
  artLeft: 0,
  focus: null,
  writing: null,
  prefill: null,
  permit: null,
  set: (patch) => set(patch),
  ask: (text) => {
    openDock();
    set({ prefill: { id: Date.now(), text } });
  },
  requestBuild: (permit) => {
    openDock();
    set({ artWidth: ART_WIDTH, art: window.matchMedia("(max-width: 767px)").matches ? "closed" : "side",
      permit: { ...permit, id: Date.now() } });
  },
  trackBuild: (id, buildId) => set((state) => state.permit?.id === id
    ? { permit: { ...state.permit, buildId } } : state),
  clearPermit: () => set({ permit: null }),
  openDraft: (sceneId) => {
    openDock();
    set({ art: "side", version: null, focus: sceneId ?? null });
  },
}));

import { create } from "zustand";
import { previewProposal } from "@/shared/config/preview";

/** The panel's width when it opens; "expanded" covers the editor and the chat, as Claude's expanded artifact does. */
export const ART_WIDTH = 640;
export const ART_EXPANDED = 10_000;

/** A build CozX asked leave for from the panel's foot: the permission card in the chat, until the instructor decides. */
export interface LocalPermit {
  id: number;
  draftId: string;
  lessonId: string;
  seconds: number;
  voice: string;
}

type CompanionState = {
  open: boolean;
  tab: "chat" | "files" | "check";
  width: number;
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
  /** scenes written and planned while CozX writes a first draft, read from its todo card; null otherwise */
  writing: { done: number; total: number } | null;
  /** a request typed into the composer without sending ("Tạo bằng AI" on an empty lesson, "Nhờ sửa" on a plan) */
  prefill: { id: number; text: string } | null;
  permit: LocalPermit | null;
  set: (patch: Partial<Omit<CompanionState, "set" | "prefill" | "permit" | "ask" | "requestBuild" | "clearPermit" | "openDraft">>) => void;
  /** opens the column with the text in its composer */
  ask: (text: string) => void;
  requestBuild: (permit: Omit<LocalPermit, "id">) => void;
  clearPermit: () => void;
  /** opens the panel on the open lesson's draft, at a scene when one is named */
  openDraft: (sceneId?: string) => void;
};

// a preview frame opens from its flags; a phone starts with the sheet closed (its pill shows) unless the frame asks for it
const inPreview = () => import.meta.env.DEV;
const phone = () => window.matchMedia("(max-width: 899px)").matches;

export const useCompanion = create<CompanionState>()((set) => ({
  open: !(inPreview() && previewProposal("co-rail")) && ((inPreview() && previewProposal("co-sheet")) || !phone()),
  tab: inPreview() && previewProposal("co-check") ? "check" : "chat",
  width: 420,
  art: inPreview() && (previewProposal("co-art-side") || previewProposal("co-art-wide")) ? "side" : "closed",
  artTab: inPreview() && previewProposal("co-art-script") ? "script" : "preview",
  artWidth: inPreview() && previewProposal("co-art-wide") ? ART_EXPANDED : ART_WIDTH,
  version: inPreview() && previewProposal("co-art-v1") ? 1 : null,
  scene: 2,
  focus: null,
  writing: null,
  prefill: null,
  permit: null,
  set: (patch) => set(patch),
  ask: (text) => set({ open: true, tab: "chat", prefill: { id: Date.now(), text } }),
  requestBuild: (permit) => set({ open: true, tab: "chat", permit: { ...permit, id: Date.now() } }),
  clearPermit: () => set({ permit: null }),
  openDraft: (sceneId) => set({ art: "side", version: null, focus: sceneId ?? null }),
}));

/** The column's width for the editor's grid: the rail when folded. */
export function useCompanionWidth() {
  const open = useCompanion((s) => s.open);
  const width = useCompanion((s) => s.width);
  return open ? width : 72;
}

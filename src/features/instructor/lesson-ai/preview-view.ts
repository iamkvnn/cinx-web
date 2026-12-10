import { previewProposal } from "@/shared/config/preview";

type View = "compact" | "fold" | "playing" | "export" | "export-video" | "export-slides" | "export-pdf" | "review" | "voice" | "rec-recording" | "rec-recorded" | "rec-denied";

/** The workspace's view state a dev preview frame can open in (rows, dialogs, the preview playing, the voice recorder); false in the app. */
export const previewView = (name: View) => previewProposal(`la-${name}`);

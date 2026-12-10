import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import "./agent-mark.css";

/** Classes for a row or block the agent just changed; empty when it did not. */
export function agentMarkClass(marked: boolean) {
  if (!marked) return "";
  // "mark-hold" keeps a preview frame's highlight still for the contact sheet
  return cn("agent-mark", markHold() && "agent-mark--hold");
}

export function markHold() {
  return import.meta.env.DEV && previewProposal("mark-hold");
}

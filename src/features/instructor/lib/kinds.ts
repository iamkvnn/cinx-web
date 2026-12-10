import { Award, CircleAlert, ClipboardCheck, ClipboardList, MessageCircleQuestionMark, Star, type LucideIcon } from "lucide-react";
import type { InboxKind, Urgency } from "@/shared/types";

/**
 * The kinds of inbox work. The URL uses one letter (?kind=g|q|r|c|b); "g" (Chấm bài) covers assignment grading and
 * quiz essays, as the queue labels both "Chấm bài". Colours: the tint is for the icon tile only, labels use the
 * strong text colour (ui-spec § A11y, contrast).
 */
export type KindCode = "g" | "q" | "r" | "c" | "b";

export const KIND_CODES: KindCode[] = ["g", "q", "r", "c", "b"];
/** The chips of the queue and the log (the rejected course has no chip; it is always one group). */
export const CHIP_CODES: KindCode[] = ["g", "q", "r", "c"];

export const CODE_KINDS: Record<KindCode, InboxKind[]> = {
  g: ["GRADING", "QUIZ_ESSAYS"],
  q: ["QUESTIONS"],
  r: ["REVIEWS"],
  c: ["CERTIFICATES"],
  b: ["COURSE_REJECTED"],
};

interface KindMeta {
  code: KindCode;
  icon: LucideIcon;
  /** icon tile: 14% tint + the kind colour */
  tile: string;
  /** label text on white (≥ 4.5:1) */
  text: string;
  /** the SVG/bar colour */
  color: string;
}

export const KIND_META: Record<InboxKind, KindMeta> = {
  GRADING: { code: "g", icon: ClipboardCheck, tile: "bg-brand-subtle text-brand", text: "text-brand", color: "var(--color-brand)" },
  QUIZ_ESSAYS: { code: "g", icon: ClipboardList, tile: "bg-brand-subtle text-brand", text: "text-brand", color: "var(--color-brand)" },
  QUESTIONS: { code: "q", icon: MessageCircleQuestionMark, tile: "bg-warn-subtle text-warn", text: "text-warn-strong", color: "var(--color-warn)" },
  REVIEWS: { code: "r", icon: Star, tile: "bg-[#f3ecff] text-[#7c3aed]", text: "text-[#6d28d9]", color: "#7c3aed" },
  CERTIFICATES: { code: "c", icon: Award, tile: "bg-ok-subtle text-ok", text: "text-ok-strong", color: "var(--color-ok)" },
  COURSE_REJECTED: { code: "b", icon: CircleAlert, tile: "bg-bad-subtle text-bad", text: "text-bad", color: "var(--color-bad)" },
};

export const URGENCY_ORDER: Urgency[] = ["OVERDUE", "DUE_SOON", "NEW"];

export const URGENCY_DOT: Record<Urgency, string> = { OVERDUE: "bg-bad", DUE_SOON: "bg-warn", NEW: "bg-ok" };
/** wait text colour per urgency (warn-strong keeps 4.5:1 on white) */
export const URGENCY_TEXT: Record<Urgency, string> = { OVERDUE: "text-bad-strong", DUE_SOON: "text-warn-strong", NEW: "text-fg-subtle" };
/** the small SLA badge of the overview queue */
export const URGENCY_BADGE: Record<Urgency, string> = {
  OVERDUE: "bg-bad-subtle text-bad-strong",
  DUE_SOON: "bg-warn-subtle text-warn-strong",
  NEW: "bg-ok-subtle text-ok-strong",
};

export function parseKindCode(value: string | null): KindCode | null {
  return value && (KIND_CODES as string[]).includes(value) ? (value as KindCode) : null;
}

/** The inbox URL of one group (the course is set so the chip row matches). */
export function inboxGroupHref(courseId: string, groupKey: string) {
  return `/instructor/inbox?course=${encodeURIComponent(courseId)}&group=${encodeURIComponent(groupKey)}`;
}

/** The stable group key the learning inbox builds (`${kind}:${courseId}:${targetId}`). */
export function groupKey(kind: InboxKind, courseId: string, targetId: string) {
  return `${kind}:${courseId}:${targetId}`;
}

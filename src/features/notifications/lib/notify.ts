import type { ComponentType } from "react";
import type { TFunction } from "i18next";
import { Award, BookOpen, CalendarClock, Clock, MessageSquareReply, Receipt, Bell, UserPlus } from "lucide-react";
import { serverDate } from "@/shared/lib/server-date";
import type { UserNotificationResponse } from "@/shared/types";
import { localeOf } from "@/shared/i18n";

export type NoteKind = "study" | "qna" | "campus" | "friends" | "certificate" | "order" | "course" | "other";

export const KIND_ORDER: NoteKind[] = ["study", "qna", "campus", "friends", "certificate", "order", "course", "other"];

const KIND_OF: Record<string, NoteKind> = {
  STUDY_REMINDER: "study",
  DAILY_LEARNING_REMINDER: "study",
  COURSE_ANSWER_CREATED: "qna",
  COURSE_QUESTION_CREATED: "qna",
  CAMPUS_EVENT_SCHEDULED: "campus",
  CAMPUS_EVENT_REMINDER: "campus",
  CAMPUS_EVENT_CANCELLED: "campus",
  FRIEND_REQUEST: "friends",
  FRIEND_ACCEPTED: "friends",
  CERTIFICATE_APPROVED: "certificate",
  CERTIFICATE_REQUESTED: "certificate",
  PAYMENT_SUCCEEDED: "order",
  ORDER_CREATED: "order",
  ORDER_CANCELLED: "order",
  COURSE_PUBLISHED: "course",
  COURSE_CONTENT_PUBLISHED: "course",
  COURSE_COMPLETED: "course",
};

/** Icon and tint per kind: one hue per meaning, the tint's own strong shade on top (AA). */
export const KIND_LOOK: Record<NoteKind, { icon: ComponentType<{ className?: string }>; tile: string }> = {
  study: { icon: Clock, tile: "bg-brand-subtle text-brand" },
  qna: { icon: MessageSquareReply, tile: "bg-pop-subtle text-on-pop" },
  campus: { icon: CalendarClock, tile: "bg-brand-subtle text-brand" },
  friends: { icon: UserPlus, tile: "bg-pop-subtle text-on-pop" },
  certificate: { icon: Award, tile: "bg-warn-subtle text-warn-strong" },
  order: { icon: Receipt, tile: "bg-ok-subtle text-ok-strong" },
  course: { icon: BookOpen, tile: "bg-soft text-fg" },
  other: { icon: Bell, tile: "bg-soft text-fg-muted" },
};

export function kindOf(n: UserNotificationResponse): NoteKind {
  return KIND_OF[n.type ?? ""] ?? "other";
}

export type DayGroup = "today" | "yesterday" | "week" | "earlier";

/** Today, yesterday, the last seven days, or before, by the reader's calendar day. */
export function dayGroupOf(sentAt: string | undefined, now: Date): DayGroup {
  const sent = serverDate(sentAt);
  if (Number.isNaN(sent.getTime())) return "earlier";
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = sent.getTime();
  if (t >= start) return "today";
  if (t >= start - 86_400_000) return "yesterday";
  if (t >= start - 6 * 86_400_000) return "week";
  return "earlier";
}

/** "5 phút trước" under a week, then the date (docs/ux-writing.md › Time). */
export function sentLabel(sentAt: string | undefined, now: Date, t: TFunction, language: string) {
  const sent = serverDate(sentAt);
  if (Number.isNaN(sent.getTime())) return "";
  const minutes = Math.floor((now.getTime() - sent.getTime()) / 60_000);
  if (minutes < 1) return t("common:notifications.ago.now");
  if (minutes < 60) return t("common:notifications.ago.minutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("common:notifications.ago.hours", { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t("common:notifications.ago.days", { n: days });
  return sent.toLocaleDateString(localeOf(language), { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** The exact time, for the tooltip. */
export function exactTime(sentAt: string | undefined, language: string) {
  const sent = serverDate(sentAt);
  if (Number.isNaN(sent.getTime())) return "";
  return sent.toLocaleString(localeOf(language), { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

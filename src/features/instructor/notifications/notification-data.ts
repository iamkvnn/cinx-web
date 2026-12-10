import { useEffect, useRef } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, BookOpen, Captions, MessageCircleQuestionMark, Star, UserPlus, type LucideIcon } from "lucide-react";
import type { TFunction } from "i18next";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import type { NotificationCounts, UserNotificationResponse } from "@/shared/types";
import { announceNotifications, NOTIFICATIONS_EVENT, type NotificationsChange } from "@/features/notifications/lib/announce";
import { parseMetadata } from "@/features/notifications/lib/notifications";
import { PAGE_SIZES } from "../courses/courses-data";
import { tidyText } from "@/shared/lib/tidy-text";

export type NotifFilter = "all" | "unread";

/** The types an instructor receives, in the order the filter column lists them. */
export const NOTIF_TYPES = [
  "CERTIFICATE_REQUESTED",
  "COURSE_QUESTION_CREATED",
  "COURSE_REVIEW_CREATED",
  "SUBTITLE_REVIEW",
  "SUBTITLE_FAILED",
  "COURSE_COLLABORATOR_INVITED",
  "COURSE_PUBLISHED",
] as const;
export type NotifType = (typeof NOTIF_TYPES)[number];

export const TYPE_META: Record<NotifType, { icon: LucideIcon; label: string; destination: string }> = {
  CERTIFICATE_REQUESTED: { icon: Award, label: "type.CERTIFICATE_REQUESTED", destination: "dest.certificates" },
  COURSE_QUESTION_CREATED: { icon: MessageCircleQuestionMark, label: "type.COURSE_QUESTION_CREATED", destination: "dest.inbox" },
  COURSE_REVIEW_CREATED: { icon: Star, label: "type.COURSE_REVIEW_CREATED", destination: "dest.inbox" },
  SUBTITLE_REVIEW: { icon: Captions, label: "type.SUBTITLE_REVIEW", destination: "dest.editor" },
  SUBTITLE_FAILED: { icon: Captions, label: "type.SUBTITLE_FAILED", destination: "dest.editor" },
  COURSE_COLLABORATOR_INVITED: { icon: UserPlus, label: "type.COURSE_COLLABORATOR_INVITED", destination: "dest.invitation" },
  COURSE_PUBLISHED: { icon: BookOpen, label: "type.COURSE_PUBLISHED", destination: "dest.course" },
};

export const isKnownType = (type?: string): type is NotifType => Boolean(type && type in TYPE_META);

/** Any backend type name; the server filters by it even when it is not one of the five. */
const isTypeName = (type?: string | null): type is string => Boolean(type && /^[A-Z][A-Z0-9_]{2,63}$/.test(type));

/** Types outside the five (an instructor's own learner notifications) that the counts name, so the column adds up to the total. */
export function otherTypes(counts?: NotificationCounts | null): string[] {
  return Object.entries(counts?.byType ?? {})
    .filter(([type, n]) => n > 0 && !isKnownType(type) && isTypeName(type))
    .map(([type]) => type);
}

export { tidyText };

/** A short body for order notifications built from their metadata; any other keeps the backend's message, tidied. */
export function notifBody(n: UserNotificationResponse, message: string, t: TFunction, lang: string) {
  const meta = parseMetadata(n.metadata) as Record<string, unknown>;
  const orderId = typeof meta.orderId === "string" ? meta.orderId : "";
  const price = typeof meta.totalPrice === "string" ? meta.totalPrice : "";
  if (orderId && price && (n.type === "PAYMENT_SUCCEEDED" || n.type === "ORDER_CANCELLED")) {
    return t(`studio:notifPage.body.${n.type}`, { code: orderId.slice(0, 8), amount: tidyText(price, lang) });
  }
  return tidyText(message, lang);
}

export const DEFAULT_SIZE = 30;

/** The page's state lives in the URL: filter, type, search text, page and size. Defaults are left out. */
export interface NotifState {
  filter: NotifFilter;
  /** one of the five, or another backend type the counts named */
  type?: string;
  q: string;
  page: number;
  size: number;
}

export function parseNotifState(params: URLSearchParams): NotifState {
  const type = params.get("type");
  const page = Number(params.get("page"));
  const size = Number(params.get("size"));
  return {
    filter: params.get("filter") === "unread" ? "unread" : "all",
    type: isTypeName(type) ? type : undefined,
    q: params.get("q")?.trim() ?? "",
    page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
    size: PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
  };
}

export function writeNotifState(state: NotifState): string {
  const params = new URLSearchParams();
  if (state.filter === "unread") params.set("filter", "unread");
  if (state.type) params.set("type", state.type);
  if (state.q) params.set("q", state.q);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.size !== DEFAULT_SIZE) params.set("size", String(state.size));
  return params.toString();
}

export const notifKeys = {
  all: ["studio", "notifications"] as const,
  list: (state: NotifState) => ["studio", "notifications", "list", state.filter, state.type ?? "", state.q, state.page, state.size] as const,
  counts: ["studio", "notifications", "counts"] as const,
};

/** One page of notifications, newest first; the server applies the search, the read state and the type. */
export function useNotificationList(state: NotifState) {
  return useQuery({
    queryKey: notifKeys.list(state),
    queryFn: async () => {
      const res = await NotificationApi.getNotifications({
        page: state.page,
        size: state.size,
        query: state.q || undefined,
        isRead: state.filter === "unread" ? false : undefined,
        type: state.type,
      });
      return { rows: res.data ?? [], total: res.meta?.totalElements ?? 0, pages: res.meta?.totalPages ?? 1 };
    },
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

/** Total, unread and per type, for the filter column and the subtitle. */
export function useNotificationCounts() {
  return useQuery({
    queryKey: notifKeys.counts,
    queryFn: async () => (await NotificationApi.getCounts()).data ?? null,
    staleTime: 15_000,
    retry: false,
  });
}

let own = false;

/** Tells the bell what changed here; this page's own listener ignores it, since the page already refreshed itself. */
export function announceFromPage(detail: NotificationsChange) {
  own = true;
  try {
    announceNotifications(detail);
  } finally {
    own = false;
  }
}

/**
 * Calls `onChange` for changes made elsewhere (the bell's own actions, a pushed notification), not for this page's own.
 * The detail says which: `refresh` is what the bell sends on a push.
 */
export function useNotificationEvents(onChange: (action: NotificationsChange["action"]) => void) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => {
    const handler = (event: Event) => {
      if (own) return;
      const action = (event as CustomEvent<NotificationsChange | undefined>).detail?.action;
      if (action) latest.current(action);
    };
    window.addEventListener(NOTIFICATIONS_EVENT, handler);
    return () => window.removeEventListener(NOTIFICATIONS_EVENT, handler);
  }, []);
}

/** After any change: the list and the counts are fetched again. */
export function useNotificationRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: notifKeys.all });
}

import { useEffect, useMemo } from "react";
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { OrderApi } from "@/shared/api/endpoints/commerce-api";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import type { OrderResponse, PaginatedApiResponse, UpdateProfileRequest, UserDto } from "@/shared/types";

export type ProfileTab = "profile" | "friends" | "security" | "notifications" | "display" | "wishlist" | "purchase-history" | "owl" | "assistant-memory" | "assistant-models" | "learning";

const TABS: ProfileTab[] = ["profile", "friends", "security", "notifications", "display", "wishlist", "purchase-history", "owl", "assistant-memory", "assistant-models", "learning"];

/** `?tab=` → a section; the old `settings` value is the profile form. Courses/certificates are redirected by the page. */
export function parseTab(value: string | null): ProfileTab {
  if (value === "settings") return "profile";
  return TABS.includes(value as ProfileTab) ? (value as ProfileTab) : "profile";
}

export const MOVED_TABS: Record<string, string> = { courses: "/my-learning", certificates: "/my-learning?tab=certificates" };

export const profileDataKeys = {
  notifications: ["notifications", "profile-list"] as const,
  unread: ["notifications", "unread-count"] as const,
  orders: ["orders", "history"] as const,
};

const PAGE = 20;

/** Notifications 20 at a time, the server's unread count, and the bell kept in sync both ways. */
export function useNotificationPages() {
  const queryClient = useQueryClient();
  const pages = useInfiniteQuery({
    queryKey: profileDataKeys.notifications,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => NotificationApi.getNotifications({ page: pageParam, size: PAGE }),
    getNextPageParam: (last, all) => {
      const total = last.meta?.totalPages ?? 1;
      return all.length < total ? all.length + 1 : undefined;
    },
  });
  const unread = useQuery({
    queryKey: profileDataKeys.unread,
    queryFn: async () => (await NotificationApi.countUnreadNotifications()).data ?? 0,
  });

  // the bell (and pushes it receives) announce changes on this event; refetch to match
  useEffect(() => {
    const onChange = () => {
      void queryClient.invalidateQueries({ queryKey: profileDataKeys.notifications });
      void queryClient.invalidateQueries({ queryKey: profileDataKeys.unread });
    };
    window.addEventListener("cinx:notifications-changed", onChange);
    return () => window.removeEventListener("cinx:notifications-changed", onChange);
  }, [queryClient]);

  return { pages, unread, items: (pages.data?.pages ?? []).flatMap((p) => p.data ?? []) };
}

/** Tells the bell what changed here, the same detail shapes it sends itself. */
export function announceNotifications(detail: { action: "toggle-read"; id: string; isRead: boolean } | { action: "delete"; id: string } | { action: "mark-all-read" }) {
  window.dispatchEvent(new CustomEvent("cinx:notifications-changed", { detail }));
}

/** What the cache holds for the order history: the pages read so far. */
export type OrderPages = InfiniteData<PaginatedApiResponse<OrderResponse>, number>;

/** Orders 20 at a time, newest first; `total` is the server's count, `list` what has been read so far. */
export function useOrderHistory() {
  const orders = useInfiniteQuery({
    queryKey: profileDataKeys.orders,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => OrderApi.getOrders({ page: pageParam, size: PAGE }),
    getNextPageParam: (last, all) => (all.length < (last.meta?.totalPages ?? 1) ? all.length : undefined),
  });
  const list = useMemo(() => (orders.data?.pages ?? []).flatMap((p) => p.data ?? []), [orders.data]);
  const courses = useQuery({
    queryKey: [...profileDataKeys.orders, "courses", list.length],
    queryFn: () => fetchCoursesById(list.flatMap((o) => o.items.map((i) => i.courseId))),
    enabled: list.length > 0,
    staleTime: 5 * 60_000,
  });
  return { orders, list, total: orders.data?.pages[0]?.meta?.totalElements ?? list.length, courses: courses.data };
}

// ---------------------------------------------------------------- form

export interface ProfileDraft {
  name: string;
  phone: string;
  gender: "MALE" | "FEMALE" | null;
  bio: string;
}

export function draftOf(user: UserDto): ProfileDraft {
  return { name: user.name ?? "", phone: user.phoneNumber ?? "", gender: user.gender ?? null, bio: user.bio ?? "" };
}

export type DraftErrors = Partial<Record<"name" | "phone" | "bio", true>>;

/** Loose phone check: digits with optional +, spaces, dots or dashes; 9–15 digits. Empty is allowed. */
export function validate(draft: ProfileDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.name.trim()) errors.name = true;
  const digits = draft.phone.replace(/[\s.-]/g, "");
  if (draft.phone.trim() && !/^\+?\d{9,15}$/.test(digits)) errors.phone = true;
  if (draft.bio.length > 2000) errors.bio = true;
  return errors;
}

/** The update body: the name always (the API requires it), the rest only when changed; an empty bio stays empty. */
export function updateBody(user: UserDto, draft: ProfileDraft, avatarFileKey: string | null): UpdateProfileRequest {
  const body: UpdateProfileRequest = { name: draft.name.trim() };
  if (draft.phone.trim() !== (user.phoneNumber ?? "")) body.phoneNumber = draft.phone.trim();
  if (draft.gender && draft.gender !== user.gender) body.gender = draft.gender;
  if (draft.bio !== (user.bio ?? "")) body.bio = draft.bio;
  if (avatarFileKey) body.avatarFileKey = avatarFileKey;
  return body;
}

export function monthYear(iso?: string) {
  if (!iso) return null;
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

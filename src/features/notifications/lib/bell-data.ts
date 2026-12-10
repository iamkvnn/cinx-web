import { useEffect } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import { unwrap } from "@/shared/api/unwrap";
import type { UserNotificationResponse } from "@/shared/types";
import { NOTIFICATIONS_EVENT, type NotificationsChange } from "./announce";

export const bellKeys = {
  list: ["notifications", "bell-list"] as const,
  unread: ["notifications", "bell-unread"] as const,
};

const BELL_SIZE = 10;
const REFRESH_MS = 60_000;
const NONE: UserNotificationResponse[] = [];

const patchItems = (client: QueryClient, update: (items: UserNotificationResponse[]) => UserNotificationResponse[]) =>
  client.setQueryData<UserNotificationResponse[]>(bellKeys.list, (old) => update(old ?? NONE));
const patchUnread = (client: QueryClient, update: (count: number) => number) =>
  client.setQueryData<number>(bellKeys.unread, (old) => update(old ?? 0));

/**
 * The bell's latest notifications and unread count, refreshed every minute. Changes announced on the window event
 * (`announce.ts`) are applied to the cache here, so the bell and the pages that announce them stay in step.
 */
export function useBellData() {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: bellKeys.list,
    queryFn: () => unwrap(NotificationApi.getNotifications({ page: 1, size: BELL_SIZE }), NONE),
    refetchInterval: REFRESH_MS,
    retry: false,
  });
  const unread = useQuery({
    queryKey: bellKeys.unread,
    queryFn: () => unwrap(NotificationApi.countUnreadNotifications(), 0),
    refetchInterval: REFRESH_MS,
    retry: false,
  });

  const setItems = (update: (items: UserNotificationResponse[]) => UserNotificationResponse[]) => patchItems(queryClient, update);
  const setUnread = (update: (count: number) => number) => patchUnread(queryClient, update);
  const reload = () => Promise.all([list.refetch(), unread.refetch()]);

  useEffect(() => {
    const onChange = (event: Event) => {
      const change = (event as CustomEvent<NotificationsChange | undefined>).detail;
      if (!change) return;
      switch (change.action) {
        case "mark-all-read":
          patchItems(queryClient, (all) => all.map((n) => ({ ...n, isRead: true })));
          patchUnread(queryClient, () => 0);
          break;
        case "mark-all-unread":
          patchItems(queryClient, (all) => all.map((n) => ({ ...n, isRead: false })));
          patchUnread(queryClient, (c) => change.count ?? c);
          break;
        case "toggle-read":
          patchItems(queryClient, (all) => all.map((n) => (n.id === change.id ? { ...n, isRead: change.isRead } : n)));
          patchUnread(queryClient, (c) => (change.isRead ? Math.max(0, c - 1) : c + 1));
          break;
        case "delete": {
          const unreadRow = queryClient.getQueryData<UserNotificationResponse[]>(bellKeys.list)?.some((n) => n.id === change.id && !n.isRead);
          if (unreadRow) patchUnread(queryClient, (c) => Math.max(0, c - 1));
          patchItems(queryClient, (all) => all.filter((n) => n.id !== change.id));
          break;
        }
        case "refresh":
          void queryClient.invalidateQueries({ queryKey: bellKeys.list });
          void queryClient.invalidateQueries({ queryKey: bellKeys.unread });
          break;
      }
    };
    window.addEventListener(NOTIFICATIONS_EVENT, onChange);
    return () => window.removeEventListener(NOTIFICATIONS_EVENT, onChange);
  }, [queryClient]);

  return { items: list.data ?? NONE, unread: unread.data ?? 0, failed: list.isError || unread.isError, setItems, setUnread, reload };
}

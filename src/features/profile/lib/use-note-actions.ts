import { useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { mapNotificationUrl } from "@/features/notifications/lib/notifications";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import { useToastStore } from "@/shared/stores/toast-store";
import type { UserNotificationResponse } from "@/shared/types";
import { announceNotifications, profileDataKeys, useNotificationPages } from "./profile-data";

/** The profile's notification list and what a row can do, the bell kept in sync (same as NotificationsSection). */
export function useNoteActions() {
  const { t } = useTranslation("profile");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const data = useNotificationPages();
  const [busy, setBusy] = useState<string | null>(null);

  function patch(update: (n: UserNotificationResponse) => UserNotificationResponse | null) {
    queryClient.setQueryData(profileDataKeys.notifications, (old: typeof data.pages.data) => old && {
      ...old,
      pages: old.pages.map((p) => ({ ...p, data: (p.data ?? []).map(update).filter((n): n is UserNotificationResponse => n !== null) })),
    });
  }

  async function run(id: string, work: () => Promise<unknown>, after: () => void) {
    setBusy(id);
    try {
      await work();
      after();
      await queryClient.invalidateQueries({ queryKey: profileDataKeys.unread });
    } catch {
      addToast(t("notifications.actionFailed"), "error");
    } finally {
      setBusy(null);
    }
  }

  const toggle = (n: UserNotificationResponse) => run(n.id!, () => NotificationApi.toggleRead(n.id!), () => {
    patch((x) => (x.id === n.id ? { ...x, isRead: !n.isRead } : x));
    announceNotifications({ action: "toggle-read", id: n.id!, isRead: !n.isRead });
  });
  const remove = (n: UserNotificationResponse) => run(n.id!, () => NotificationApi.deleteNotification(n.id!), () => {
    patch((x) => (x.id === n.id ? null : x));
    announceNotifications({ action: "delete", id: n.id! });
  });
  /** Reads every unread one in `only`, or all of them on the server when no list is given. */
  const readAll = (only?: UserNotificationResponse[]) => {
    if (!only) {
      return run("all", () => NotificationApi.markAllAsRead(), () => {
        patch((x) => ({ ...x, isRead: true }));
        announceNotifications({ action: "mark-all-read" });
      });
    }
    const ids = only.filter((n) => !n.isRead).map((n) => n.id!);
    return run("group", () => Promise.all(ids.map((id) => NotificationApi.toggleRead(id))), () => {
      patch((x) => (ids.includes(x.id!) ? { ...x, isRead: true } : x));
      ids.forEach((id) => announceNotifications({ action: "toggle-read", id, isRead: true }));
    });
  };

  async function open(n: UserNotificationResponse) {
    if (!n.isRead && n.id) {
      await NotificationApi.toggleRead(n.id).catch(() => undefined);
      announceNotifications({ action: "toggle-read", id: n.id, isRead: true });
    }
    const url = mapNotificationUrl(n);
    if (/^https?:\/\//.test(url)) window.location.assign(url);
    else if (url !== "#") void navigate(url);
  }

  return { ...data, busy, toggle, remove, readAll, open };
}

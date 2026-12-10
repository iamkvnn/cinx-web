import { useState, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Bell, X } from "lucide-react";
import { Client } from "@stomp/stompjs";
import { getAccessToken } from "@/shared/api/http";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import { env } from "@/shared/config/env";
import { useUndoable } from "@/shared/lib/undo";
import { cn } from "@/shared/lib/utils";
import type { UserNotificationResponse } from "@/shared/types";
import { mapNotificationUrl, getNotificationHelper } from "../lib/notifications";
import { useBellData } from "../lib/bell-data";
import { BellBody } from "./BellBody";

interface NotificationBellProps {
  buttonClassName?: string;
  iconClassName?: string;
  /** where "Xem tất cả thông báo" leads; the instructor shell has its own page */
  allHref?: string;
}

const PANEL_WIDTH = 352;
const EDGE = 12;

/**
 * The panel hangs from the bell's right edge, shifted right when that would cross the viewport's left edge.
 * Returns the CSS `right` offset and width for the absolutely placed panel.
 */
function panelPlacement(anchor: HTMLElement) {
  const { right } = anchor.getBoundingClientRect();
  const width = Math.min(PANEL_WIDTH, window.innerWidth - EDGE * 2);
  return { width, right: Math.max(right - window.innerWidth + EDGE, Math.min(0, right - width - EDGE)) };
}

export function NotificationBell({
  buttonClassName = "",
  iconClassName = "",
  allHref = "/user-profile?tab=notifications",
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { items: notifications, unread: unreadCount, failed, setItems: setNotifications, setUnread: setUnreadCount, reload } = useBellData();
  const navigate = useNavigate();
  const { t } = useTranslation("common");
  const undoable = useUndoable();
  const panelId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [placement, setPlacement] = useState({ width: PANEL_WIDTH, right: 0 });
  // read when the panel opens, so the relative dates stay pure during render
  const [now, setNow] = useState(0);
  // the badge pops once when the count goes up after the first load, never on its own
  const [seenCount, setSeenCount] = useState(0);
  const [popKey, setPopKey] = useState(0);
  if (unreadCount !== seenCount) {
    setSeenCount(unreadCount);
    if (unreadCount > seenCount) setPopKey((k) => k + 1);
  }

  const toggle = () => {
    if (!isOpen && wrapperRef.current) {
      setPlacement(panelPlacement(wrapperRef.current));
      setNow(Date.now());
    }
    setIsOpen(!isOpen);
  };

  // outside press and Escape close the panel; a document listener, since a fixed catcher would be clipped by a blurred header
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    const onResize = () => { if (wrapperRef.current) setPlacement(panelPlacement(wrapperRef.current)); };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [isOpen]);

  // Realtime Toast State
  const [toasts, setToasts] = useState<{ id: string; title: string; message: string }[]>([]);

  const showToast = (title: string, message: string) => {
    const id = String(Date.now());
    setToasts((prev) => [...prev, { id, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  // Realtime push over STOMP (notification service, /ws/notifications through the gateway).
  // CONNECT carries the bearer token as a native header; a fresh token is read on every (re)connect.
  useEffect(() => {
    const url = new URL(env.apiUrl);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = "/ws/notifications";

    const stompClient = new Client({
      brokerURL: url.toString(),
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      beforeConnect: () => {
        const token = getAccessToken();
        stompClient.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
      },
      onConnect: () => {
        stompClient.subscribe("/user/queue/notifications", (message) => {
          try {
            // The push carries no id or read state: show it, then refetch the list.
            const payload = JSON.parse(message.body) as UserNotificationResponse;
            window.dispatchEvent(new CustomEvent("cinx:notifications-changed", { detail: { action: "refresh" } }));
            const { displayTitle, displayMessage } = getNotificationHelper(payload);
            showToast(displayTitle, displayMessage);
          } catch (e) {
            console.error("Failed to parse websocket notification message:", e);
          }
        });
      },
      onStompError: (frame) => {
        console.error("STOMP error occurred:", frame.headers["message"], frame.body);
      },
    });

    if (getAccessToken()) stompClient.activate();
    return () => {
      void stompClient.deactivate();
    };
  }, []);

  const handleToggleRead = async (id: string) => {
    try {
      await NotificationApi.toggleRead(id);
      const target = notifications.find((n) => n.id === id);
      if (target) {
        window.dispatchEvent(
          new CustomEvent("cinx:notifications-changed", {
            detail: {
              action: "toggle-read",
              id,
              isRead: !target.isRead,
            },
          })
        );
      }
    } catch (err) {
      console.error("Failed to toggle read state:", err);
    }
  };

  const announce = (detail: { action: "delete"; id: string } | { action: "mark-all-read" }) =>
    window.dispatchEvent(new CustomEvent("cinx:notifications-changed", { detail }));

  // optimistic: the row goes at once, the server call runs when the undo toast ends
  const handleDelete = (id: string) => {
    const index = notifications.findIndex((n) => n.id === id);
    const target = notifications[index];
    if (!target) return;
    void undoable({
      message: t("notifications.deleted"),
      errorMessage: t("ux.undoFailed"),
      apply: () => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        if (!target.isRead) setUnreadCount((c) => Math.max(0, c - 1));
      },
      revert: () => {
        setNotifications((prev) => (prev.some((n) => n.id === id) ? prev : [...prev.slice(0, index), target, ...prev.slice(index)]));
        if (!target.isRead) setUnreadCount((c) => c + 1);
      },
      commit: async () => {
        await NotificationApi.deleteNotification(id);
        announce({ action: "delete", id });
      },
    });
  };

  const handleMarkAllAsRead = () => {
    const before = notifications;
    const count = unreadCount;
    void undoable({
      message: t("notifications.allReadDone"),
      errorMessage: t("ux.undoFailed"),
      apply: () => {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(() => 0);
      },
      revert: () => {
        setNotifications(() => before);
        setUnreadCount(() => count);
      },
      commit: async () => {
        await NotificationApi.markAllAsRead();
        announce({ action: "mark-all-read" });
      },
    });
  };

  const handleMarkAllAsUnread = async () => {
    try {
      await NotificationApi.markAllAsUnread();
      const countRes = await NotificationApi.countUnreadNotifications();
      window.dispatchEvent(
        new CustomEvent("cinx:notifications-changed", {
          detail: {
            action: "mark-all-unread",
            count: countRes?.data ?? 0,
          },
        })
      );
    } catch (err) {
      console.error("Failed to mark all as unread:", err);
    }
  };

  const handleNotificationClick = async (n: UserNotificationResponse) => {
    if (!n.id) return;
    try {
      if (!n.isRead) {
        await handleToggleRead(n.id);
      }
      setIsOpen(false);
      const url = mapNotificationUrl(n);
      if (url && url !== "#") {
        if (/^https?:\/\//.test(url)) window.location.assign(url);
        else void navigate(url);
      }
    } catch (err) {
      console.error("Failed to handle notification click:", err);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        className={cn("relative cursor-pointer rounded-full p-2 text-fg-muted transition hover:bg-soft hover:text-fg", buttonClassName)}
        aria-label={unreadCount > 0 ? t("notifications.bellUnread", { n: unreadCount }) : t("notifications.bell")}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
      >
        <Bell aria-hidden className={iconClassName || "size-5"} />
        {unreadCount > 0 && (
          <span
            key={popKey}
            aria-hidden
            className={cn(popKey > 1 && "animate-badge-pop", "absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-xs font-extrabold leading-none tabular-nums text-on-brand ring-2 ring-surface")}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="dialog"
          aria-label={t("notifications.title")}
          style={{ width: placement.width, right: placement.right }}
          className="animate-note-pop absolute top-[calc(100%+10px)] z-overlay overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-lg"
        >
          <BellBody
            items={notifications}
            unread={unreadCount}
            now={now}
            failed={failed}
            onRetry={() => void reload()}
            onOpen={(n) => void handleNotificationClick(n)}
            onToggle={(n) => n.id && void handleToggleRead(n.id)}
            onDelete={(n) => n.id && handleDelete(n.id)}
            onReadAll={handleMarkAllAsRead}
            onUnreadAll={() => void handleMarkAllAsUnread()}
            onSeeAll={() => { setIsOpen(false); void navigate(allHref); }}
          />
        </div>
      )}

      {/* in a portal: the blurred header would otherwise be the containing block of these fixed toasts */}
      {createPortal(
        <div aria-live="polite" className="pointer-events-none fixed left-4 right-4 top-4 z-toast flex flex-col gap-2.5 sm:left-auto sm:w-full sm:max-w-sm">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="animate-toast-in pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-lg"
            >
              <div aria-hidden className="absolute bottom-0 left-0 top-0 w-1.5 bg-brand" />
              <div aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-subtle">
                <Bell className="size-4 text-brand" />
              </div>
              <div className="min-w-0 space-y-1 pr-6">
                <p className="m-0 text-base font-bold leading-snug text-fg">{toast.title}</p>
                <p className="m-0 text-sm leading-normal text-fg-muted">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="absolute right-2.5 top-2.5 cursor-pointer rounded-md p-1 text-fg-subtle hover:bg-soft hover:text-fg"
                aria-label={t("notifications.closeToast")}
              >
                <X aria-hidden className="size-4" />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

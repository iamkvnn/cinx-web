/**
 * What a page tells the bell it changed, on the window event the bell listens to (`NotificationBell.tsx`). The bell adds or
 * removes one from its unread count on `toggle-read` and `delete`, and refetches on `refresh`; so a change of many rows is
 * announced as `refresh`, not as many single events.
 */
export type NotificationsChange =
  | { action: "toggle-read"; id: string; isRead: boolean }
  | { action: "delete"; id: string }
  | { action: "mark-all-read" }
  | { action: "mark-all-unread"; count: number }
  | { action: "refresh" };

export const NOTIFICATIONS_EVENT = "cinx:notifications-changed";

export function announceNotifications(detail: NotificationsChange) {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT, { detail }));
}

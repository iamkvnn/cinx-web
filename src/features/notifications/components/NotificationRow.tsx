import { useSyncExternalStore } from "react";
import { Check, Ellipsis, ExternalLink, Mail, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getNotificationHelper } from "@/features/notifications/lib/notifications";
import { cn } from "@/shared/lib/utils";
import type { UserNotificationResponse } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { SwipeRow } from "@/shared/ui/SwipeRow";
import { Tooltip } from "@/shared/ui/Tooltip";
import { exactTime, KIND_LOOK, kindOf, sentLabel } from "../lib/notify";

const COARSE = "(pointer: coarse)";
const subscribeCoarse = (notify: () => void) => {
  const query = window.matchMedia(COARSE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

interface NotificationRowProps {
  n: UserNotificationResponse;
  now: Date;
  busy?: boolean;
  /** the bell's tighter row */
  dense?: boolean;
  /** the kind before the time, where the list is not already grouped by kind */
  showKind?: boolean;
  onOpen: (n: UserNotificationResponse) => void;
  onToggle: (n: UserNotificationResponse) => void;
  onDelete: (n: UserNotificationResponse) => void;
}

/**
 * One notification, the same in the bell and in the profile: the kind's tinted tile with an unread dot, title,
 * message, relative time (exact on hover); read toggle and a menu that appear on hover or focus, always on touch.
 * The bell's dense row keeps only the menu, so its text has the width. On touch the row also swipes (read, delete);
 * a mouse keeps the buttons.
 */
export function NotificationRow({ n, now, busy, dense, showKind, onOpen, onToggle, onDelete }: NotificationRowProps) {
  const { t, i18n } = useTranslation(["profile", "common"]);
  const kind = kindOf(n);
  const { icon: Icon, tile } = KIND_LOOK[kind];
  const { displayTitle, displayMessage } = getNotificationHelper(n);
  const unread = !n.isRead;
  const toggleLabel = unread ? t("notifications.markRead") : t("notifications.markUnread");
  const touch = useSyncExternalStore(subscribeCoarse, () => window.matchMedia(COARSE).matches, () => false);

  const row = (
    <div className={cn("group relative flex items-start gap-1 rounded-md transition-colors duration-fast ease-standard hover:bg-soft has-focus-visible:bg-soft", unread && "bg-brand-subtle/40")}>
      <button
        type="button"
        data-note-row={n.id}
        onClick={() => onOpen(n)}
        className={cn("grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/40", dense ? "p-2.5" : "p-3")}
      >
        <span aria-hidden className={cn("relative grid place-items-center rounded-md", dense ? "size-8" : "size-9", tile)}>
          <Icon className="size-4" />
          {unread ? <i className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-brand ring-2 ring-surface" /> : null}
        </span>
        <span className="min-w-0">
          <span className={cn("line-clamp-2 leading-snug text-fg", dense ? "text-sm" : "text-base", unread ? "font-bold" : "font-semibold")}>{displayTitle}</span>
          {displayMessage ? <span className={cn("mt-0.5 line-clamp-2 text-sm leading-snug text-fg-muted wrap-anywhere", dense && "line-clamp-1")}>{displayMessage}</span> : null}
          <span className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-fg-subtle">
            {showKind ? <><span>{t(`v2.notes.kind.${kind}`)}</span><span aria-hidden>·</span></> : null}
            <Tooltip content={exactTime(n.sentAt, i18n.language)}>
              <time dateTime={n.sentAt} className="tabular-nums">{sentLabel(n.sentAt, now, t, i18n.language)}</time>
            </Tooltip>
            {unread ? <span className="sr-only">· {t("notifications.unread")}</span> : null}
          </span>
        </span>
      </button>
      <span className={cn("invisible flex shrink-0 items-center gap-0.5 group-hover:visible group-focus-within:visible has-data-[state=open]:visible pointer-coarse:visible", dense ? "pr-1.5 pt-2" : "pr-2 pt-2.5")}>
        {dense ? null : (
          <Tooltip content={toggleLabel}>
            <Button variant="ghost" size="iconSm" aria-label={toggleLabel} disabled={busy} onClick={() => onToggle(n)}>
              {unread ? <Check aria-hidden /> : <Mail aria-hidden />}
            </Button>
          </Tooltip>
        )}
        <DropdownMenu>
          <Tooltip content={t("v2.notes.more")}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="iconSm" aria-label={t("v2.notes.more")}><Ellipsis aria-hidden /></Button>
            </DropdownMenuTrigger>
          </Tooltip>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onOpen(n)}><ExternalLink aria-hidden />{t("v2.notes.open")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onToggle(n)}>{unread ? <Check aria-hidden /> : <Mail aria-hidden />}{toggleLabel}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onDelete(n)} className="text-bad-strong focus:bg-bad-subtle focus:text-bad-strong"><Trash aria-hidden />{t("notifications.delete")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
    </div>
  );
  if (!touch) return <li className="m-0 list-none rounded-md">{row}</li>;
  return (
    <li className="m-0 list-none rounded-md">
      <SwipeRow
        className="rounded-md"
        leading={[{ label: unread ? t("common:notifications.swipeRead") : t("common:notifications.swipeUnread"), icon: unread ? Check : Mail, tone: "brand", onAction: () => onToggle(n) }]}
        trailing={[{ label: t("common:notifications.swipeDelete"), icon: Trash, tone: "danger", onAction: () => onDelete(n) }]}
      >
        {row}
      </SwipeRow>
    </li>
  );
}

import { Fragment } from "react";
import { ArrowRight, LoaderCircle, Mail, MailOpen, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getNotificationHelper } from "@/features/notifications/lib/notifications";
import { cn } from "@/shared/lib/utils";
import type { UserNotificationResponse } from "@/shared/types";
import { agoLabel } from "../lib/studio-format";
import { checkHit } from "../ui/classes";
import { isKnownType, notifBody, tidyText, TYPE_META } from "./notification-data";

interface NotificationRowProps {
  notification: UserNotificationResponse;
  selected: boolean;
  busy: boolean;
  /** the search text, marked in the title */
  highlight: string;
  now: number;
  onSelect: (on: boolean) => void;
  /** marks the notification read if it is not, then goes where it leads */
  onOpen: () => void;
  onToggleRead: () => void;
  onDelete: () => void;
}

/** The search text marked inside a title; case-insensitive, no regular expression from user input. */
function marked(text: string, query: string) {
  if (!query) return text;
  const at = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (at < 0) return text;
  return (
    <Fragment>
      {text.slice(0, at)}
      <mark className="rounded-[3px] bg-[#fde68a] px-px text-fg">{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </Fragment>
  );
}

const iconButton = "grid size-8 shrink-0 place-items-center rounded-[9px] text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 disabled:opacity-50 [&_svg]:size-[17px]";

/** One notification: tick, type icon, title and message, where it leads, when, and the row's two actions (shown on hover and focus). */
export function NotificationRow({ notification: n, selected, busy, highlight, now, onSelect, onOpen, onToggleRead, onDelete }: NotificationRowProps) {
  const { t, i18n } = useTranslation("studio");
  const helper = getNotificationHelper(n);
  const Icon = helper.icon;
  const displayTitle = tidyText(helper.displayTitle, i18n.language);
  const displayMessage = helper.displayMessage ? notifBody(n, helper.displayMessage, t, i18n.language) : "";
  const unread = !n.isRead;
  const destination = isKnownType(n.type) ? t(`notifPage.${TYPE_META[n.type].destination}`) : null;

  return (
    <li
      className={cn(
        "group grid min-h-[60px] grid-cols-[24px_minmax(0,1fr)_124px_116px_76px] items-center gap-3.5 border-b border-line px-4 last:border-b-0 max-md:grid-cols-[24px_minmax(0,1fr)_auto]",
        unread && "bg-brand-subtle/60",
        selected && "bg-brand-subtle/90",
        busy && "opacity-60",
        !unread && !selected && "hover:bg-canvas/70",
      )}
    >
      <label className={checkHit}><input type="checkbox" checked={selected} disabled={busy} onChange={(e) => onSelect(e.target.checked)} aria-label={t("notifPage.select", { title: displayTitle })} className="size-4 accent-brand" /></label>
      <button type="button" onClick={onOpen} disabled={busy} className="grid min-w-0 grid-cols-[32px_minmax(0,1fr)] items-center gap-3.5 py-2 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30">
        <span aria-hidden className={cn("grid size-8 place-items-center rounded-[10px] [&_svg]:size-4", unread ? "bg-brand-subtle text-brand" : "bg-soft text-fg-muted")}><Icon /></span>
        <span className="min-w-0">
          <b className={cn("flex items-center gap-2 text-sm leading-snug", unread ? "font-extrabold text-fg" : "font-semibold text-fg-muted")}>
            {unread ? <><i aria-hidden className="size-2 shrink-0 rounded-full bg-brand" /><span className="sr-only">{t("notifPage.unreadDot")}</span></> : null}
            <span className="truncate">{marked(displayTitle, highlight)}</span>
          </b>
          {displayMessage ? <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-fg-muted">{displayMessage}</span> : null}
        </span>
      </button>
      <span className={cn("inline-flex items-center gap-1.5 text-[12.5px] font-semibold max-md:hidden", unread ? "text-brand" : "text-fg-muted")} title={destination ? t("notifPage.dest.open", { place: destination }) : undefined}>
        {destination ? <><ArrowRight aria-hidden className={cn("size-[13px]", unread ? "text-brand" : "text-fg-subtle")} />{destination}</> : null}
      </span>
      <span className="text-[13px] tabular-nums text-fg-muted max-md:hidden">{n.sentAt ? agoLabel(n.sentAt, now, t) : "—"}</span>
      <span className={cn("flex justify-end gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100", busy && "opacity-100")}>
        {busy ? (
          <span className={iconButton} role="status" aria-label={t("notifPage.busy")}><LoaderCircle aria-hidden className="animate-spin" /></span>
        ) : (
          <>
            <button type="button" onClick={onToggleRead} title={unread ? t("notifPage.markRead") : t("notifPage.markUnread")} aria-label={unread ? t("notifPage.markRead") : t("notifPage.markUnread")} className={iconButton}>
              {unread ? <MailOpen aria-hidden /> : <Mail aria-hidden />}
            </button>
            <button type="button" onClick={onDelete} title={t("notifPage.deleteRow")} aria-label={t("notifPage.deleteRow")} className={cn(iconButton, "hover:bg-bad-subtle hover:text-bad-strong")}>
              <Trash2 aria-hidden />
            </button>
          </>
        )}
      </span>
    </li>
  );
}

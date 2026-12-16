import { useState } from "react";
import { CheckCheck, Ellipsis, MailOpen, RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { UserNotificationResponse } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Segmented } from "@/shared/ui/Tabs";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { Tooltip } from "@/shared/ui/Tooltip";
import { dayGroupOf } from "../lib/notify";
import { NotificationRow } from "./NotificationRow";

interface BellBodyProps {
  items: UserNotificationResponse[];
  unread: number;
  now: number;
  /** the last load failed; shown only while nothing is loaded */
  failed: boolean;
  onRetry: () => void;
  onOpen: (n: UserNotificationResponse) => void;
  onToggle: (n: UserNotificationResponse) => void;
  onDelete: (n: UserNotificationResponse) => void;
  onReadAll: () => void;
  onUnreadAll: () => void;
  onSeeAll: () => void;
}

/** The bell panel, learner and Studio: the same row as the profile, a Tất cả / Chưa đọc switch, sections. */
export function BellBody({ items, unread, now, failed, onRetry, onOpen, onToggle, onDelete, onReadAll, onUnreadAll, onSeeAll }: BellBodyProps) {
  const { t } = useTranslation(["profile", "common"]);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const date = new Date(now);
  const shown = onlyUnread ? items.filter((n) => !n.isRead) : items;
  const sections = (["today", "yesterday", "week", "earlier"] as const).map((d) => ({ key: d, label: t(`v2.notes.day.${d}`), rows: shown.filter((n) => dayGroupOf(n.sentAt, date) === d) }));

  return (
    <>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="mr-auto whitespace-nowrap text-base font-extrabold text-fg">{t("common:notifications.title")}</span>
        <Segmented
          size="sm"
          aria-label={t("v2.notes.filter")}
          value={onlyUnread ? "unread" : "all"}
          onChange={(v) => setOnlyUnread(v === "unread")}
          options={[
            { value: "all", label: t("notifications.all") },
            { value: "unread", label: t("notifications.unread"), count: unread || undefined },
          ]}
        />
        {unread ? (
          <Tooltip content={t("notifications.readAll")}>
            <Button variant="ghost" size="iconSm" aria-label={t("notifications.readAll")} onClick={onReadAll}><CheckCheck aria-hidden /></Button>
          </Tooltip>
        ) : null}
        {items.length ? (
          <DropdownMenu>
            <Tooltip content={t("v2.notes.more")}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="iconSm" aria-label={t("v2.notes.more")}><Ellipsis aria-hidden /></Button>
              </DropdownMenuTrigger>
            </Tooltip>
            <DropdownMenuContent align="end">
              {unread ? <DropdownMenuItem onSelect={onReadAll}><CheckCheck aria-hidden />{t("notifications.readAll")}</DropdownMenuItem> : null}
              <DropdownMenuItem onSelect={onUnreadAll}><MailOpen aria-hidden />{t("common:notifications.markAllUnread")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      <div className="max-h-[min(440px,calc(100dvh-180px))] overflow-y-auto overscroll-contain pb-1">
        {failed && items.length === 0 ? (
          <div role="alert" className="flex flex-col items-center gap-2 px-6 py-8 text-center">
            <span className="grid size-10 place-items-center rounded-full bg-bad-subtle text-bad-strong"><WifiOff aria-hidden className="size-5" /></span>
            <p className="m-0 text-sm font-bold text-fg">{t("notifications.error")}</p>
            <Button size="sm" onClick={onRetry}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
            <OwlAvatar size={56} state="reading" />
            <p className="m-0 text-sm font-bold text-fg">{items.length ? t("notifications.allRead") : t("notifications.empty")}</p>
            <p className="m-0 text-sm text-fg-muted">{t("v2.notes.allReadText")}</p>
          </div>
        ) : (
          sections.filter((s) => s.rows.length).map((s) => (
            <section key={s.key} aria-label={s.label}>
              <h3 className="sticky top-0 z-sticky m-0 bg-surface/95 px-4 pb-1 pt-3 text-xs font-bold uppercase tracking-wider text-fg-subtle backdrop-blur">{s.label}</h3>
              <ul className="m-0 flex list-none flex-col gap-0.5 px-1.5 py-0">
                {s.rows.map((n) => <NotificationRow key={n.id} n={n} now={date} dense onOpen={onOpen} onToggle={onToggle} onDelete={onDelete} />)}
              </ul>
            </section>
          ))
        )}
      </div>
      <button type="button" onClick={onSeeAll} className="block w-full border-t border-line px-4 py-3 text-center text-sm font-bold text-brand hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40">
        {t("common:nav.seeAllNotifications")}
      </button>
    </>
  );
}

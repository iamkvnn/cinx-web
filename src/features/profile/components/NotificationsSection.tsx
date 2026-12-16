import { useMemo, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { CheckCheck, RefreshCw, WifiOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import { useUndoable } from "@/shared/lib/undo";
import type { UserNotificationResponse } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { Kbd } from "@/shared/ui/Kbd";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { NotificationRow } from "@/features/notifications/components/NotificationRow";
import { dayGroupOf, KIND_ORDER, kindOf, type DayGroup, type NoteKind } from "@/features/notifications/lib/notify";
import { SectionHead } from "./SettingsParts";
import { useNoteActions } from "../lib/use-note-actions";
import { announceNotifications, profileDataKeys } from "../lib/profile-data";

const DAYS: DayGroup[] = ["today", "yesterday", "week", "earlier"];
type Filter = "all" | "unread" | NoteKind;

type Pages = { pages: { data?: UserNotificationResponse[] }[] } | undefined;

/** Thông báo as a triage list: filter chips with counts, rows grouped by day, J/K/E/Enter on the keyboard. */
export function NotificationsSection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation(["profile", "common"]);
  const notes = useNoteActions();
  const [filter, setFilter] = useState<Filter>("all");
  const [now] = useState(() => new Date());
  const list = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const undoable = useUndoable();
  const { items } = notes;
  const count = notes.unread.data ?? 0;

  const kinds = useMemo(() => KIND_ORDER.map((k) => ({ k, n: items.filter((x) => kindOf(x) === k).length })).filter((x) => x.n > 0), [items]);
  const shown = items.filter((n) => filter === "all" || (filter === "unread" ? !n.isRead : kindOf(n) === filter));
  const groups = DAYS.map((d) => ({ d, rows: shown.filter((n) => dayGroupOf(n.sentAt, now) === d) })).filter((g) => g.rows.length);

  // optimistic edits of the cached list and the unread count; the real call runs when the undo toast ends
  function editCache(update: (n: UserNotificationResponse) => UserNotificationResponse | null, unreadDelta: number) {
    queryClient.setQueryData(profileDataKeys.notifications, (old: Pages) => old && {
      ...old,
      pages: old.pages.map((p) => ({ ...p, data: (p.data ?? []).map(update).filter((n): n is UserNotificationResponse => n !== null) })),
    });
    queryClient.setQueryData(profileDataKeys.unread, (old: number | undefined) => (old === undefined ? old : Math.max(0, old + unreadDelta)));
  }

  function snapshot() {
    return { list: queryClient.getQueryData(profileDataKeys.notifications), unread: queryClient.getQueryData(profileDataKeys.unread) };
  }

  function restore(before: ReturnType<typeof snapshot>) {
    queryClient.setQueryData(profileDataKeys.notifications, before.list);
    queryClient.setQueryData(profileDataKeys.unread, before.unread);
  }

  function removeUndoable(n: UserNotificationResponse) {
    const before = snapshot();
    void undoable({
      message: t("common:notifications.deleted"),
      errorMessage: t("common:ux.undoFailed"),
      apply: async () => {
        await queryClient.cancelQueries({ queryKey: profileDataKeys.notifications });
        editCache((x) => (x.id === n.id ? null : x), n.isRead ? 0 : -1);
      },
      revert: () => restore(before),
      commit: async () => {
        await NotificationApi.deleteNotification(n.id!);
        announceNotifications({ action: "delete", id: n.id! });
      },
    });
  }

  function readAllUndoable() {
    const before = snapshot();
    void undoable({
      message: t("common:notifications.allReadDone"),
      errorMessage: t("common:ux.undoFailed"),
      apply: async () => {
        await queryClient.cancelQueries({ queryKey: profileDataKeys.notifications });
        editCache((x) => ({ ...x, isRead: true }), -(count));
      },
      revert: () => restore(before),
      commit: async () => {
        await NotificationApi.markAllAsRead();
        announceNotifications({ action: "mark-all-read" });
      },
    });
  }

  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const rows = Array.from(list.current?.querySelectorAll<HTMLButtonElement>("[data-note-row]") ?? []);
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "j" || event.key === "ArrowDown" ? 1 : event.key === "k" || event.key === "ArrowUp" ? -1 : 0;
    if (step) {
      event.preventDefault();
      rows[Math.max(0, Math.min(rows.length - 1, at + step))]?.focus();
    } else if (event.key === "e" && at >= 0) {
      const n = shown.find((x) => x.id === rows[at].dataset.noteRow);
      if (n) void notes.toggle(n);
    }
  }

  let body;
  if (notes.pages.isPending) {
    body = <div className="flex flex-col gap-2 p-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 rounded-md" />)}</div>;
  } else if (notes.pages.isError) {
    body = <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("notifications.error")} actions={<Button onClick={() => void notes.pages.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>} className="py-10" />;
  } else if (!items.length) {
    body = <StateCard bare icon={<OwlAvatar size={72} state="reading" />} title={t("notifications.empty")} text={t("notifications.emptyText")} className="py-12" />;
  } else if (!shown.length) {
    body = filter === "unread"
      ? <StateCard bare icon={<OwlAvatar size={72} state="reading" />} title={t("notifications.allRead")} text={t("v2.notes.allReadText")} className="py-12" />
      : <StateCard bare icon={<OwlAvatar size={56} />} title={t("v2.notes.filterEmpty")} actions={<Button variant="secondary" onClick={() => setFilter("all")}>{t("v2.notes.clearFilter")}</Button>} className="py-10" />;
  } else {
    body = (
      <div ref={list} role="presentation" onKeyDown={keys} className="flex flex-col pb-2">
        {groups.map((g) => (
          <section key={g.d} aria-label={t(`v2.notes.day.${g.d}`)}>
            <h3 className="m-0 px-5 pb-1 pt-4 text-xs font-bold uppercase tracking-wider text-fg-subtle">{t(`v2.notes.day.${g.d}`)} <span className="tabular-nums">· {g.rows.length}</span></h3>
            <ul className="m-0 flex list-none flex-col gap-0.5 px-2 py-0">
              {g.rows.map((n) => <NotificationRow key={n.id} n={n} now={now} showKind busy={notes.busy === n.id} onOpen={(x) => void notes.open(x)} onToggle={(x) => void notes.toggle(x)} onDelete={removeUndoable} />)}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  return (
    <>
      <SectionHead title={t("notifications.title")} meta={count ? t("notifications.meta", { n: count }) : t("notifications.metaNone")} headingRef={headingRef}>
        {count ? <Button variant="secondary" disabled={notes.busy === "all"} onClick={readAllUndoable}><CheckCheck aria-hidden />{t("notifications.readAll")}</Button> : null}
      </SectionHead>
      {items.length ? (
        <div role="toolbar" aria-label={t("v2.notes.filter")} className="pf-fade-x -mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:[mask-image:none]">
          <Chip pressed={filter === "all"} count={items.length} onClick={() => setFilter("all")}>{t("notifications.all")}</Chip>
          <Chip pressed={filter === "unread"} count={items.filter((n) => !n.isRead).length} onClick={() => setFilter("unread")}>{t("notifications.unread")}</Chip>
          <span aria-hidden className="mx-1 w-px shrink-0 self-stretch bg-line" />
          {kinds.map(({ k, n }) => <Chip key={k} pressed={filter === k} count={n} onClick={() => setFilter(k)}>{t(`v2.notes.kind.${k}`)}</Chip>)}
        </div>
      ) : null}
      <div className="rounded-lg bg-surface">
        {body}
        {items.length ? (
          <div className="flex items-center gap-3 border-t border-line px-5 py-3">
            <p className="m-0 mr-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-fg-subtle max-md:hidden">
              <span className="inline-flex items-center gap-1"><Kbd>J</Kbd><Kbd>K</Kbd>{t("v2.notes.keyMove")}</span>
              <span className="inline-flex items-center gap-1"><Kbd>E</Kbd>{t("v2.notes.keyRead")}</span>
              <span className="inline-flex items-center gap-1"><Kbd>Enter</Kbd>{t("v2.notes.keyOpen")}</span>
            </p>
            {notes.pages.hasNextPage ? <Button variant="secondary" size="sm" loading={notes.pages.isFetchingNextPage} onClick={() => void notes.pages.fetchNextPage()} className="max-md:w-full">{t("notifications.more")}</Button> : null}
          </div>
        ) : null}
      </div>
    </>
  );
}

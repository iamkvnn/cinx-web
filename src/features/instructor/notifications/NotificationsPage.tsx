import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CircleCheck, CloudOff, RefreshCw, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { mapNotificationUrl } from "@/features/notifications/lib/notifications";
import { NotificationApi } from "@/shared/api/endpoints/notification-api";
import { usePageTitle } from "@/shared/components/PageTitle";
import { useToastStore } from "@/shared/stores/toast-store";
import type { UserNotificationResponse } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { PAGE_SIZES } from "../courses/courses-data";
import { useNow } from "../lib/use-now";
import { btn } from "../ui/classes";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ListFooter } from "../ui/ListFooter";
import { NotificationFilterRail } from "./NotificationFilterRail";
import { NotificationRow } from "./NotificationRow";
import { NotificationToolbar } from "./NotificationToolbar";
import {
  announceFromPage,
  notifKeys,
  parseNotifState,
  useNotificationCounts,
  useNotificationEvents,
  useNotificationList,
  useNotificationRefresh,
  writeNotifState,
  type NotifState,
} from "./notification-data";

/**
 * /instructor/notifications: the inbox of an instructor, filtered by read state and type on the server, searched by text,
 * ticked and cleared in bulk (ui-spec.md, layout NB). The bell is told about every change on its own window event.
 */
export function NotificationsPage() {
  const { t } = useTranslation(["studio", "common"]);
  usePageTitle(t("studio:notifPage.title"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseNotifState(params), [params]);
  const list = useNotificationList(state);
  const counts = useNotificationCounts();
  const refresh = useNotificationRefresh();
  const rows = list.data?.rows ?? [];

  useEffect(() => {
    if (!list.isSuccess || list.isPlaceholderData || !list.data) return;
    const lastPage = Math.max(1, list.data.pages ?? 1);
    if (state.page <= lastPage) return;
    setParams(new URLSearchParams(writeNotifState({ ...state, page: lastPage })), { replace: true, preventScrollReset: true });
  }, [list.data?.pages, list.isSuccess, list.isPlaceholderData, setParams, state]);

  // ticked rows belong to one page of one filter: any change of the list starts over
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const listKey = writeNotifState(state);
  useEffect(() => setPicked(new Set()), [listKey]);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[]; title?: string } | null>(null);

  // "Có n thông báo mới": the push carries no id, so a new one is only counted; the list never moves by itself
  const total = counts.data?.total;
  const [seen, setSeen] = useState<number | null>(null);
  useEffect(() => {
    if (total !== undefined) setSeen((s) => (s === null ? total : Math.min(s, total)));
  }, [total]);
  const fresh = total !== undefined && seen !== null ? Math.max(0, total - seen) : 0;

  useNotificationEvents((action) => {
    void queryClient.invalidateQueries({ queryKey: notifKeys.counts });
    if (action !== "refresh") void refresh();
  });

  const update = (patch: Partial<NotifState>, push = false) => {
    const next = { ...state, ...patch, ...(patch.page === undefined ? { page: 1 } : {}) };
    setParams(new URLSearchParams(writeNotifState(next)), { replace: !push, preventScrollReset: true });
  };
  const onSearch = useCallback(
    (q: string) => setParams((prev) => new URLSearchParams(writeNotifState({ ...parseNotifState(prev), q, page: 1 })), { replace: true, preventScrollReset: true }),
    [setParams],
  );

  const setBusyIds = (ids: string[], on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  const failed = () => addToast(t("studio:notifPage.toast.failed"), "error");
  const partial = (ok: number, n: number) => addToast(t("studio:notifPage.toast.partial", { ok, n, f: n - ok }), "warning");

  async function toggleOne(n: UserNotificationResponse) {
    if (!n.id || busy.has(n.id)) return;
    setBusyIds([n.id], true);
    try {
      await NotificationApi.toggleRead(n.id);
      announceFromPage({ action: "toggle-read", id: n.id, isRead: !n.isRead });
      await refresh();
    } catch {
      failed();
    } finally {
      setBusyIds([n.id], false);
    }
  }

  async function open(n: UserNotificationResponse) {
    if (!n.isRead && n.id) {
      try {
        await NotificationApi.toggleRead(n.id);
        announceFromPage({ action: "toggle-read", id: n.id, isRead: true });
        void refresh();
      } catch {
        // marking it read must not stop the instructor from going where it leads
      }
    }
    const url = mapNotificationUrl(n);
    if (/^https?:/.test(url)) window.location.assign(url);
    else if (url !== "#") void navigate(url);
  }

  async function deleteIds(ids: string[]) {
    const results = await Promise.allSettled(ids.map((id) => NotificationApi.deleteNotification(id)));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    if (ok === 0) {
      failed();
      throw new Error("delete failed");
    }
    announceFromPage(ids.length === 1 ? { action: "delete", id: ids[0] } : { action: "refresh" });
    if (ok < ids.length) partial(ok, ids.length);
    setPicked(new Set());
    await refresh();
  }

  async function markSelectedRead() {
    const ids = rows.filter((r) => r.id && picked.has(r.id) && !r.isRead).map((r) => r.id!);
    if (!ids.length) return;
    setBusyIds(ids, true);
    const results = await Promise.allSettled(ids.map((id) => NotificationApi.toggleRead(id)));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    setBusyIds(ids, false);
    announceFromPage({ action: "refresh" });
    if (ok === 0) failed();
    else if (ok < ids.length) partial(ok, ids.length);
    setPicked(new Set());
    await refresh();
  }

  async function readAll() {
    const unread = counts.data?.unread ?? 0;
    try {
      await NotificationApi.markAllAsRead();
      announceFromPage({ action: "mark-all-read" });
      addToast(t("studio:notifPage.toast.readAll", { n: unread }), "success");
      await refresh();
    } catch {
      failed();
    }
  }

  async function markAllUnread() {
    try {
      await NotificationApi.markAllAsUnread();
      announceFromPage({ action: "mark-all-unread", count: counts.data?.total ?? 0 });
      await refresh();
    } catch {
      failed();
    }
  }

  const ids = rows.map((r) => r.id).filter((id): id is string => Boolean(id));
  const selectedRows = rows.filter((r) => r.id && picked.has(r.id));
  const listTotal = list.data?.total ?? 0;
  const from = listTotal ? (state.page - 1) * state.size + 1 : 0;
  const to = Math.min(listTotal, state.page * state.size);
  const unread = counts.data?.unread;

  let body;
  if (list.isPending) {
    body = (
      <div aria-busy>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="grid min-h-[60px] grid-cols-[24px_32px_1fr_124px_116px_76px] items-center gap-3.5 border-b border-line px-4">
            <Skeleton className="size-4 rounded" /><Skeleton className="size-8 rounded-[10px]" />
            <span className="grid gap-2"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-3/4" /></span>
            <Skeleton className="h-3 w-20" /><Skeleton className="h-3 w-16" /><span />
          </div>
        ))}
      </div>
    );
  } else if (list.isError && !list.data) {
    body = (
      <StateCard
        className="mx-auto my-16 max-w-[440px]"
        tone="error"
        icon={<CloudOff aria-hidden />}
        title={t("studio:notifPage.error.title")}
        text={t("studio:notifPage.error.text")}
        actions={<button type="button" onClick={() => void list.refetch()} className={btn("primary")}><RefreshCw aria-hidden />{t("studio:common.retry")}</button>}
      />
    );
  } else if (rows.length === 0) {
    const narrowed = Boolean(state.q || state.type);
    body = narrowed ? (
      <StateCard
        className="mx-auto my-16 max-w-[440px]"
        icon={<Search aria-hidden />}
        title={t("studio:notifPage.empty.nomatch.title")}
        text={t("studio:notifPage.empty.nomatch.text")}
        actions={<button type="button" onClick={() => update({ q: "", type: undefined })} className={btn("ghost")}>{t("studio:notifPage.empty.nomatch.action")}</button>}
      />
    ) : state.filter === "unread" ? (
      <StateCard
        className="mx-auto my-16 max-w-[440px]"
        icon={<CircleCheck aria-hidden />}
        title={t("studio:notifPage.empty.allRead.title")}
        text={t("studio:notifPage.empty.allRead.text")}
        actions={<button type="button" onClick={() => update({ filter: "all" })} className={btn("ghost")}>{t("studio:notifPage.empty.allRead.action")}</button>}
      />
    ) : (
      <StateCard className="mx-auto my-16 max-w-[440px]" icon={<BellOff aria-hidden />} title={t("studio:notifPage.empty.nothing.title")} text={t("studio:notifPage.empty.nothing.text")} />
    );
  } else {
    body = (
      <ul aria-label={t("studio:notifPage.listLabel")} className={`m-0 list-none p-0 ${list.isPlaceholderData ? "opacity-60 transition-opacity" : ""}`}>
        {rows.map((n) => (
          <NotificationRow
            key={n.id}
            notification={n}
            selected={Boolean(n.id && picked.has(n.id))}
            busy={Boolean(n.id && busy.has(n.id))}
            highlight={state.q}
            now={now}
            onSelect={(on) =>
              setPicked((prev) => {
                const next = new Set(prev);
                if (on && n.id) next.add(n.id);
                else if (n.id) next.delete(n.id);
                return next;
              })
            }
            onOpen={() => void open(n)}
            onToggleRead={() => void toggleOne(n)}
            onDelete={() => n.id && setConfirmDelete({ ids: [n.id], title: n.title })}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="px-7 pb-24 pt-[18px] font-learn max-md:px-4">
      <h1 className="m-0 text-[22px] font-bold leading-tight">{t("studio:notifPage.title")}</h1>
      {unread ? <p className="m-0 mt-1 text-[13.5px] text-fg-muted">{t("studio:notifPage.subtitle", { n: unread })}</p> : null}
      <div className="mt-4 grid grid-cols-[220px_minmax(0,1fr)] items-start gap-6 max-lg:grid-cols-1">
        <NotificationFilterRail filter={state.filter} type={state.type} counts={counts.data} onChange={(next) => update(next)} />
        <section aria-label={t("studio:notifPage.listLabel")} className="overflow-hidden rounded-2xl bg-surface shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
          <NotificationToolbar
            selectedCount={selectedRows.length}
            unreadSelected={selectedRows.filter((r) => !r.isRead).length}
            rowCount={rows.length}
            onToggleAll={(on) => setPicked(on ? new Set(ids) : new Set())}
            onMarkSelectedRead={() => void markSelectedRead()}
            onDeleteSelected={() => setConfirmDelete({ ids: selectedRows.map((r) => r.id!) })}
            query={state.q}
            onSearch={onSearch}
            unreadTotal={unread ?? 0}
            onReadAll={() => void readAll()}
            onMarkAllUnread={() => void markAllUnread()}
            disabled={list.isPending}
          />
          {fresh > 0 ? (
            <div role="status" className="flex items-center gap-2.5 border-b border-line bg-brand-subtle px-4 py-2.5 text-[13px] font-bold text-brand">
              <Bell aria-hidden className="size-4" />
              {t("studio:notifPage.fresh", { n: fresh })}
              <button
                type="button"
                onClick={() => {
                  setSeen(total ?? null);
                  void refresh();
                }}
                className={`${btn("primary", "sm")} ml-auto`}
              >
                <RefreshCw aria-hidden />{t("studio:notifPage.reload")}
              </button>
            </div>
          ) : null}
          {body}
        </section>
      </div>
      {list.isSuccess && rows.length ? (
        <ListFooter
          sizes={PAGE_SIZES}
          size={state.size}
          page={state.page}
          pages={Math.max(1, list.data?.pages ?? 1)}
          from={from}
          to={to}
          total={listTotal}
          onSize={(size) => update({ size })}
          onPage={(page) => update({ page }, true)}
        />
      ) : null}
      {confirmDelete ? (
        <ConfirmDialog
          title={confirmDelete.ids.length === 1 ? t("studio:notifPage.deleteOne.title") : t("studio:notifPage.deleteMany.title", { n: confirmDelete.ids.length })}
          confirmLabel={t("studio:notifPage.delete")}
          tone="badSolid"
          onConfirm={() => deleteIds(confirmDelete.ids)}
          onClose={() => setConfirmDelete(null)}
        >
          {confirmDelete.ids.length === 1 ? t("studio:notifPage.deleteOne.text", { title: confirmDelete.title ?? "" }) : t("studio:notifPage.deleteMany.text")}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

import { useState, type Ref } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, CircleCheck, CircleX, Hourglass, Receipt, RefreshCw, Search, TicketPercent, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { dateTime, orderNumber } from "@/features/checkout/lib/order";
import { OrderApi } from "@/shared/api/endpoints/commerce-api";
import { toApiError } from "@/shared/api/errors";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import type { OrderResponse, OrderStatus } from "@/shared/types";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { profileDataKeys, useOrderHistory, type OrderPages } from "../lib/profile-data";
import { SectionHead } from "./SettingsParts";

type Filter = "all" | OrderStatus;
const FILTERS: Filter[] = ["all", "PAID", "PENDING", "CANCELLED"];

/** Lịch sử mua: status chips with counts, one row per order that opens to its lines; a pending order says what to do. */
export function OrdersSection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation(["profile", "cart", "common"]);
  const queryClient = useQueryClient();
  const confirm = useConfirmStore((s) => s.confirm);
  const addToast = useToastStore((s) => s.addToast);
  const { orders, list, total, courses } = useOrderHistory();
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const shown = filter === "all" ? list : list.filter((o) => o.status === filter);
  const openId = open ?? shown.find((o) => o.status === "PENDING")?.id ?? null;

  async function cancel(order: OrderResponse) {
    const ok = await confirm({
      title: t("cart:order.confirmTitle", { id: orderNumber(order.id) }),
      message: `${order.voucher ? t("cart:order.confirmVoucher", { code: order.voucher.code }) : ""}${t("cart:order.confirmText")}`,
      confirmText: t("cart:order.cancel"),
      cancelText: t("cart:order.keep"),
      type: "danger",
    });
    if (!ok) return;
    setBusy(order.id);
    try {
      const updated = (await OrderApi.cancel(order.id)).data;
      if (updated) {
        queryClient.setQueryData(profileDataKeys.orders, (data: OrderPages | undefined) =>
          data && { ...data, pages: data.pages.map((page) => ({ ...page, data: page.data?.map((o) => (o.id === updated.id ? updated : o)) })) });
      }
    } catch (error) {
      if (toApiError(error)?.status === 400) await orders.refetch();
      else addToast(t("cart:toast.cancelFailed"), "error");
    } finally {
      setBusy(null);
    }
  }

  let body;
  if (orders.isPending) body = <div className="flex flex-col gap-2 p-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-18 rounded-md" />)}</div>;
  else if (orders.isError) body = <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("orders.error")} actions={<Button onClick={() => void orders.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>} className="py-10" />;
  else if (!list.length) body = <StateCard icon={<Receipt aria-hidden />} title={t("orders.empty")} text={t("orders.emptyText")} actions={<Button variant="tactile" asChild><Link to="/courses"><Search aria-hidden />{t("orders.explore")}</Link></Button>} className="py-10" />;
  else if (!shown.length) body = <StateCard icon={<Receipt aria-hidden />} title={t("orders.none")} actions={<Button variant="secondary" onClick={() => setFilter("all")}>{t("v2.notes.clearFilter")}</Button>} className="py-10" />;
  else body = (
    <ul className="m-0 flex list-none flex-col p-0 divide-inset-5 [--divide-end:1.25rem]">
      {shown.map((order) => {
        const expanded = openId === order.id;
        const when = order.createdAt ?? order.paidAt;
        return (
          <li key={order.id} className={cn(order.status === "PENDING" && "bg-warn-subtle/40")}>
            <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? "" : order.id)} className="grid w-full items-center gap-4 px-5 py-4 text-left outline-none hover:bg-soft/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] max-sm:grid-cols-[minmax(0,1fr)_auto]">
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2"><b className="text-base font-bold tabular-nums text-fg">{orderNumber(order.id)}</b><Status status={order.status} /></span>
                <span className="mt-1 block text-sm text-fg-muted">{t("orders.line", { date: when ? dateTime(when) : "—", n: order.items.length })}</span>
              </span>
              <span className="flex max-sm:hidden">
                {order.items.slice(0, 4).map((item, i) => {
                  const image = courses?.get(item.courseId)?.images?.[0]?.imageUrl;
                  return <span key={item.courseId} className={cn("block aspect-video w-12 overflow-hidden rounded-sm bg-soft ring-2 ring-surface", i && "-ml-3")}>{image ? <img src={image} alt="" className="size-full object-cover" /> : null}</span>;
                })}
              </span>
              <strong className="text-base font-extrabold tabular-nums text-fg">{formatVnd(order.totalAmount)}</strong>
              <ChevronDown aria-hidden className={cn("size-4 text-fg-subtle transition-transform duration-fast max-sm:hidden", expanded && "rotate-180")} />
            </button>
            {expanded ? (
              <div className="flex flex-col gap-2 px-5 pb-4">
                {order.items.map((item) => <div key={item.courseId} className="flex justify-between gap-3 text-sm text-fg-muted"><span className="min-w-0">{item.title}</span><b className="shrink-0 font-semibold tabular-nums text-fg">{formatVnd(item.price)}</b></div>)}
                {order.voucher && order.discountAmount > 0 ? <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ok-strong"><TicketPercent aria-hidden className="size-4" />{order.voucher.code} · −{formatVnd(order.discountAmount)}</span> : null}
                <div className="mt-1 flex flex-wrap justify-end gap-2">
                  {order.status === "PENDING" ? <Button variant="ghost" disabled={busy === order.id} onClick={() => void cancel(order)}>{t("orders.cancel")}</Button> : null}
                  <Button variant={order.status === "PENDING" ? "tactile" : "secondary"} asChild><Link to={`/orders/${order.id}`}>{order.status === "PENDING" ? t("orders.pay") : t("orders.view")}</Link></Button>
                </div>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <SectionHead title={t("orders.title")} meta={list.length ? t("orders.meta", { n: total }) : undefined} headingRef={headingRef} />
      {list.length ? (
        <div role="radiogroup" aria-label={t("orders.title")} className="pf-fade-x -mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 sm:[mask-image:none]">
          {FILTERS.map((key) => <Chip key={key} role="radio" aria-checked={filter === key} pressed={filter === key} count={key === "all" ? list.length : list.filter((o) => o.status === key).length} onClick={() => { setFilter(key); setOpen(null); }}>{t(`orders.filters.${key}`)}</Chip>)}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-lg bg-surface">{body}</div>
      {orders.hasNextPage ? (
        <div className="flex justify-center">
          <Button variant="secondary" size="sm" loading={orders.isFetchingNextPage} onClick={() => void orders.fetchNextPage()} className="max-md:w-full">{t("orders.more")}</Button>
        </div>
      ) : null}
    </>
  );
}

function Status({ status }: { status: OrderStatus }) {
  const { t } = useTranslation("cart");
  if (status === "PAID") return <Badge tone="ok" size="sm"><CircleCheck aria-hidden />{t("order.statusPaid")}</Badge>;
  if (status === "PENDING") return <Badge tone="warn" size="sm"><Hourglass aria-hidden />{t("order.statusPending")}</Badge>;
  return <Badge size="sm"><CircleX aria-hidden />{t("order.statusCancelled")}</Badge>;
}

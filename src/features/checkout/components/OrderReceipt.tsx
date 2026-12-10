import { Link } from "react-router";
import { Receipt } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { OrderResponse } from "@/shared/types";
import { dateTime, orderNumber } from "../lib/order";

/**
 * The receipt beside the order band, as torn paper like the cart's ticket: the status stamped beside the title, then
 * number, time, lines, voucher and total.
 */
export function OrderReceipt({ order }: { order: OrderResponse }) {
  const { t } = useTranslation("cart");
  const [tone, status] = order.status === "PAID"
    ? ["text-ok-strong", t("order.statusPaid")]
    : order.status === "PENDING" ? ["text-warn-strong", t("order.statusPending")] : ["text-fg-subtle", t("order.statusCancelled")];
  const created = order.createdAt ?? order.paidAt;
  return (
    <aside className="relative flex flex-col gap-2.5 overflow-hidden rounded-2xl bg-surface p-6 shadow-md ring-1 ring-line max-sm:p-5">
      <h2 className="m-0 mb-1 flex flex-wrap items-center gap-2 text-base font-extrabold leading-normal text-fg">
        <Receipt aria-hidden className="size-[18px] text-brand" />{t("order.receipt")}{" "}
        <span className={cn("stamp-in ml-auto -rotate-6 rounded-lg border-2 border-current px-2 py-0.5 text-xs font-extrabold uppercase tracking-wide opacity-80", tone)}>{status}</span>
      </h2>
      <Row label={t("order.id")} value={orderNumber(order.id)} />
      {created ? <Row label={t("order.created")} value={dateTime(created)} /> : null}
      <hr className="my-1 border-0 border-t border-dashed border-line-strong" />
      {order.items.map((item) => <Row key={item.courseId} label={item.title} value={formatVnd(item.price)} />)}
      <hr className="relative my-1 overflow-visible border-0 border-t-2 border-dashed border-line" />
      {/* the tear: two notches in the page colour where the dashed line meets the edges */}
      <span aria-hidden className="relative -mt-3.5 block h-0">
        <span className="absolute -left-9 top-0 size-6 -translate-y-1/2 rounded-full bg-canvas ring-1 ring-line max-sm:-left-8" />
        <span className="absolute -right-9 top-0 size-6 -translate-y-1/2 rounded-full bg-canvas ring-1 ring-line max-sm:-right-8" />
      </span>
      {order.voucher && order.discountAmount > 0 ? <Row label={t("order.voucher", { code: order.voucher.code })} value={`−${formatVnd(order.discountAmount)}`} /> : null}
      <div className="flex items-center justify-between gap-2.5 text-[15px] font-semibold text-fg">
        <span>{t("order.total")}</span>
        <b className="text-[26px] font-extrabold leading-none tracking-[-0.02em]">{formatVnd(order.totalAmount)}</b>
      </div>
      <Link to="/user-profile?tab=purchase-history" className="mt-1 inline-flex h-12 items-center justify-center rounded-xl bg-surface text-[15px] font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("order.history")}</Link>
    </aside>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2.5 text-[13px] font-semibold leading-snug text-fg-muted">
      <span>{label}</span><b className="text-right font-bold text-fg">{value}</b>
    </div>
  );
}

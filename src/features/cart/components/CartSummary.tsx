import { useState, type ReactNode } from "react";
import { CircleAlert, Infinity as InfinityIcon, ShieldCheck, TicketPercent, TriangleAlert, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { CartLine } from "@/shared/types";
import { RollingNumber } from "@/shared/ui/RollingNumber";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { priceOf } from "../lib/cart-data";

interface CartSummaryProps {
  lines: CartLine[];
  /** the voucher in play: its code, the preview's discount once applied, or the message of a failed check */
  voucher: { code: string; discount?: number; error?: string; checking?: boolean } | null;
  /** omitted on checkout, where the voucher is read-only */
  onApply?: (code: string) => void;
  onClear?: () => void;
  blocked: { kind: "stopped" | "owned"; count: number } | null;
  title: string;
  /** A small line over the title, e.g. how many courses. */
  eyebrow?: string;
  action: ReactNode;
  children?: ReactNode;
  footnote?: ReactNode;
}

const INK = "bg-[linear-gradient(160deg,rgb(52,48,110),rgb(22,20,58)_45%,rgb(14,12,40))]";

/**
 * The sticky summary as the course page's dark ticket, torn above the total: voucher (none · applied · error),
 * original price, course discounts, voucher, total, one action.
 */
export function CartSummary({ lines, voucher, onApply, onClear, blocked, title, eyebrow, action, children, footnote }: CartSummaryProps) {
  const { t } = useTranslation("cart");
  const [draft, setDraft] = useState(voucher?.error ? voucher.code : "");
  const buyable = lines.filter((l) => l.sellable && !l.owned);
  const sold = buyable.reduce((sum, l) => sum + priceOf(l).price, 0);
  const original = buyable.reduce((sum, l) => sum + (priceOf(l).was ?? priceOf(l).price), 0);
  const discount = voucher?.discount ?? 0;
  const total = Math.max(0, sold - discount);
  const applied = voucher && voucher.discount != null && !voucher.error;

  return (
    <div className={cn("relative flex flex-col gap-3 overflow-hidden rounded-2xl p-6 text-white shadow-lg max-sm:p-5", INK)}>
      <span aria-hidden className="absolute inset-x-8 top-0 h-px bg-white/60" />
      {eyebrow ? <small className="text-xs font-extrabold uppercase tracking-wide text-pop">{eyebrow}</small> : null}
      <h2 className={cn("m-0 text-xl font-extrabold leading-normal text-white", eyebrow && "-mt-2")}>{title}</h2>
      {children}
      {applied ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-pop/15 px-3 py-2.5 text-[13px] font-bold leading-snug text-pop">
          <TicketPercent aria-hidden className="size-[18px] shrink-0" />
          <span className="min-w-0 flex-1 break-words"><b className="font-extrabold">{voucher.code}</b> · {t("voucher.applied", { amount: formatVnd(discount) })}</span>
          {onClear ? (
            <button type="button" aria-label={t("voucher.clear")} onClick={onClear} className="grid size-[26px] place-items-center rounded-lg bg-white/10 hover:bg-white/20">
              <X aria-hidden className="size-[13px]" />
            </button>
          ) : null}
        </div>
      ) : onApply ? (
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (draft.trim()) onApply(draft.trim().toUpperCase());
          }}
        >
          <span className="flex flex-wrap gap-2">
            <label className={cn("flex h-11 min-w-44 flex-1 items-center gap-2 rounded-xl bg-white/10 px-3 ring-1 ring-inset transition-shadow duration-fast focus-within:ring-white/60", voucher?.error ? "ring-bad" : "ring-white/20")}>
              <TicketPercent aria-hidden className="size-4 shrink-0 text-white/60" />
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={t("voucher.placeholder")}
                aria-label={t("voucher.placeholder")}
                aria-invalid={Boolean(voucher?.error)}
                aria-describedby={voucher?.error ? "voucher-error" : undefined}
                className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm font-semibold uppercase text-white outline-none focus:ring-0 placeholder:text-[13px] placeholder:normal-case placeholder:font-medium placeholder:text-white/50"
              />
            </label>
            <button type="submit" disabled={!draft.trim() || voucher?.checking} className="inline-flex h-11 shrink-0 items-center rounded-xl bg-white px-3.5 text-[13.5px] font-extrabold text-ink hover:bg-white/90 disabled:opacity-60">
              {t("voucher.apply")}
            </button>
          </span>
          {voucher?.error ? (
            <p id="voucher-error" className="m-0 flex gap-1.5 text-[12.5px] font-bold leading-snug text-bad-subtle">
              <CircleAlert aria-hidden className="mt-px size-[15px] shrink-0" />{voucher.error}
            </p>
          ) : null}
        </form>
      ) : null}
      <div aria-live="polite" className="flex flex-col gap-3">
        <Row label={t("summary.original")} value={formatVnd(original)} />
        {original > sold ? <Row save label={t("summary.courseDiscount")} value={`−${formatVnd(original - sold)}`} /> : null}
        {applied ? <Row save label={t("summary.voucher", { code: voucher.code })} value={`−${formatVnd(discount)}`} /> : null}
        <div className="relative mt-1 flex items-center justify-between gap-2.5 border-t-2 border-dashed border-white/25 pt-4 text-base font-semibold text-white">
          {/* the tear: two notches in the page colour where the dashed line meets the edges */}
          <span aria-hidden className="absolute -left-9 top-0 size-6 -translate-y-1/2 rounded-full bg-canvas max-sm:-left-8" />
          <span aria-hidden className="absolute -right-9 top-0 size-6 -translate-y-1/2 rounded-full bg-canvas max-sm:-right-8" />
          <span>{t("summary.total")}</span>
          <b className="text-3xl font-extrabold leading-none tracking-tight drop-shadow-sm"><RollingNumber value={total} format={formatVnd} /></b>
        </div>
      </div>
      {blocked ? (
        <div id="cart-blocked" className="flex gap-2.5 rounded-xl bg-warn-subtle p-3 text-[12.5px] font-bold leading-snug text-warn-strong">
          <TriangleAlert aria-hidden className="mt-px size-[17px] shrink-0" />
          <span>{t(blocked.kind === "stopped" ? "summary.blockedStopped" : "summary.blockedOwned", { count: blocked.count })}</span>
        </div>
      ) : null}
      {action}
      <div className="flex flex-col gap-2 pt-1 text-[12.5px] font-semibold leading-snug text-white/65 [&_svg]:size-[15px] [&_svg]:shrink-0 [&_svg]:text-pop">
        {footnote ?? (
          <>
            <span className="flex items-center gap-2"><InfinityIcon aria-hidden />{t("summary.lifetime")}</span>
            <span className="flex items-center gap-2"><ShieldCheck aria-hidden />{t("summary.safe")}</span>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, save }: { label: string; value: string; save?: boolean }) {
  return (
    <div className="flex justify-between gap-2.5 text-sm font-semibold leading-snug text-white/70">
      <span>{label}</span>
      <b className={save ? "font-extrabold text-pop" : "font-extrabold text-white"}>{value}</b>
    </div>
  );
}

/** The ticket's placeholder while the cart loads: the same dark card, its rows shimmering on ink. */
export function TicketSkeleton() {
  return (
    <div aria-hidden className={cn("skeleton-on-ink flex flex-col gap-3 rounded-2xl p-6 shadow-lg max-sm:p-5", INK)}>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-6 w-32" />
      <Skeleton className="mt-2 h-11 rounded-xl" />
      <Skeleton className="h-4" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="mt-3 h-8 w-1/2 self-end" />
      <Skeleton className="mt-1 h-13 rounded-xl" />
    </div>
  );
}

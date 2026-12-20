import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Compass, RefreshCw, ShoppingCart, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { Reveal } from "@/features/catalog/components/course/Reveal";
import { LEVEL_SECONDARY } from "@/features/checkout/lib/actions";
import { usePageTitle } from "@/shared/components/PageTitle";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { RollingNumber } from "@/shared/ui/RollingNumber";
import { StickyActionBar } from "@/shared/ui/StickyActionBar";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { CartLine } from "../components/CartLine";
import { CartSummary, TicketSkeleton } from "../components/CartSummary";
import { WishlistStrip } from "../components/WishlistStrip";
import { cartSignature, priceOf, useCartActions, useCartLines, useCartSelection, useVoucherPreview, useWishlistLines, voucherMessage } from "../lib/cart-data";

/** /cart (ui-spec-cart.md, layout CA, D57–D58): the lines, a sticky summary with the voucher, and the wishlist strip. */
export function CartPage() {
  const { t } = useTranslation(["cart", "common"]);
  usePageTitle(t("title"));
  const cart = useCartLines();
  const wishlist = useWishlistLines();
  const actions = useCartActions();
  const [code, setCode] = useState<string | null>(null);
  // the code that was accepted once: if it later fails, the voucher "dropped" rather than was "wrong"
  const [appliedOnce, setAppliedOnce] = useState<string | null>(null);

  const lines = cart.data ?? [];
  const selection = useCartSelection(lines, cart.isSuccess);
  // everything below (totals, voucher, the way to checkout) follows the ticked courses, not the whole cart
  const picked = lines.filter((l) => selection.selected.has(l.courseId));
  const pickedIds = picked.map((l) => l.courseId);
  const signature = cartSignature(picked);
  const preview = useVoucherPreview(code, signature, pickedIds);
  useEffect(() => {
    if (preview.isSuccess && code) setAppliedOnce(code);
  }, [preview.isSuccess, code]);

  const wished = new Set((wishlist.data ?? []).map((w) => w.courseId));
  const inCart = new Set(lines.map((l) => l.courseId));
  const strip = (wishlist.data ?? []).filter((w) => !inCart.has(w.courseId));
  const allPicked = selection.buyable.length > 0 && picked.length === selection.buyable.length;

  const voucher = !code ? null
    : picked.length === 0 ? { code, error: t("voucher.errors.pickFirst", { code }) }
    : preview.isPending ? { code, checking: true }
    : preview.isError ? { code, error: appliedOnce === code ? t("voucher.errors.dropped", { code }) : voucherMessage(preview.error, code, t) }
    : { code, discount: preview.data?.discountAmount ?? 0 };
  const saved = picked.reduce((sum, l) => sum + ((priceOf(l).was ?? priceOf(l).price) - priceOf(l).price), 0)
    + (voucher && "discount" in voucher && voucher.discount ? voucher.discount : 0);
  const discount = voucher && "discount" in voucher && voucher.discount ? voucher.discount : 0;
  const total = Math.max(0, picked.reduce((sum, l) => sum + priceOf(l).price, 0) - discount);

  // checkout reads the chosen courses from the address, so a link (or a reload) always means the same purchase
  const checkoutQuery = new URLSearchParams({ courses: pickedIds.join(",") });
  if (voucher && "discount" in voucher && voucher.discount != null && !("error" in voucher)) checkoutQuery.set("voucher", voucher.code);
  // the main action: in the summary from md up, pinned to the bottom with the total on a phone
  const proceed = picked.length === 0 ? (
    <span role="link" aria-disabled="true" aria-describedby="cart-pick" className="inline-flex h-[54px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-soft text-base font-extrabold text-fg-subtle">
      {t("summary.proceed")}<ArrowRight aria-hidden className="size-4" />
    </span>
  ) : (
    <Link
      viewTransition
      to={`/checkout?${checkoutQuery.toString()}`}
      className="group/go tactile inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-pop text-base font-extrabold text-on-pop [--depth:var(--color-pop-depth)]"
    >
      {t("summary.proceed")}<ArrowRight aria-hidden className="size-4 transition-transform duration-fast group-hover/go:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );

  let body;
  if (cart.isPending) {
    body = (
      <div aria-busy="true" className="mt-7">
        <Skeleton className="h-[34px] w-[200px]" /><Skeleton className="mt-2.5 h-3.5 w-[260px]" />
        <div className="mt-[22px] grid grid-cols-[minmax(0,1fr)_380px] items-start gap-6 max-lg:grid-cols-1">
          <div className="flex flex-col gap-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[126px] rounded-[20px]" />)}</div>
          <TicketSkeleton />
        </div>
      </div>
    );
  } else if (cart.isError) {
    body = (
      <StateCard
        framed
        tone="error"
        className="mx-auto mb-20 mt-16 max-w-[560px]"
        icon={<WifiOff aria-hidden />}
        title={t("error.title")}
        text={t("error.text")}
        actions={
          <>
            <button type="button" disabled={cart.isFetching} onClick={() => void cart.refetch()} className="tactile inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
              <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
            </button>
            <Link to="/courses" className={cn(LEVEL_SECONDARY, "h-11 px-4 text-sm")}>{t("error.explore")}</Link>
          </>
        }
      />
    );
  } else {
    const stripView = (
      <WishlistStrip
        items={strip}
        busy={actions.busy}
        onAdd={(courseId) => void actions.add(courseId)}
        onUnwish={(item) => void actions.unwish(item)}
      />
    );
    body = lines.length === 0 ? (
      <div className="mt-7 pb-16 max-md:pb-28">
        <h1 className="m-0 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-fg">{t("title")}</h1>
        <p className="m-0 mt-1.5 text-sm font-semibold text-fg-muted">{t("none")}</p>
        <StateCard
          framed
          headingLevel={2}
          className="mt-[22px]"
          icon={<ShoppingCart aria-hidden />}
          title={t("empty.title")}
          text={t("empty.text")}
          actions={
            <Link to="/courses" className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
              <Compass aria-hidden className="size-4" />{t("empty.explore")}
            </Link>
          }
        />
        {stripView}
      </div>
    ) : (
      <div className="mt-7 pb-16">
        <h1 className="m-0 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-fg">{t("title")}</h1>
        <p className="m-0 mt-1.5 text-sm font-semibold text-fg-muted">
          <b className="text-fg">{t("count", { n: lines.length })}</b>{saved > 0 ? t("saving", { amount: formatVnd(saved) }) : ""}
        </p>
        <div className="mt-[22px] grid grid-cols-[minmax(0,1fr)_380px] items-start gap-6 max-lg:grid-cols-1">
          <div className="flex flex-col gap-3">
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-sm font-extrabold text-fg shadow-xs ring-1 ring-line has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
              <input
                type="checkbox"
                checked={allPicked}
                disabled={selection.buyable.length === 0}
                ref={(el) => { if (el) el.indeterminate = picked.length > 0 && !allPicked; }}
                onChange={(event) => selection.setAll(event.target.checked)}
                className="size-4 cursor-pointer rounded border-line-strong text-brand focus:ring-brand/30 disabled:cursor-not-allowed"
              />
              {t("selectAll")}
              <span className="font-semibold text-fg-muted">· {t("selectedOf", { n: picked.length, total: selection.buyable.length })}</span>
            </label>
            {lines.map((line, i) => (
              <Reveal key={line.courseId} variant="row" delay={Math.min(i, 5) * 60}>
                <CartLine
                  line={line}
                  wished={wished.has(line.courseId)}
                  selected={selection.selected.has(line.courseId)}
                  onSelect={() => selection.toggle(line.courseId)}
                  busy={actions.busy === `remove:${line.courseId}` || actions.busy === `wish:${line.courseId}`}
                  onToggleWish={() => void actions.toggleWish(line.courseId, wished.has(line.courseId))}
                  onMove={() => void actions.removeLine(line, true)}
                  onRemove={() => void actions.removeLine(line)}
                />
              </Reveal>
            ))}
          </div>
          <aside className="sticky top-[88px] max-lg:static">
            <CartSummary
              eyebrow={t("summary.selectedEyebrow", { n: picked.length })}
              lines={picked}
              voucher={voucher}
              onApply={(value) => { setAppliedOnce(null); setCode(value); }}
              onClear={() => { setAppliedOnce(null); setCode(null); }}
              blocked={null}
              title={t("summary.title")}
              action={
                <>
                  {picked.length === 0 ? <p id="cart-pick" className="m-0 text-xs font-bold leading-snug text-white/80">{t("summary.pickOne")}</p> : null}
                  <div className="max-md:hidden">{proceed}</div>
                </>
              }
            />
          </aside>
        </div>
        <Reveal>{stripView}</Reveal>
        <StickyActionBar className="md:hidden">
          <span className="grid shrink-0">
            <span className="text-xs font-semibold text-fg-muted">{t("summary.totalShort")}</span>
            <b className="text-lg font-extrabold tabular-nums"><RollingNumber value={total} format={formatVnd} /></b>
          </span>
          <div className="min-w-0 flex-1">{proceed}</div>
        </StickyActionBar>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-8 max-sm:px-4">{body}</main>
      <LearnFooter compact />
    </div>
  );
}

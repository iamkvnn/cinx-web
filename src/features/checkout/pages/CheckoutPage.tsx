import { useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CircleAlert, Lock, RefreshCw, ShieldCheck, WifiOff } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { usePolicies } from "@/features/policies/api/queries";
import { policyPath } from "@/features/policies/lib/policy";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { Reveal } from "@/features/catalog/components/course/Reveal";
import { StickyActionBar } from "@/shared/ui/StickyActionBar";
import { CheckoutHeader } from "../components/CheckoutHeader";
import { useCurrentUser } from "@/features/profile/api/queries";
import { OrderApi } from "@/shared/api/endpoints/commerce-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { markBack } from "@/shared/lib/view-transition";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { CartSummary, TicketSkeleton } from "@/features/cart/components/CartSummary";
import {
  cartSignature,
  checkoutKey,
  clearCheckoutKey,
  isVoucherError,
  priceOf,
  titleOf,
  useCartLines,
  useVoucherPreview,
  voucherMessage,
} from "@/features/cart/lib/cart-data";
import { PaymentMethods } from "../components/PaymentMethods";
import type { PaymentMethod } from "../lib/payment";

/** /checkout?voucher= (ui-spec-cart.md): learner, payment method (carried to the order page), courses, and "Đặt hàng". */
export function CheckoutPage() {
  const { t } = useTranslation(["cart", "common"]);
  usePageTitle(t("checkout.title"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const code = params.get("voucher")?.trim().toUpperCase() || null;
  const { data: user } = useCurrentUser();
  const cart = useCartLines();
  const policies = usePolicies();
  // `courses` names what the cart page ticked; without it (an old link, the mobile app) the whole cart is bought
  const asked = params.get("courses")?.split(",").map((id) => id.trim()).filter(Boolean) ?? [];
  const everyLine = cart.data ?? [];
  const lines = asked.length ? everyLine.filter((l) => asked.includes(l.courseId)) : everyLine;
  const courseIds = asked.length ? lines.map((l) => l.courseId) : undefined;
  const signature = cartSignature(lines);
  const preview = useVoucherPreview(code, signature, courseIds);
  // a retry keeps its key only for the same account, courses, scope (list or whole cart) and voucher actually sent
  const keyScope = [user?.userId ?? "", courseIds ? "list" : "all", signature, code && preview.isSuccess ? code : ""].join("|");
  const [method, setMethod] = useState<PaymentMethod>("vnpay");
  const [placing, setPlacing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function place() {
    setPlacing(true);
    setError(null);
    try {
      const order = (await OrderApi.checkout({ ...(code && preview.isSuccess ? { voucherCode: code } : {}), ...(courseIds ? { courseIds } : {}) }, checkoutKey(keyScope))).data;
      clearCheckoutKey(keyScope);
      // a view transition swaps the route only after its snapshot, so the emptied cart can render here first
      if (order) {
        setLeaving(true);
        void navigate(`/orders/${order.id}?method=${method}`, { replace: true, viewTransition: true });
      }
      void queryClient.invalidateQueries({ queryKey: ["cart"] });
    } catch (failure) {
      const apiError = toApiError(failure);
      if (!apiError) {
        // network: keep the key, so pressing again replays the same checkout instead of creating a second order
        setError(t("checkout.errors.other"));
      } else if (apiError.code === "COURSE_UNAVAILABLE_FOR_PURCHASE" || apiError.code === "COURSE_ALREADY_OWNED") {
        clearCheckoutKey(keyScope);
        setError(t(`checkout.errors.${apiError.code}`));
      } else if (isVoucherError(failure) || apiError.status === 404) {
        clearCheckoutKey(keyScope);
        setError(t("checkout.errors.voucher", { message: voucherMessage(failure, code ?? "", t) }));
      } else {
        setError(t("checkout.errors.other"));
      }
    } finally {
      setPlacing(false);
    }
  }

  let body: ReactNode;
  if (cart.isPending || (code && preview.isPending && lines.length > 0)) {
    body = (
      <div aria-busy="true" className="mt-7 grid grid-cols-[minmax(0,1fr)_380px] items-start gap-6 max-lg:grid-cols-1">
        <div className="flex flex-col gap-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[140px] rounded-[24px]" />)}</div>
        <TicketSkeleton />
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
          <button type="button" disabled={cart.isFetching} onClick={() => void cart.refetch()} className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
            <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
          </button>
        }
      />
    );
  } else if (!leaving && (lines.length === 0 || lines.some((l) => !l.sellable || l.owned))) {
    // nothing to buy, or a line the cart must resolve first
    return <Navigate to="/cart" replace />;
  } else if (code && preview.isError) {
    // the voucher stopped applying since the cart: back to the cart, which shows why
    return <Navigate to="/cart" replace />;
  } else {
    const discount = code && preview.data ? preview.data.discountAmount : undefined;
    // in the summary from md up; pinned to the bottom on a phone, where the summary sits below the lines
    const placeButton = (
    <button
      type="button"
      disabled={placing}
      onClick={() => void place()}
      className={cn("tactile inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-pop text-base font-extrabold text-on-pop [--depth:var(--color-pop-depth)] disabled:opacity-80")}
    >
      {placing ? (
        <><span aria-hidden className="size-[18px] animate-spin rounded-full border-[2.5px] border-on-pop/25 border-t-on-pop motion-reduce:animate-none" />{t("checkout.placing")}</>
      ) : (
        <><Lock aria-hidden className="size-4" />{t("checkout.place", { total: formatVnd(Math.max(0, lines.reduce((s, l) => s + priceOf(l).price, 0) - (discount ?? 0))) })}</>
      )}
    </button>
    );
    body = (
      <div className="mt-7 pb-16 max-md:pb-28">
        <Link viewTransition onClick={markBack} to="/cart" className="mb-3.5 inline-flex min-h-6 items-center gap-1.5 text-[13.5px] font-extrabold text-brand hover:underline">
          <ArrowLeft aria-hidden className="size-[15px]" />{t("checkout.back")}
        </Link>
        <h1 className="m-0 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-fg">{t("checkout.title")}</h1>
        <p className="m-0 mt-1.5 text-sm font-semibold text-fg-muted">{t("checkout.sub")}</p>
        <div className="mt-[22px] grid grid-cols-[minmax(0,1fr)_380px] items-start gap-6 max-lg:grid-cols-1">
          <div className="flex flex-col gap-3">
            <Block n={1} title={t("checkout.learner")}>
              <div className="grid grid-cols-2 gap-2.5 max-sm:grid-cols-1">
                <span className="rounded-[14px] bg-soft px-3.5 py-3 text-xs font-semibold text-fg-subtle">{t("checkout.name")}<b className="mt-1 block text-sm font-bold text-fg">{user?.name ?? "—"}</b></span>
                <span className="rounded-[14px] bg-soft px-3.5 py-3 text-xs font-semibold text-fg-subtle">{t("checkout.email")}<b className="mt-1 block truncate text-sm font-bold text-fg">{user?.email ?? "—"}</b></span>
              </div>
            </Block>
            <Block n={2} title={t("checkout.method")}>
              <PaymentMethods value={method} onChange={setMethod} />
            </Block>
            <Block n={3} title={t("checkout.courses", { n: lines.length })}>
              {lines.map((line) => (
                <div key={line.courseId} className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 text-[12.5px] font-semibold text-fg-muted">
                  <span className="block aspect-video overflow-hidden rounded-[9px] bg-soft">{line.course?.images?.[0]?.imageUrl ? <img src={line.course.images[0].imageUrl} alt="" className="size-full object-cover" /> : null}</span>
                  <span className="min-w-0"><b className="block truncate text-[13.5px] font-extrabold text-fg">{titleOf(line, t("line.untitled"))}</b>{line.course?.instructor?.name}</span>
                  <strong className="text-sm font-extrabold text-fg">{formatVnd(priceOf(line).price)}</strong>
                </div>
              ))}
            </Block>
          </div>
          <aside className="sticky top-[88px] max-lg:static">
            <CartSummary
              eyebrow={t("count", { n: lines.length })}
              lines={lines}
              voucher={code && discount != null ? { code, discount } : null}
              blocked={null}
              title={t("checkout.order")}
              footnote={<span className="flex items-center gap-2"><ShieldCheck aria-hidden /><span><Trans t={t} i18nKey="checkout.terms" components={{ a: <a href={policyPath(policies.data, "TERMS")} target="_blank" rel="noopener" className="font-bold text-white underline underline-offset-2" /> }} /></span></span>}
              action={
                <>
                  {error ? (
                    <div role="alert" className="flex gap-2.5 rounded-[14px] bg-bad-subtle p-3 text-[12.5px] font-bold leading-snug text-[#991b1b] shadow-[inset_0_0_0_1px_#fecaca]">
                      <CircleAlert aria-hidden className="mt-px size-[17px] shrink-0" />
                      <span><b className="block font-extrabold">{t("checkout.errorTitle")}</b>{error}</span>
                    </div>
                  ) : null}
                  <div className="max-md:hidden">{placeButton}</div>
                </>
              }
            />
          </aside>
        </div>
        <StickyActionBar className="md:hidden">
          <div className="min-w-0 flex-1">{placeButton}</div>
        </StickyActionBar>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <CheckoutHeader step={2} />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-8 max-sm:px-4">{body}</main>
      <LearnFooter compact />
    </div>
  );
}

/** A numbered checkout block; the three enter one after another. */
function Block({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <Reveal variant="row" delay={(n - 1) * 60}>
      <section className="flex flex-col gap-3.5 rounded-2xl bg-surface p-6 shadow-xs ring-1 ring-line max-sm:p-5">
        <h2 className="m-0 flex flex-wrap items-center gap-2.5 text-[17px] font-extrabold leading-normal text-fg">
          <em aria-hidden className="grid size-[26px] place-items-center rounded-full bg-brand text-[13px] font-extrabold not-italic text-white">{n}</em>
          {title}
        </h2>
        {children}
      </section>
    </Reveal>
  );
}

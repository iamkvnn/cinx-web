import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleX, Compass, Hourglass, Play, QrCode, RefreshCw, SearchX, ShoppingCart, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { Reveal } from "@/features/catalog/components/course/Reveal";
import { cn } from "@/shared/lib/utils";
import { CheckoutHeader } from "../components/CheckoutHeader";
import { useCurrentUser } from "@/features/profile/api/queries";
import { OrderApi } from "@/shared/api/endpoints/commerce-api";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import type { CourseResponse, OrderResponse } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { useCartActions } from "@/features/cart/lib/cart-data";
import { OrderReceipt } from "../components/OrderReceipt";
import { PaymentMethods } from "../components/PaymentMethods";
import { LEVEL_SECONDARY } from "../lib/actions";
import { dateTime, orderNumber } from "../lib/order";
import { methodFromParam, PROVIDER_OF } from "../lib/payment";

const POLL_MS = 3000;
const POLL_FOR_MS = 10 * 60 * 1000;

/**
 * /orders/:orderId?method= (ui-spec-cart.md): paid → "Vào học"; pending → pick a gateway and pay, or cancel; cancelled → add back.
 * It is also where the gateways send the browser back to, so a pending order keeps polling until the signed webhook lands.
 */
export function OrderPage() {
  const { t } = useTranslation(["cart", "common"]);
  usePageTitle(t("order.receipt"));
  const { orderId = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const actions = useCartActions();
  const { data: user } = useCurrentUser();
  const since = useRef(0);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState(() => methodFromParam(params.get("method")));

  const order = useQuery({
    queryKey: ["orders", orderId],
    queryFn: async ({ signal }) => (await OrderApi.getOrder(orderId, { signal })).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    // poll while pending and the tab is visible, for ten minutes; then the page offers "Làm mới"
    refetchInterval: (query) => (query.state.data?.status === "PENDING" && !stale ? POLL_MS : false),
    refetchIntervalInBackground: false,
  });
  const courses = useQuery({
    queryKey: ["orders", orderId, "courses"],
    queryFn: () => fetchCoursesById((order.data?.items ?? []).map((i) => i.courseId)),
    enabled: Boolean(order.data?.items.length),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (order.data?.status !== "PENDING" || stale) return;
    if (!since.current) since.current = Date.now();
    const timer = window.setTimeout(() => setStale(true), Math.max(0, POLL_FOR_MS - (Date.now() - since.current)));
    return () => window.clearTimeout(timer);
  }, [order.data?.status, stale]);

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [order.data?.status]);

  async function cancel(current: OrderResponse) {
    const ok = await confirm({
      title: t("order.confirmTitle", { id: orderNumber(current.id) }),
      message: `${current.voucher ? t("order.confirmVoucher", { code: current.voucher.code }) : ""}${t("order.confirmText")}`,
      confirmText: t("order.cancel"),
      cancelText: t("order.keep"),
      type: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const updated = (await OrderApi.cancel(current.id)).data;
      if (updated) queryClient.setQueryData(["orders", orderId], updated);
    } catch (error) {
      if (toApiError(error)?.status === 400) await order.refetch();
      else addToast(t("toast.cancelFailed"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function pay(current: OrderResponse) {
    setBusy(true);
    try {
      const link = (await OrderApi.createPayment(current.id, PROVIDER_OF[method])).data;
      if (!link?.paymentUrl) throw new Error("no payment link");
      // the page is left for the gateway, so busy stays on until the browser navigates
      window.location.assign(link.paymentUrl);
    } catch (error) {
      const status = toApiError(error)?.status;
      // 400 and 409: this gateway or this order cannot be paid now; the refreshed order shows which
      if (status === 400 || status === 409) {
        addToast(t("toast.payUnavailable"), "error");
        await order.refetch();
      } else {
        addToast(t("toast.payFailed"), "error");
      }
      setBusy(false);
    }
  }

  async function readd(current: OrderResponse) {
    setBusy(true);
    const skipped: string[] = [];
    let added = 0;
    for (const item of current.items) {
      if (await actions.add(item.courseId, true)) added++;
      else skipped.push(item.title);
    }
    await actions.refresh();
    setBusy(false);
    if (added) addToast(t("toast.readded", { n: added }), "success");
    if (skipped.length) addToast(t("toast.readdSkipped", { titles: skipped.join(", ") }), "error");
    void navigate("/cart");
  }

  let body: ReactNode;
  if (order.isPending) {
    body = (
      <div aria-busy="true" aria-label={t("order.loading")} className="mt-7 grid grid-cols-[minmax(0,1fr)_380px] items-start gap-[22px] max-lg:grid-cols-1">
        <Skeleton className="h-[360px] rounded-[28px]" /><Skeleton className="h-[360px] rounded-[24px]" />
      </div>
    );
  } else if (order.isError || !order.data) {
    // a failed fetch has no data either, so only a 404 or an empty success means the order is missing
    const missing = toApiError(order.error)?.status === 404 || (!order.isError && !order.data);
    body = (
      <StateCard
        framed
        tone={missing ? "neutral" : "error"}
        className="mx-auto mb-20 mt-16 max-w-[560px]"
        icon={missing ? <SearchX aria-hidden /> : <WifiOff aria-hidden />}
        title={missing ? t("order.notFoundTitle") : t("order.errorTitle")}
        text={missing ? t("order.notFoundText") : t("order.errorText")}
        actions={missing ? (
          <Link to="/user-profile?tab=purchase-history" className="tactile inline-flex h-11 items-center rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">{t("order.history")}</Link>
        ) : (
          <button type="button" onClick={() => void order.refetch()} className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
            <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
          </button>
        )}
      />
    );
  } else {
    const current = order.data;
    const images = courses.data ?? new Map<string, CourseResponse>();
    const name = user?.name?.trim().split(/\s+/).pop() ?? "";
    let band: ReactNode;
    if (current.status === "PAID") {
      band = (
        <section className="relative flex flex-col gap-2.5 overflow-hidden rounded-2xl p-[30px] text-white shadow-[0_18px_44px_rgba(67,56,202,.28)] max-sm:p-5" style={{ background: "radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--color-brand) 85%, #7c3aed) 0%, var(--color-ink) 65%)" }}>
          <span aria-hidden className="pointer-events-none absolute inset-0">
            <span className="aurora-drift absolute -right-24 -top-32 size-96 rounded-full bg-ai opacity-30 blur-3xl" />
            <span className="aurora-drift-alt absolute -bottom-40 right-1/4 size-80 rounded-full bg-pop opacity-15 blur-3xl" />
          </span>
          {/* positioned after the glow, so the content paints above it */}
          <div className="relative flex flex-col gap-2.5">
          <span aria-hidden className="animate-badge-pop relative grid size-[58px] place-items-center rounded-[18px] bg-pop text-on-pop shadow-[0_5px_0_var(--color-pop-depth)]">
            <span className="check-ripple absolute inset-0 rounded-2xl ring-4 ring-pop" />
            <Check className="size-[30px]" />
          </span>
          <small className="text-[11.5px] font-extrabold tracking-[.06em] text-pop">{t("order.paidEyebrow")}</small>
          <h1 ref={heading} tabIndex={-1} className="m-0 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-white outline-none">{name ? t("order.paidTitle", { name }) : t("order.paidTitleNoName")}</h1>
          <p className="m-0 text-sm font-semibold leading-relaxed text-white/80">{t("order.paidText", { n: current.items.length })}</p>
          {current.items.map((item, i) => (
            <Reveal key={item.courseId} variant="row" delay={200 + Math.min(i, 5) * 80}>
            <div className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-xl bg-white/[.08] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)] transition-colors duration-base hover:bg-white/[.12] max-sm:grid-cols-[72px_minmax(0,1fr)]">
              <span className="block aspect-video overflow-hidden rounded-[10px] bg-white/10">{images.get(item.courseId)?.images?.[0]?.imageUrl ? <img src={images.get(item.courseId)!.images![0].imageUrl} alt="" className="size-full object-cover" /> : null}</span>
              <span className="min-w-0"><b className="block truncate text-[14.5px] font-extrabold">{item.title}</b><span className="mt-[3px] block text-xs font-semibold text-white/65">{images.get(item.courseId)?.instructor?.name}</span></span>
              <Link viewTransition to={`/learning/${item.courseId}`} aria-label={t("order.lessons", { title: item.title })} className="inline-flex h-[38px] items-center gap-1.5 rounded-xl bg-pop px-3.5 text-[13px] font-extrabold text-on-pop max-sm:col-span-2 max-sm:justify-center">
                <Play aria-hidden className="size-3.5" />{t("order.learn")}
              </Link>
            </div>
            </Reveal>
          ))}
          </div>
        </section>
      );
    } else if (current.status === "PENDING") {
      band = (
        <section className="relative flex flex-col gap-3.5 overflow-hidden rounded-2xl bg-surface p-7 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] max-sm:p-5">
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-warn" />
          <span aria-hidden className="grid size-[58px] place-items-center rounded-[18px] bg-[#fef3c7] text-warn-strong"><Hourglass className="hourglass-turn size-7" /></span>
          <small className="text-[11.5px] font-extrabold tracking-[.06em] text-warn-strong">{t("order.pendingEyebrow")}</small>
          <h1 ref={heading} tabIndex={-1} className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-fg outline-none">{t("order.pendingTitle")}</h1>
          <p className="m-0 text-sm font-semibold leading-relaxed text-fg-muted">{t("order.pendingText", { n: current.items.length })}</p>
          <OrderSteps />
          <PaymentMethods value={method} onChange={setMethod} />
          <div className="grid grid-cols-2 gap-2.5 sm:w-max [&>*]:justify-center">
            <button type="button" disabled={busy} onClick={() => void pay(current)} className="tactile inline-flex h-12 items-center gap-2 rounded-xl bg-pop px-5 text-base font-extrabold text-on-pop [--depth:var(--color-pop-depth)] disabled:opacity-60">
              <QrCode aria-hidden className="size-[18px]" />{t("order.pay")}
            </button>
            <button type="button" disabled={busy} onClick={() => void cancel(current)} className={cn(LEVEL_SECONDARY, "h-12 px-5 text-base")}>{t("order.cancel")}</button>
          </div>
          <span role="status" className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-fg-subtle">
            {stale ? (
              <>{t("order.stopped")}<button type="button" onClick={() => { since.current = 0; setStale(false); void order.refetch(); }} className="font-extrabold text-brand hover:underline">{t("order.refresh")}</button></>
            ) : (
              <><RefreshCw aria-hidden className="size-[15px]" />{t("order.polling")}</>
            )}
          </span>
        </section>
      );
    } else {
      band = (
        <section className="flex flex-col gap-3 rounded-2xl bg-surface p-7 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] max-sm:p-5">
          <span aria-hidden className="grid size-[58px] place-items-center rounded-[18px] bg-soft text-fg-muted"><CircleX className="size-7" /></span>
          <h1 ref={heading} tabIndex={-1} className="m-0 text-[28px] font-extrabold leading-tight text-fg outline-none">{t("order.cancelledTitle")}</h1>
          <p className="m-0 text-sm font-semibold leading-relaxed text-fg-muted">
            {current.cancelledAt ? t("order.cancelledText", { time: dateTime(current.cancelledAt) }) : t("order.cancelledTextNoTime")}
          </p>
          {/* stacked full width on a phone, side by side from sm: same height either way */}
          <div className="grid gap-2.5 sm:w-max sm:grid-cols-2 [&>*]:justify-center">
            <button type="button" disabled={busy} onClick={() => void readd(current)} className="tactile inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-5 text-base font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
              <ShoppingCart aria-hidden className="size-[18px]" />{t("order.readd")}
            </button>
            <Link to="/courses" className={cn(LEVEL_SECONDARY, "h-12 px-5 text-base")}>
              <Compass aria-hidden className="size-[18px]" />{t("order.explore")}
            </Link>
          </div>
        </section>
      );
    }
    body = (
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)_380px] items-start gap-[22px] pb-16 max-lg:grid-cols-1">
        <Reveal variant="scale">{band}</Reveal>
        <Reveal variant="right" delay={120}><OrderReceipt order={current} /></Reveal>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <CheckoutHeader step={order.data?.status === "PAID" ? 3 : 2} />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-8 max-sm:px-4">{body}</main>
      <LearnFooter compact />
    </div>
  );
}

/** Where a pending order stands: placed (done), payment (now, pulsing), learning (next). */
function OrderSteps() {
  const { t } = useTranslation("cart");
  const steps = [
    { label: t("order.stepPlaced"), state: "done" },
    { label: t("order.stepPay"), state: "now" },
    { label: t("order.stepLearn"), state: "next" },
  ] as const;
  return (
    <ol aria-label={t("order.stepsLabel")} className="m-0 flex list-none items-center gap-2 p-0 text-sm font-bold">
      {steps.map((step, i) => (
        <li key={step.label} aria-current={step.state === "now" ? "step" : undefined} className={cn("flex min-w-0 items-center gap-2", i > 0 && "flex-1")}>
          {i > 0 ? <span aria-hidden className={cn("h-0.5 min-w-4 flex-1 rounded-full", step.state === "next" ? "bg-line" : "bg-warn")} /> : null}
          <span className={cn("relative grid size-6 shrink-0 place-items-center rounded-full text-xs", step.state === "done" ? "bg-ok-strong text-white" : step.state === "now" ? "bg-warn-strong text-white" : "bg-soft text-fg-subtle")}>
            {step.state === "now" ? <span aria-hidden className="absolute inset-0 rounded-full bg-warn opacity-60 motion-safe:animate-ping" /> : null}
            {step.state === "done" ? <Check aria-hidden className="size-3.5" /> : <span className="relative">{i + 1}</span>}
          </span>
          {/* a phone has room for the current label only */}
          <span className={cn("truncate", step.state === "next" ? "text-fg-subtle" : "text-fg", step.state !== "now" && "max-sm:sr-only")}>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

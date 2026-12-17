import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Sparkles, WifiOff } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { login, register, selectRoles, useAuthStore, useOnboardingStatus } from "@/features/auth";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { formatVnd, localeOf } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import type { PublishedPlan } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { planKeys, useMySubscription, usePlans, useSubscriptionCommands, useUsage } from "../api/queries";
import { CycleSwitch } from "../components/CycleSwitch";
import { PlanBanner } from "../components/PlanBanner";
import { PlanCards } from "../components/PlanCards";
import { PlanCompare } from "../components/PlanCompare";
import { PlanStrip } from "../components/PlanStrip";
import { primaryButton } from "../components/plans-ui";
import { formatPlanDate } from "../lib/format";
import {
  clearCheckout,
  hasYearly,
  holdsPlan,
  isFree,
  LINE_CODE,
  offerFor,
  priceOf,
  readCheckout,
  recommendedOf,
  rememberCheckout,
  savingPercent,
  type ActionContext,
  type Cycle,
  type PlanAction,
  type PlanLine,
} from "../lib/plans";

/** How long the page waits for the provider to confirm a payment before offering Làm mới. */
const CONFIRM_TIMEOUT_MS = 10 * 60_000;

/**
 * /plans, public. A signed-in user also gets "Gói của tôi" on the left; the table of plans is on the right
 * (ui-spec.md, layout PB). Line, cycle and the return from payment live in the URL.
 */
export function PlansRoute() {
  const { t, i18n } = useTranslation("plans");
  const [params, setParams] = useSearchParams();
  const roles = useAuthStore(selectRoles);
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const client = useQueryClient();
  usePageTitle(t("title"));

  const signedIn = useOnboardingStatus() === "done";
  const isInstructor = roles.includes("INSTRUCTOR");
  const cycle: Cycle = params.get("cycle") === "year" ? "year" : "month";
  const line: PlanLine = isInstructor && params.get("tab") === "creator" ? "creator" : "learner";
  const locale = localeOf(i18n.language);

  const plans = usePlans(locale);
  const returning = params.get("checkout") === "return";
  const memo = useMemo(() => (returning ? readCheckout() : null), [returning]);
  const [timedOut, setTimedOut] = useState(false);
  const polling = returning && Boolean(memo) && !timedOut;
  const subscription = useMySubscription(signedIn, polling);
  const commands = useSubscriptionCommands();

  const allPlans = useMemo(() => plans.data ?? [], [plans.data]);
  // cheapest first, so the free plan leads the table whatever order the server lists them in
  const shown = useMemo(
    () => allPlans.filter((plan) => plan.productLine === LINE_CODE[line]).sort((a, b) => (priceOf(a, "month") ?? 0) - (priceOf(b, "month") ?? 0)),
    [allPlans, line],
  );
  const current = holdsPlan(subscription.data) ? subscription.data : null;
  const currentPlan = current ? allPlans.find((plan) => plan.code === current.planCode) : undefined;
  const usage = useUsage(signedIn && Boolean(current));
  const confirmed = Boolean(memo && subscription.data?.planCode === memo.target);
  const waiting = polling && !confirmed;
  const billingOff = allPlans.some((plan) => !isFree(plan) && !plan.purchasable);

  // The provider confirmed the payment: say so once and leave the return state
  useEffect(() => {
    if (!returning || !memo || !confirmed) return;
    clearCheckout();
    addToast(t("toast.upgraded", { name: allPlans.find((plan) => plan.code === memo.target)?.name ?? memo.target }), "success");
    setParams((p) => {
      p.delete("checkout");
      return p;
    }, { replace: true, preventScrollReset: true });
  }, [returning, memo, confirmed, allPlans, addToast, setParams, t]);

  useEffect(() => {
    if (!polling || !memo) return;
    const left = CONFIRM_TIMEOUT_MS - (Date.now() - memo.at);
    if (left <= 0) {
      setTimedOut(true);
      return;
    }
    const id = setTimeout(() => setTimedOut(true), left);
    return () => clearTimeout(id);
  }, [polling, memo]);

  const setParam = (key: string, value: string | null) =>
    setParams((p) => {
      if (value) p.set(key, value);
      else p.delete(key);
      return p;
    }, { replace: true, preventScrollReset: true });

  const failed = (error: unknown) => addToast(toApiError(error)?.code === "PLAN_OR_PRICE_UNAVAILABLE" ? t("error.billingClosed") : t("error.action"), "error");
  const refreshMe = () => client.invalidateQueries({ queryKey: planKeys.me });
  const per = cycle === "year" ? t("cycle.perYear") : t("cycle.perMonth");

  /** Wait for the provider after a change that starts on payment: the same return state as a checkout. */
  function waitForPayment(target: PublishedPlan) {
    rememberCheckout(current?.planCode ?? null, target.code);
    setTimedOut(false);
    setParam("checkout", "return");
  }

  async function askCancel() {
    if (!current) return;
    const name = currentPlan?.name ?? current.planCode;
    const date = formatPlanDate(current.currentPeriodEnd);
    const ok = await confirm({ title: t("dialog.cancelTitle", { name }), message: t("dialog.cancelText", { date }), confirmText: t("dialog.cancelConfirm"), cancelText: t("dialog.cancelKeep"), type: "danger" });
    if (!ok) return;
    try {
      await commands.cancel.mutateAsync();
      addToast(t("toast.cancelled", { date }), "success");
    } catch (error) {
      failed(error);
    }
  }

  async function undoScheduled() {
    try {
      await commands.undoScheduled.mutateAsync();
      addToast(t("toast.scheduledUndone", { name: currentPlan?.name ?? current?.planCode ?? "" }), "success");
    } catch (error) {
      failed(error);
    }
  }

  async function resume() {
    try {
      await commands.resume.mutateAsync();
      addToast(t("toast.resumed"), "success");
    } catch (error) {
      failed(error);
    }
  }

  /** A plan set to end is kept by a change: ask first, and tell the backend to un-cancel it. Null means the user declined. */
  async function confirmKeeping(force = false): Promise<boolean | null> {
    if (!force && !current?.cancelAtPeriodEnd) return false;
    const ok = await confirm({
      title: t("dialog.keepTitle"),
      message: t("dialog.keepText", { name: currentPlan?.name ?? current?.planCode ?? "", date: formatPlanDate(current?.currentPeriodEnd) }),
      confirmText: t("dialog.keepConfirm"),
      cancelText: t("dialog.dismiss"),
      type: "info",
    });
    return ok ? true : null;
  }

  /** The plan may have been set to end since the page loaded: the backend then answers 409, and the same confirm leads to a retry with the flag. */
  async function changeKeeping(offerId: string, resume: boolean) {
    try {
      await commands.change.mutateAsync({ offerId, resume });
    } catch (error) {
      if (resume || toApiError(error)?.code !== "SUBSCRIPTION_CANCEL_PENDING") throw error;
      const ok = await confirmKeeping(true);
      if (ok === null) return;
      await commands.change.mutateAsync({ offerId, resume: true });
    }
  }

  async function onAction(plan: PublishedPlan, action: PlanAction) {
    if (action === "signin") return void login("/plans");
    if (action === "register") return void register("/plans");
    if (action === "cancel") return void askCancel();
    const offer = offerFor(plan, cycle);
    if (!offer) return;
    const price = formatVnd(priceOf(plan, cycle) ?? 0);

    if (action === "downgrade") {
      const ok = await confirm({
        title: t("dialog.downgradeTitle", { name: plan.name }),
        message: t("dialog.downgradeText", { from: currentPlan?.name ?? current?.planCode ?? "", date: formatPlanDate(current?.currentPeriodEnd), to: plan.name, price, per }),
        confirmText: t("dialog.downgradeConfirm"),
        cancelText: t("dialog.downgradeKeep", { name: currentPlan?.name ?? "" }),
        type: "warning",
      });
      if (!ok) return;
      const resume = await confirmKeeping();
      if (resume === null) return;
      try {
        await changeKeeping(offer.offerId, resume);
        addToast(t("toast.changed"), "success");
      } catch (error) {
        failed(error);
      }
      return;
    }

    // upgrade, choose, switch: a free target needs no payment; a paid one is a checkout, or a provider-side change from a paid plan
    const free = isFree(plan);
    const ok = await confirm({
      title: free ? t("dialog.switchTitle", { name: plan.name }) : t("dialog.upgradeTitle", { name: plan.name }),
      message: free ? t("dialog.switchText") : t("dialog.upgradeText", { price, per }),
      confirmText: free ? t("dialog.switchConfirm") : t("dialog.upgradeConfirm"),
      cancelText: t("dialog.dismiss"),
      type: "info",
    });
    if (!ok) return;
    try {
      if (current && currentPlan && !isFree(currentPlan) && !free) {
        const resume = await confirmKeeping();
        if (resume === null) return;
        await changeKeeping(offer.offerId, resume);
        waitForPayment(plan);
        return;
      }
      const session = await commands.checkout.mutateAsync(offer.offerId);
      if (session?.checkoutUrl) {
        rememberCheckout(current?.planCode ?? null, plan.code);
        window.location.assign(session.checkoutUrl);
        return;
      }
      await refreshMe();
      addToast(t("toast.changed"), "success");
    } catch (error) {
      failed(error);
    }
  }

  if (plans.isPending) return <PlansShell><PlansSkeleton signedIn={signedIn} /></PlansShell>;

  if (plans.isError) {
    return (
      <PlansShell>
        <StateCard
          tone="error"
          icon={<WifiOff />}
          title={t("error.loadTitle")}
          text={t("error.loadText")}
          actions={<button type="button" onClick={() => void plans.refetch()} className={cn(primaryButton, "w-auto!")}><RefreshCw className="size-4" aria-hidden />{t("error.retry")}</button>}
          className="py-24"
        />
      </PlansShell>
    );
  }

  if (shown.length === 0) {
    return <PlansShell><StateCard icon={<Sparkles />} title={t("empty.title")} text={t("empty.text")} className="py-24" /></PlansShell>;
  }

  const ctx: ActionContext = { signedIn, current, currentPlan, pending: waiting, busy: commands.busy };
  const ending = current?.cancelAtPeriodEnd;
  const grace = current && (current.billingStatus === "GRACE" || current.billingStatus === "PAST_DUE");
  const holdName = currentPlan?.name ?? current?.planCode ?? "";
  const endDate = formatPlanDate(current?.currentPeriodEnd);

  const banners: ReactNode[] = [];
  if (waiting) banners.push(<PlanBanner key="pending" tone="busy">{t("banner.pending")}</PlanBanner>);
  if (returning && memo && timedOut && !confirmed) {
    banners.push(
      <PlanBanner
        key="timeout"
        tone="warn"
        action={<button type="button" onClick={() => { rememberCheckout(memo.before, memo.target); setTimedOut(false); void refreshMe(); }}>{t("banner.refresh")}</button>}
      >
        {t("banner.timeout")}
      </PlanBanner>,
    );
  }
  if (billingOff) banners.push(<PlanBanner key="off" tone="info">{t("banner.billingOff")}</PlanBanner>);
  if (ending) {
    banners.push(
      <PlanBanner key="ending" tone="warn" action={<button type="button" onClick={() => void resume()}>{t("action.resume")}</button>}>
        {t("banner.ending", { name: holdName, date: endDate })}
      </PlanBanner>,
    );
  }
  if (grace) banners.push(<PlanBanner key="grace" tone="warn">{t("banner.grace", { name: holdName })}</PlanBanner>);

  // an instructor picks the line; the cycle switch lives in the header for both
  const lineTabs = isInstructor ? (
    <div role="tablist" aria-label={t("tabs.label")} className="mb-4 flex gap-1">
      {(["learner", "creator"] as const).map((value) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={line === value}
          onClick={() => setParam("tab", value === "creator" ? "creator" : null)}
          className={cn("min-h-10 rounded-md px-4 text-sm font-bold", line === value ? "bg-brand-subtle text-brand" : "text-fg-muted hover:text-fg")}
        >
          {t(`tabs.${value}`)}
        </button>
      ))}
    </div>
  ) : null;
  const featured = recommendedOf(shown);
  const act = (plan: PublishedPlan, action: PlanAction) => void onAction(plan, action);

  return (
    <PlansShell>
      <header className="flex flex-wrap items-end gap-x-8 gap-y-5 pb-8 pt-12">
        <div className="min-w-0 flex-1">
          <h1 className="m-0 mb-2 text-4xl font-extrabold leading-tight tracking-tight max-sm:text-3xl">{t("hero.title")}</h1>
          <p className="m-0 max-w-prose text-lg leading-relaxed text-fg-muted">{t("hero.sub")}</p>
        </div>
        {hasYearly(shown) ? (
          <span className="max-sm:w-full">
            <CycleSwitch value={cycle} onChange={(next) => setParam("cycle", next === "year" ? "year" : null)} savingPercent={savingPercent(shown)} />
          </span>
        ) : null}
      </header>
      {banners.length > 0 ? <div className="mb-5 grid gap-3">{banners}</div> : null}
      {signedIn ? (
        <div className="mb-8">
          <PlanStrip
            status={subscription.isPending ? "loading" : subscription.isError ? "error" : "ready"}
            subscription={current}
            plan={currentPlan}
            usage={usage.data}
            pending={waiting}
            busy={commands.busy}
            onCancel={() => void askCancel()}
            onResume={() => void resume()}
            scheduledPlan={allPlans.find((plan) => plan.code === current?.scheduledChange?.planCode)}
            onUndoScheduled={() => void undoScheduled()}
            onRetry={() => void subscription.refetch()}
          />
        </div>
      ) : null}
      {lineTabs}
      <PlanCards plans={shown} cycle={cycle} ctx={ctx} featured={featured} onAction={act} />
      <div className="mt-12">
        <PlanCompare plans={shown} cycle={cycle} ctx={ctx} featured={featured} title={t("cards.compareTitle")} onAction={act} />
      </div>
      <p className="mx-1 mb-20 mt-4 text-sm leading-relaxed text-fg-subtle">{t("note")}</p>
    </PlansShell>
  );
}

function PlansShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-8 pb-4 max-sm:px-4">{children}</main>
      <LearnFooter />
    </div>
  );
}

function PlansSkeleton({ signedIn }: { signedIn: boolean }) {
  return (
    <div aria-busy className="pt-12">
      <Skeleton className="h-10 w-96 max-w-full" />
      <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      {signedIn ? <Skeleton className="mt-8 h-24 w-full rounded-xl" /> : null}
      <div className="mt-8 grid gap-5 md:grid-cols-3 md:gap-4 lg:gap-6">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-96 rounded-xl" />)}
      </div>
    </div>
  );
}

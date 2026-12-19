import { CalendarClock, Loader } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { AssistantUsage, PublishedPlan, SubscriptionResponse } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { formatPlanDate } from "../lib/format";
import { isFree } from "../lib/plans";

interface PlanStripProps {
  /** Which of the account's two subscriptions the band shows: the learner line's or the instructor line's. */
  line?: "learner" | "creator";
  status: "loading" | "error" | "ready";
  subscription: SubscriptionResponse | null;
  plan?: PublishedPlan;
  usage?: AssistantUsage;
  /** When the account holds both plans: what each one adds to the shared credit pool. The meter then reads as a total. */
  shares?: { name: string; credits: number }[];
  pending: boolean;
  busy: boolean;
  onCancel: () => void;
  onResume: () => void;
  scheduledPlan?: PublishedPlan;
  onUndoScheduled: () => void;
  onRetry: () => void;
}

/** One of "Gói của tôi" as a band above the plans: the plan and its state, this month's credits when given, then cancel or resume. */
export function PlanStrip({ line = "learner", status, subscription, plan, usage, shares, pending, busy, onCancel, onResume, onRetry, scheduledPlan, onUndoScheduled }: PlanStripProps) {
  const { t } = useTranslation("plans");
  const eyebrow = t(line === "creator" ? "mine.eyebrowCreator" : "mine.eyebrowLearner");
  const label = t(line === "creator" ? "mine.labelCreator" : "mine.labelLearner");
  const shell = "flex flex-wrap items-center gap-x-8 gap-y-4 rounded-xl bg-surface px-6 py-5 shadow-sm max-sm:px-4";

  if (status === "loading") {
    return (
      <section aria-busy aria-label={label} className={shell}>
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-3 min-w-48 flex-1" />
      </section>
    );
  }
  if (status === "error") {
    return (
      <section aria-label={label} className={shell}>
        <p role="alert" className="m-0 text-sm font-semibold text-bad-strong">{t("mine.loadError")}</p>
        <button type="button" onClick={onRetry} className="min-h-11 text-sm font-extrabold text-brand">{t("error.retry")}</button>
      </section>
    );
  }
  if (!subscription) {
    return (
      <section aria-label={label} className={shell}>
        <div className="grid gap-1">
          <span className="text-xs font-extrabold uppercase tracking-wide text-fg-subtle">{eyebrow}</span>
          <b className="text-lg font-extrabold">{t("mine.noneTitle")}</b>
        </div>
        <p className="m-0 min-w-0 flex-1 text-sm text-fg-muted">{t("strip.noneText")}</p>
      </section>
    );
  }

  const name = plan?.name ?? subscription.planCode;
  const end = formatPlanDate(subscription.currentPeriodEnd);
  const ending = subscription.cancelAtPeriodEnd;
  const grace = subscription.billingStatus === "GRACE" || subscription.billingStatus === "PAST_DUE";
  const paid = Boolean(end) && !(plan && isFree(plan));
  const tag = pending ? t("mine.tagPending") : ending ? t("mine.tagEnding", { date: end }) : grace ? t("mine.tagGrace") : t("mine.tagCurrent");
  const warn = !pending && (ending || grace);
  const message = ending ? t("mine.ending", { date: end }) : grace ? t("mine.grace") : pending ? t("mine.pending") : paid ? t("mine.renews", { date: end }) : t("mine.free");
  const scheduled = ending ? null : subscription.scheduledChange;
  // what is left, not what was spent: "used / total" read as the balance
  const left = usage?.limit ? Math.max(0, usage.limit - usage.used) : null;
  const leftPct = usage?.limit && left !== null ? (left / usage.limit) * 100 : null;

  return (
    <section aria-label={label} className={shell}>
      <div className="grid min-w-0 gap-1">
        <span className="text-xs font-extrabold uppercase tracking-wide text-fg-subtle">{eyebrow}</span>
        <h2 className="m-0 flex flex-wrap items-center gap-2 text-xl font-extrabold leading-tight">
          {name}
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold", warn ? "bg-warn-subtle text-warn-strong" : "bg-brand-subtle text-brand")}>
            {pending ? <Loader aria-hidden className="size-3.5 animate-spin" /> : null}
            {tag}
          </span>
        </h2>
        <p className="m-0 text-sm text-fg-muted">{message}</p>
        {scheduled ? (
          <p className="m-0 flex flex-wrap items-center gap-x-3 text-sm font-semibold text-fg">
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock aria-hidden className="size-4 text-fg-subtle" />
              {t("mine.scheduled", { name: scheduledPlan?.name ?? scheduled.planCode, date: formatPlanDate(scheduled.effectiveAt) })}
            </span>
            <button type="button" aria-disabled={busy || pending} onClick={onUndoScheduled} className="inline-flex min-h-11 items-center font-extrabold text-brand aria-disabled:opacity-50">
              {t("action.undoScheduled")}
            </button>
          </p>
        ) : null}
      </div>

      {usage && leftPct !== null && left !== null ? (
        <div className="grid min-w-56 flex-1 gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-fg-muted">
            <b className="text-base font-extrabold tabular-nums text-fg">{t("mine.left", { left: formatNumber(left) })}</b>
            {t("mine.leftOf", { limit: formatNumber(usage.limit ?? 0) })}
            <small className="ml-auto text-xs font-semibold text-fg-subtle">{t("mine.resets", { date: formatPlanDate(usage.resetsAt) })}</small>
          </div>
          {shares && shares.length > 1 ? (
            <p className="m-0 text-xs font-semibold text-fg-subtle">
              {t("mine.pool", { parts: shares.map((share) => t("mine.poolPart", { credits: formatNumber(share.credits), name: share.name })).join(" · ") })}
            </p>
          ) : null}
          <div role="progressbar" aria-valuemin={0} aria-valuemax={usage.limit ?? 0} aria-valuenow={left} aria-label={t("mine.usage")} className="h-2 overflow-hidden rounded-full bg-soft">
            <i className={cn("block h-full rounded-full", leftPct <= 10 ? "bg-warn" : "bg-brand")} style={{ width: `${leftPct}%` }} />
          </div>
        </div>
      ) : null}

      {paid ? (
        ending ? (
          <button type="button" aria-disabled={busy} onClick={onResume} className="tactile inline-flex min-h-11 items-center rounded-lg bg-brand px-5 sm:ml-auto text-sm font-extrabold text-on-brand hover:bg-brand-hover aria-disabled:opacity-60">
            {busy ? t("action.busy") : t("action.resume")}
          </button>
        ) : (
          <button type="button" aria-disabled={busy || pending} onClick={onCancel} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-fg-muted sm:ml-auto hover:bg-soft hover:text-fg aria-disabled:opacity-50">
            {t("action.cancelPlan")}
          </button>
        )
      ) : null}
    </section>
  );
}

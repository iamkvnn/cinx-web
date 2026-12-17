import { Check, Lock, Minus, Sparkles } from "lucide-react";
import { useEffect, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber, formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { PublishedPlan } from "@/shared/types";
import {
  actionIn,
  creditsOf,
  CARD_FEATURES,
  featureKeys,
  featureOf,
  FEATURE_LABEL,
  isFree,
  perMonth,
  priceOf,
  tiersOf,
  yearlySaving,
  type ActionContext,
  type Cycle,
  type PlanAction,
  type PlanTier,
} from "../lib/plans";
import "./plan-cards.css";

interface PlanCardsProps {
  plans: PublishedPlan[];
  cycle: Cycle;
  ctx: ActionContext;
  /** The plan dressed as the dark ticket. */
  featured?: string;
  onAction: (plan: PublishedPlan, action: PlanAction) => void;
}

/** One card per plan, cheapest first; the finish rises with the tier (glass, liquid glass, gold) and so does the hover light. */
export function PlanCards({ plans, cycle, ctx, featured, onAction }: PlanCardsProps) {
  const top = Math.max(1, ...plans.map((plan) => creditsOf(plan)?.quotaLimit ?? 0));
  const tiers = tiersOf(plans, featured);
  // the credit bars grow once the cards are on screen
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div data-plan-stage className="grid items-stretch gap-5 pt-4 md:grid-cols-3 md:gap-4 lg:gap-6">
      {plans.map((plan, index) => (
        <PlanCard
          key={plan.code}
          plan={plan}
          prev={plans[index - 1]}
          cycle={cycle}
          ctx={ctx}
          tier={tiers[plan.code]}
          share={grown ? (creditsOf(plan)?.quotaLimit ?? 0) / top : 0}
          onAction={onAction}
        />
      ))}
    </div>
  );
}

interface PlanCardProps {
  plan: PublishedPlan;
  prev?: PublishedPlan;
  cycle: Cycle;
  ctx: ActionContext;
  tier: PlanTier;
  /** The plan's credits against the largest allowance, 0..1. */
  share: number;
  onAction: (plan: PublishedPlan, action: PlanAction) => void;
}

function PlanCard({ plan, prev, cycle, ctx, tier, share, onAction }: PlanCardProps) {
  const { t } = useTranslation("plans");
  // the liquid card is the dark one: light text and the lime action
  const ticket = tier === "liquid";
  const free = isFree(plan);
  const price = priceOf(plan, cycle);
  const held = ctx.current?.planCode === plan.code;
  const credits = creditsOf(plan);
  const per = free ? "" : cycle === "year" ? t("cycle.perYear") : t("cycle.perMonth");
  const note = free
    ? t("cycle.noCard")
    : cycle === "year"
      ? t("cycle.yearlyNote", { price: formatVnd(perMonth(plan) ?? 0), saving: formatVnd(yearlySaving(plan)) })
      : t("cycle.monthlyNote");

  return (
    <article
      aria-label={plan.name}
      data-plan-tier={tier}
      data-plan-metal={tier === "metal" ? "gold" : undefined}
      data-plan-held={held && !ticket ? "" : undefined}
      onPointerMove={tier === "glass" ? undefined : light}
      className={cn("relative flex flex-col gap-5 rounded-xl p-6", ticket ? "text-white md:-mt-4 md:pb-10" : "text-fg")}
    >
      {tier === "glass" ? null : <span aria-hidden data-plan-light />}
      {ticket ? (
        <span className="inline-flex items-center gap-1 self-start rounded-full bg-pop px-3 py-1 text-xs font-extrabold text-on-pop shadow-sm">
          <Sparkles aria-hidden className="size-3.5" />
          {plan.badge ?? t("cards.recommended")}
        </span>
      ) : null}

      <header className="grid gap-1.5">
        <h3 className="m-0 flex flex-wrap items-center gap-2 text-lg font-extrabold leading-snug">
          {plan.name}
          {held ? <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-extrabold", ticket ? "bg-white/15 text-white" : "bg-brand-subtle text-brand")}>{t("mine.tagCurrent")}</span> : null}
        </h3>
        {plan.description ? <p className={cn("m-0 line-clamp-2 min-h-10 text-sm leading-snug", ticket ? "text-white/70" : "text-fg-muted")}>{plan.description}</p> : null}
      </header>

      <div className="grid gap-1">
        <p key={cycle} className="m-0 flex flex-wrap items-baseline gap-x-1 animate-pop-in">
          <b className="text-4xl font-extrabold tracking-tight tabular-nums">{price === null ? "—" : formatVnd(price)}</b>
          {per ? <small className={cn("text-sm font-semibold", ticket ? "text-white/70" : "text-fg-muted")}>{per}</small> : null}
        </p>
        <small className={cn("min-h-5 text-xs font-semibold", ticket ? "text-pop" : "text-fg-subtle")}>{price === null ? "" : note}</small>
      </div>

      {ticket ? <Tear /> : null}

      {credits ? <CreditBar ticket={ticket} limit={credits.quotaLimit ?? 0} unlimited={Boolean(credits.quotaUnlimited)} share={share} /> : null}

      <Deltas plan={plan} prev={prev} ticket={ticket} />

      <div className="mt-auto pt-1">
        <CardButton plan={plan} action={actionIn(plan, cycle, ctx)} ticket={ticket} metal={tier === "metal"} currentName={ctx.currentPlan?.name} onAction={onAction} />
      </div>
    </article>
  );
}

/** The ticket's tear: a dashed line across the card. */
function Tear() {
  return <div aria-hidden className="-mx-6 border-t-2 border-dashed border-white/20" />;
}

/** Moves the card's light to the pointer; the card itself never moves, so its action stays where the eye aims. */
function light(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mx", `${Math.round(event.clientX - box.left)}px`);
  event.currentTarget.style.setProperty("--my", `${Math.round(event.clientY - box.top)}px`);
}

function CreditBar({ ticket, limit, unlimited, share }: { ticket: boolean; limit: number; unlimited: boolean; share: number }) {
  const { t } = useTranslation("plans");
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className={cn("text-sm font-semibold", ticket ? "text-white/70" : "text-fg-muted")}>{t("cards.credits")}</span>
        <b className="text-base font-extrabold tabular-nums">{unlimited ? t("table.unlimited") : formatNumber(limit)}</b>
      </div>
      <div aria-hidden className={cn("h-2 overflow-hidden rounded-full", ticket ? "bg-white/15" : "bg-soft")}>
        <i
          className={cn("block h-full rounded-full transition-[width] duration-slow ease-standard motion-reduce:transition-none", ticket ? "bg-pop" : "bg-brand")}
          style={{ width: `${Math.max(unlimited ? 100 : 4, share * 100)}%` }}
        />
      </div>
    </div>
  );
}

/** What the plan adds over the one before it; the first plan lists what it includes and what it does not. */
function Deltas({ plan, prev, ticket }: { plan: PublishedPlan; prev?: PublishedPlan; ticket: boolean }) {
  const { t } = useTranslation("plans");
  const keys = featureKeys([plan]).filter((key) => CARD_FEATURES.has(key) && featureOf(plan, key)?.valueType === "BOOLEAN");
  const added = prev ? keys.filter((key) => featureOf(plan, key)?.enabled && !featureOf(prev, key)?.enabled) : keys;
  const was = prev ? creditsOf(prev)?.quotaLimit ?? 0 : 0;
  const now = creditsOf(plan)?.quotaLimit ?? 0;
  const times = was > 0 ? Math.round(now / was) : 0;

  return (
    <div className="grid gap-2.5">
      <span className={cn("text-xs font-extrabold uppercase tracking-wide", ticket ? "text-white/60" : "text-fg-subtle")}>
        {prev ? t("cards.everything", { name: prev.name }) : added.some((key) => featureOf(plan, key)?.enabled) ? t("cards.includes") : t("cards.notIncluded")}
      </span>
      <ul className="m-0 grid list-none gap-2 p-0 text-sm font-semibold leading-snug">
        {added.map((key) => {
          const on = featureOf(plan, key)?.enabled;
          return (
            <li key={key} className={cn("flex items-start gap-2.5", !on && (ticket ? "text-white/50" : "text-fg-subtle"))}>
              {on ? <Check aria-hidden className={cn("mt-px size-4 shrink-0", ticket ? "text-pop" : "text-brand")} /> : <Minus aria-hidden className="mt-px size-4 shrink-0" />}
              <span>
                {t(`features.${FEATURE_LABEL[key]}`)}
                {!on ? <span className="sr-only"> ({t("table.no")})</span> : null}
              </span>
            </li>
          );
        })}
        {times > 1 ? (
          <li className="flex items-start gap-2.5">
            <Check aria-hidden className={cn("mt-px size-4 shrink-0", ticket ? "text-pop" : "text-brand")} />
            <span>{t("cards.moreCredits", { times: formatNumber(times) })}</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

interface CardButtonProps {
  plan: PublishedPlan;
  action: PlanAction;
  ticket: boolean;
  /** The featured plan's lime action on a light surface (the table head). */
  lime?: boolean;
  /** 40px tall, for a table head. */
  compact?: boolean;
  /** On the metal card: a dark plate lit in the metal's colour (plan-cards.css › data-plan-cta). */
  metal?: boolean;
  currentName?: string;
  onAction: PlanCardsProps["onAction"];
}

/** A plan's action: lime for the featured plan, a gold plate for the top one, outlined for another plan to buy, quiet otherwise. */
export function CardButton({ plan, action, ticket, lime = false, compact = false, metal = false, currentName, onAction }: CardButtonProps) {
  const { t } = useTranslation("plans");
  const inert = action === "current" || action === "scheduled" || action === "pending" || action === "busy" || action === "closed";
  const quiet = inert || action === "downgrade" || action === "cancel" || action === "signin" || action === "register";
  const plate = metal && !inert;
  return (
    <button
      type="button"
      aria-disabled={inert}
      data-plan-cta={plate ? "" : undefined}
      onClick={() => !inert && onAction(plan, action)}
      className={cn(
        "inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-center text-sm font-extrabold leading-tight",
        compact ? "min-h-10" : "min-h-12",
        (ticket || lime) && !inert && "tactile bg-pop text-on-pop [--depth:var(--color-pop-depth)] hover:brightness-105",
        ticket && inert && "bg-white/10 text-white/70",
        !ticket && !lime && !plate && quiet && "bg-soft text-fg hover:bg-line aria-disabled:text-fg-muted aria-disabled:hover:bg-soft",
        lime && inert && "bg-soft text-fg-muted",
        !ticket && !lime && !plate && !quiet && "bg-surface text-brand ring-2 ring-inset ring-brand hover:bg-brand-subtle",
        inert && "cursor-default",
      )}
    >
      {action === "current" ? <Check aria-hidden className="size-4" /> : action === "closed" ? <Lock aria-hidden className="size-4" /> : null}
      {t(`action.${action}`, { name: currentName ?? "" })}
    </button>
  );
}

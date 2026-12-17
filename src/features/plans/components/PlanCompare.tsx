import { Check, ChevronDown, GraduationCap, Minus, Sparkles, Tent, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber, formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { PublishedPlan } from "@/shared/types";
import {
  actionIn,
  creditsOf,
  featureKeys,
  featureOf,
  FEATURE_LABEL,
  hasYearly,
  isFree,
  priceOf,
  shortName,
  tiersOf,
  yearlySaving,
  type ActionContext,
  type Cycle,
  type PlanAction,
  type PlanTier,
} from "../lib/plans";
import { CardButton } from "./PlanCards";

interface PlanCompareProps {
  plans: PublishedPlan[];
  cycle: Cycle;
  ctx: ActionContext;
  /** The plan whose head is a framed card with a tab. */
  featured?: string;
  title: ReactNode;
  onAction: (plan: PublishedPlan, action: PlanAction) => void;
}

/** Feature rows by group, in reading order; a key no shown plan enables is left out. */
const GROUPS: { id: string; icon: LucideIcon; keys: string[] }[] = [
  {
    id: "learn",
    icon: GraduationCap,
    keys: ["learning.subscription-catalog.access", "learning.subscription-catalog.extended", "learning.offline-download", "learning.lab.runs", "learning.lab.environment-minutes"],
  },
  { id: "ai", icon: Sparkles, keys: ["recommendation.agent.advanced", "assistant.credits", "recommendation.agent.requests"] },
  {
    id: "campus",
    icon: Tent,
    keys: ["campus.zone.host", "campus.zone.capacity", "campus.lecture-hall", "campus.leaderboard", "campus.quiz.sessions", "campus.events.scheduled",
      "campus.club.create", "campus.club.capacity", "campus.club.lecture", "campus.club.private", "campus.club.quiz"],
  },
  {
    id: "creator_ai",
    icon: Sparkles,
    keys: ["assistant.instructor.credits", "recommendation.instructor.authoring.requests", "learning.instructor.ai-slides", "learning.instructor.ai-video.minutes",
      "learning.instructor.ai-video.max-minutes", "learning.instructor.subtitle.minutes", "learning.instructor.subtitle.max-video-minutes",
      "assistant.qna-drafts", "assistant.grading-suggestions", "assistant.course-checks"],
  },
  {
    id: "creator_tools",
    icon: Wrench,
    keys: ["learning.instructor.bulk-tools", "learning.instructor.analytics.advanced", "studio.lab.environment.root", "studio.lab.test-machine-minutes"],
  },
];

/** The unit shown under a number, from the feature's own unit; a limit has no period. */
const QUOTA_UNIT: Record<string, string> = { CREDIT: "unitCredit", REQUEST: "unitRequest", MINUTE: "unitMinute" };
const LIMIT_UNIT: Record<string, string> = {
  "campus.zone.capacity": "limitPeople",
  "campus.club.capacity": "limitPeople",
  "campus.club.create": "limitClub",
  "learning.instructor.ai-video.max-minutes": "limitMinute",
  "learning.instructor.subtitle.max-video-minutes": "limitMinute",
};

type Row = { id: string; label: string; cell: (plan: PublishedPlan) => ReactNode };
type Group = { id: string; label: string; icon: LucideIcon; rows: Row[] };

/**
 * The full comparison under the cards. Each plan's head carries its price and action, the featured one framed with a
 * tab, and the heads stick under the nav while the rows scroll; rows sit in folding groups under rounded bars.
 * On a phone each row's name takes its own line above the values, so all plans fit without scrolling sideways.
 */
export function PlanCompare({ plans, cycle, ctx, featured, title, onAction }: PlanCompareProps) {
  const { t } = useTranslation("plans");
  const known = new Set(featureKeys(plans));
  const top = Math.max(1, ...plans.map((plan) => creditsOf(plan)?.quotaLimit ?? 0));
  const groups: Group[] = [
    {
      id: "price",
      label: t("compare.groupPrice"),
      icon: Wallet,
      rows: [
        { id: "month", label: t("compare.monthly"), cell: (plan: PublishedPlan) => <Price plan={plan} cycle="month" /> },
        ...(hasYearly(plans) ? [{ id: "year", label: t("compare.yearly"), cell: (plan: PublishedPlan) => <Price plan={plan} cycle="year" /> }] : []),
      ],
    },
    ...GROUPS.map((group) => ({
      id: group.id,
      label: t(`compare.group_${group.id}`),
      icon: group.icon,
      rows: group.keys
        .filter((key) => known.has(key) && plans.some((plan) => featureOf(plan, key)?.enabled))
        .map((key) => ({ id: key, label: t(`features.${FEATURE_LABEL[key]}`), cell: (plan: PublishedPlan) => <Value plan={plan} featureKey={key} top={top} featured={plan.code === featured} /> })),
    })),
  ].filter((group) => group.rows.length > 0);

  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setClosed((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allClosed = closed.size === groups.length;
  // the heads have stuck once the line above the table is under the nav (64px); measured on scroll, because an
  // observer misses a jump straight past the line
  const sentinel = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (sentinel.current) setStuck(sentinel.current.getBoundingClientRect().top < 64);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  const head = cn("sticky top-16 z-sticky border-b bg-surface transition-colors duration-fast", stuck ? "border-line-strong" : "border-transparent");
  const span = plans.length + 1;
  const tiers = tiersOf(plans, featured);
  const foldAll = (
    <button
      type="button"
      onClick={() => setClosed(allClosed ? new Set() : new Set(groups.map((group) => group.id)))}
      className="inline-flex min-h-10 items-center rounded-md px-3 text-sm font-bold text-brand hover:bg-brand-subtle"
    >
      {allClosed ? t("compare.openAll") : t("compare.closeAll")}
    </button>
  );

  return (
    <section className="rounded-xl bg-surface px-6 pb-6 pt-6 shadow-sm max-sm:px-3">
      <div className="mb-2 flex items-center justify-between gap-4 px-1 sm:hidden">
        <h2 className="m-0 text-lg font-extrabold">{title}</h2>
        {foldAll}
      </div>
      <div ref={sentinel} aria-hidden />
      <table className="w-full table-fixed border-separate border-spacing-0">
        <colgroup>
          <col className="w-1/4 max-sm:w-0" />
          {plans.map((plan) => <col key={plan.code} />)}
        </colgroup>
        <thead>
          <tr>
            {/* phones keep the cell at zero width: hiding it would shift every value one column left */}
            <td className={cn(head, "pb-3 pr-4 pt-2 align-bottom max-sm:p-0")}>
              <div className="grid justify-items-start gap-1.5 max-sm:hidden">
                <h2 className="m-0 text-2xl font-extrabold leading-tight tracking-tight">{title}</h2>
                <p className="m-0 text-sm leading-snug text-fg-muted">{t("compare.sub")}</p>
                <span className="-ml-3">{foldAll}</span>
              </div>
            </td>
            {plans.map((plan) => (
              <th key={plan.code} scope="col" className={cn(head, "px-2 pb-3 pt-2 align-top font-normal max-sm:px-1")}>
                <Head plan={plan} cycle={cycle} ctx={ctx} tier={tiers[plan.code]} onAction={onAction} />
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => {
          const open = !closed.has(group.id);
          const Icon = group.icon;
          return (
            <tbody key={group.id} id={`compare-${group.id}`}>
              <tr>
                <th scope="colgroup" colSpan={span} className="p-0 pb-1 pt-3 text-left">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`compare-${group.id}`}
                    onClick={() => toggle(group.id)}
                    className="group/bar flex min-h-14 w-full items-center gap-3 rounded-xl bg-soft px-5 text-left transition-colors duration-fast hover:bg-line max-sm:px-3"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-brand shadow-xs">
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <span className="text-base font-extrabold text-brand">{group.label}</span>
                    {open ? null : <span className="text-xs font-semibold text-fg-subtle">{t("compare.hidden", { count: group.rows.length })}</span>}
                    <ChevronDown aria-hidden className={cn("ml-auto size-5 shrink-0 text-brand transition-transform duration-base ease-standard motion-reduce:transition-none", open && "rotate-180")} />
                  </button>
                </th>
              </tr>
              {open
                ? group.rows.map((row, index) => {
                    const last = index === group.rows.length - 1;
                    return (
                      <Fragment key={row.id}>
                        <tr className="animate-fade-in sm:hidden">
                          <th scope="colgroup" colSpan={span} className="px-2 pb-1 pt-3 text-left text-xs font-bold text-fg-muted">{row.label}</th>
                        </tr>
                        <tr className="group/row animate-fade-in">
                          <th scope="row" className={cn("px-5 py-4 text-left text-sm font-semibold leading-snug text-fg-muted group-hover/row:text-fg max-sm:p-0", !last && "border-b border-line")}>
                            <span className="max-sm:hidden">{row.label}</span>
                          </th>
                          {plans.map((plan) => (
                            <td
                              key={plan.code}
                              className={cn(
                                "px-2 py-4 text-center align-middle text-sm font-extrabold tabular-nums max-sm:px-1 max-sm:pb-3 max-sm:pt-1",
                                !last && "border-b border-line",
                              )}
                            >
                              {row.cell(plan)}
                            </td>
                          ))}
                        </tr>
                      </Fragment>
                    );
                  })
                : null}
            </tbody>
          );
        })}
      </table>
    </section>
  );
}

/** A plan's head: name, price in the chosen cycle and its caption, then its action in the card's style; the featured one framed with a tab. */
function Head({ plan, cycle, ctx, tier, onAction }: { plan: PublishedPlan; cycle: Cycle; ctx: ActionContext; tier: PlanTier; onAction: PlanCompareProps["onAction"] }) {
  const { t } = useTranslation("plans");
  const featured = tier === "liquid";
  const amount = priceOf(plan, cycle);
  // the held plan's action reads "Gói hiện tại"; below lg, where the cards above carry the actions, a tag says it
  const held = ctx.current?.planCode === plan.code;
  const caption = isFree(plan) ? t("cycle.noCard") : cycle === "year" ? t("compare.perYearCaption") : t("compare.perMonthCaption");
  return (
    <div data-plan-metal={tier === "metal" ? "gold" : undefined} className={cn("grid overflow-hidden rounded-xl text-center", featured && "bg-surface shadow-md ring-2 ring-brand")}>
      <span className={cn("py-1 text-xs font-extrabold", featured ? "bg-brand text-on-brand" : "invisible")}>{t("cards.recommended")}</span>
      <div className="grid justify-items-center gap-0.5 px-3 pb-3 pt-2 max-sm:px-1 max-sm:pb-2">
        <b className="text-base font-extrabold leading-snug text-fg max-sm:hidden">{plan.name}</b>
        <b className="text-sm font-extrabold leading-snug text-fg sm:hidden">{shortName(plan.name)}</b>
        <b key={cycle} className="animate-fade-in text-xl font-extrabold tracking-tight tabular-nums text-fg max-sm:text-base">{amount === null ? "—" : formatVnd(amount)}</b>
        <small className="min-h-4 text-xs font-semibold text-fg-subtle max-sm:hidden">{amount === null ? "" : caption}</small>
        {held ? <span className="rounded-full bg-brand-subtle px-2 py-0.5 text-xs font-extrabold text-brand lg:hidden">{t("mine.tagCurrent")}</span> : null}
        <div className="mt-1.5 w-full max-lg:hidden">
          <CardButton plan={plan} action={actionIn(plan, cycle, ctx)} ticket={false} lime={featured} metal={tier === "metal"} compact currentName={ctx.currentPlan?.name} onAction={onAction} />
        </div>
      </div>
    </div>
  );
}

function Price({ plan, cycle }: { plan: PublishedPlan; cycle: Cycle }) {
  const { t } = useTranslation("plans");
  const amount = priceOf(plan, cycle);
  if (amount === null) return <Dash />;
  const month = priceOf(plan, "month");
  const off = cycle === "year" && month ? Math.round((yearlySaving(plan) / (month * 12)) * 100) : 0;
  return (
    <span className="inline-flex flex-col items-center gap-1">
      {formatVnd(amount)}
      {off > 0 ? <span className="rounded-full bg-pop-subtle px-1.5 py-0.5 text-xs font-extrabold text-on-pop">{t("cycle.savePct", { p: off })}</span> : null}
    </span>
  );
}

/** A quota or limit is its number and unit; the credits also get a short bar against the largest. A yes is a ringed tick, a no a faint dash. */
function Value({ plan, featureKey, top, featured }: { plan: PublishedPlan; featureKey: string; top: number; featured: boolean }) {
  const { t } = useTranslation("plans");
  const feature = featureOf(plan, featureKey);
  const number = feature?.quotaUnlimited ? t("table.unlimited") : formatNumber(feature?.quotaLimit ?? 0);
  if (feature?.valueType === "QUOTA" && feature.enabled) {
    const unit = feature.resetPolicy === "CALENDAR_DAY" && feature.quotaUnit === "REQUEST" ? "unitRequestDay" : QUOTA_UNIT[feature.quotaUnit ?? ""];
    const share = feature.quotaUnlimited ? 1 : (feature.quotaLimit ?? 0) / top;
    return (
      <span className="inline-flex flex-col items-center gap-1">
        {number}
        {unit ? <small className="text-xs font-semibold text-fg-subtle">{t(`compare.${unit}`)}</small> : null}
        {featureKey === "assistant.credits" ? (
          <span aria-hidden className="mt-0.5 h-1.5 w-16 overflow-hidden rounded-full bg-line max-sm:w-12">
            <i className={cn("block h-full rounded-full", featured ? "bg-brand" : "bg-brand/60")} style={{ width: `${Math.max(6, share * 100)}%` }} />
          </span>
        ) : null}
      </span>
    );
  }
  if (feature?.valueType === "LIMIT" && feature.enabled && (feature.quotaUnlimited || (feature.quotaLimit ?? 0) > 0)) {
    const unit = LIMIT_UNIT[featureKey];
    return (
      <span className="inline-flex flex-col items-center gap-1">
        {number}
        {unit ? <small className="text-xs font-semibold text-fg-subtle">{t(`compare.${unit}`)}</small> : null}
      </span>
    );
  }
  if (feature?.valueType === "BOOLEAN" && feature.enabled) {
    return (
      <span className="inline-grid size-7 place-items-center rounded-full border-2 border-brand/70 text-brand">
        <Check aria-hidden className="size-4" strokeWidth={2.5} />
        <span className="sr-only">{t("table.yes")}</span>
      </span>
    );
  }
  return <Dash />;
}

function Dash() {
  const { t } = useTranslation("plans");
  return (
    <span className="inline-flex text-line-strong">
      <Minus aria-hidden className="size-5" />
      <span className="sr-only">{t("table.no")}</span>
    </span>
  );
}

import type { ReactNode } from "react";
import { Inbox, Star, TriangleAlert, UserPlus, Wallet, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorOverview, InstructorRevenueReport } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { compactVnd, integer, percentChange, score } from "../lib/studio-format";
import type { ChartPoint } from "./overview-data";
import { Sparkline } from "./Sparkline";

export interface RevenuePart {
  data: InstructorRevenueReport | null | undefined;
  isPending: boolean;
  isError: boolean;
  retry: () => void;
}

interface KpiStripProps {
  overview: InstructorOverview;
  revenue: RevenuePart;
  days: number;
  points: ChartPoint[];
}

function Cell({ icon: Icon, label, children, spark }: { icon: LucideIcon; label: string; children: ReactNode; spark?: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] content-start gap-x-3 gap-y-1.5 bg-surface px-[18px] py-4">
      <span className="col-span-2 flex items-center gap-1.5 text-[12.5px] font-bold text-fg-muted [&_svg]:size-3.5 [&_svg]:text-fg-subtle">
        <Icon aria-hidden />
        {label}
      </span>
      {children}
      {spark ? <span className="col-start-2 row-span-2 row-start-2 self-end">{spark}</span> : null}
    </div>
  );
}

function Value({ children, unit, dim }: { children: ReactNode; unit?: string; dim?: boolean }) {
  return (
    <span className={cn("col-start-1 text-[26px] font-extrabold leading-tight tracking-[-0.02em] tabular-nums", dim && "text-fg-subtle")}>
      {children}
      {unit ? <small className="ml-[3px] text-[13px] font-bold text-fg-subtle">{unit}</small> : null}
    </span>
  );
}

function Delta({ value, suffix = "%", lang }: { value: number | null; suffix?: string; lang: string }) {
  if (value === null || !Number.isFinite(value)) return null;
  const up = value >= 0;
  return (
    <span className={cn("font-extrabold", up ? "text-ok-strong" : "text-bad-strong")}>
      {up ? "▲" : "▼"} {score(Math.abs(value), lang)}
      {suffix}
    </span>
  );
}

const note = "col-span-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-fg-subtle tabular-nums";

/** One panel split in four (sd-studio): revenue with its split, new learners, rating, waiting work. */
export function KpiStrip({ overview, revenue, days, points }: KpiStripProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const r = revenue.data;
  const ratingDelta = overview.rating !== null && overview.ratingPrevious !== null ? overview.rating - overview.ratingPrevious : null;

  let revenueCell: ReactNode;
  if (revenue.isPending) {
    revenueCell = (
      <span className="col-span-2 grid gap-2.5 pt-1">
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="h-2.5 w-3/4" />
      </span>
    );
  } else if (revenue.isError || !r) {
    revenueCell = (
      <>
        <Value dim>—</Value>
        <span className={cn(note, "font-bold text-warn-strong [&_svg]:size-3.5")}>
          <TriangleAlert aria-hidden />
          {t("overview.kpi.revenueError")} ·
          <button type="button" onClick={revenue.retry} className="inline-flex min-h-6 items-center font-bold text-brand hover:underline">{t("common.retry")}</button>
        </span>
      </>
    );
  } else {
    const netShare = r.gross > 0 ? (r.net / r.gross) * 100 : 100 - r.feePercent;
    revenueCell = (
      <>
        <Value unit="₫">{compactVnd(r.gross, t, lang)}</Value>
        {r.gross === 0 ? (
          <span className={note}>{t("overview.kpi.noOrders", { days, value: compactVnd(r.previousGross, t, lang) })}</span>
        ) : (
          <>
            <span className={note}>
              <Delta value={percentChange(r.gross, r.previousGross)} lang={lang} />
              {r.previousGross === 0
                ? t("overview.kpi.previousZero", { value: `${compactVnd(0, t, lang)} ₫` })
                : t("overview.kpi.vsPrevious", { value: compactVnd(r.previousGross, t, lang) })}
            </span>
            <span aria-hidden className="col-span-2 flex h-1.5 overflow-hidden rounded-full bg-soft">
              <i className="block h-full bg-brand" style={{ width: `${netShare}%` }} />
              <i className="block h-full bg-[#d9d7f5]" style={{ width: `${100 - netShare}%` }} />
            </span>
            <span className="col-span-2 mt-0.5 flex flex-wrap gap-x-3 text-xs font-bold text-fg-muted tabular-nums">
              <span>{t("overview.kpi.net")} <b className="font-extrabold text-fg">{compactVnd(r.net, t, lang)}</b></span>
              <span>{t("overview.kpi.fee", { pct: score(r.feePercent, lang) })} <b className="font-extrabold text-fg">{compactVnd(r.fee, t, lang)}</b></span>
            </span>
          </>
        )}
      </>
    );
  }

  const grossSpark = r && !revenue.isError && r.gross > 0 ? <Sparkline values={points.map((p) => p.gross)} color="var(--color-brand)" /> : undefined;
  const learnerSpark = overview.newLearners > 0 ? <Sparkline values={points.map((p) => p.learners)} color="var(--color-ok)" /> : undefined;

  return (
    <section
      aria-label={t("overview.kpi.label")}
      className="grid grid-cols-4 gap-px overflow-hidden rounded-xl bg-line shadow-[0_0_0_1px_var(--color-line)] max-lg:grid-cols-2 max-sm:grid-cols-1"
    >
      <Cell icon={Wallet} label={t("overview.kpi.gross")} spark={grossSpark}>{revenueCell}</Cell>
      <Cell icon={UserPlus} label={t("overview.kpi.newLearners")} spark={learnerSpark}>
        <Value>{integer(overview.newLearners, lang)}</Value>
        <span className={note}>
          <Delta value={percentChange(overview.newLearners, overview.newLearnersPrevious)} lang={lang} />
          {t("overview.kpi.totalLearners", { n: integer(overview.totalLearners, lang) })}
        </span>
      </Cell>
      <Cell icon={Star} label={t("overview.kpi.rating")}>
        {overview.rating === null ? (
          <Value dim>—</Value>
        ) : (
          <Value unit={t("overview.kpi.outOf")}>{score(overview.rating, lang)}</Value>
        )}
        <span className={note}>
          <Delta value={ratingDelta} suffix="" lang={lang} />
          {t("overview.kpi.reviews", { n: integer(overview.reviews, lang), unreplied: integer(overview.unrepliedReviews, lang) })}
        </span>
      </Cell>
      <Cell icon={Inbox} label={t("overview.kpi.waiting")}>
        <Value>{integer(overview.waiting, lang)}</Value>
        <span className={note}>
          {overview.overdue ? <span className="font-extrabold text-bad-strong">{t("overview.kpi.overdue", { n: overview.overdue })}</span> : null}
          {t("overview.kpi.target")}
        </span>
      </Cell>
    </section>
  );
}

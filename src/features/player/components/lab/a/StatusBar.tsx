import { Trans, useTranslation } from "react-i18next";
import { CircleDot, Gauge, Scale, Trophy, Zap } from "lucide-react";
import type { LabLanguage, LabView } from "@/shared/types/lab";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { ScoreMeter } from "./marks";
import { compareOf, nextMonth, score1 } from "./format";

const item = "inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5 [&_svg]:shrink-0";

/** One thin line under the panes: language, limits, comparator, runs left this month, best score against the pass. */
export function StatusBar({ view, language, now }: { view: LabView; language: LabLanguage; now: number }) {
  const { t } = useTranslation("player");
  const cmp = compareOf(t, view);
  const runs = view.runsLeftThisMonth;
  const best = view.bestScore;
  return (
    <div className="flex h-8 shrink-0 items-center gap-4 px-2 text-xs font-medium text-fg-muted">
      <span className={item}><CircleDot aria-hidden className="text-brand" />{language.label}</span>
      <Tooltip content={t("lab.bar.limitTip")}>
        <button type="button" className={item}><Gauge aria-hidden className="text-fg-subtle" />{t("lab.bar.limit", { s: view.timeLimitMs / 1000, mb: view.memoryLimitMb })}</button>
      </Tooltip>
      <Tooltip content={cmp.long}>
        <button type="button" className={cn(item, "max-xl:hidden")}><Scale aria-hidden className="text-fg-subtle" />{cmp.short}</button>
      </Tooltip>
      <span className="flex-1" />
      {runs !== null ? (
        <Tooltip content={t("lab.bar.runsTip")}>
          <button type="button" className={cn(item, runs === 0 ? "font-semibold text-warn-strong" : runs < 20 && "text-warn-strong")}>
            <Zap aria-hidden className={runs === 0 ? "text-warn" : "text-fg-subtle"} />
            {runs === 0 ? t("lab.bar.runsOut", { date: nextMonth(now) }) : <Trans t={t} i18nKey="lab.bar.runsLeft" count={runs} components={{ b: <strong className="font-semibold text-fg" /> }} />}
          </button>
        </Tooltip>
      ) : null}
      <Tooltip content={t("lab.bar.scoreTip", { score: view.passScore })}>
        <button type="button" className={cn(item, view.passed && "text-ok-strong")}>
          <Trophy aria-hidden className={view.passed ? "text-ok" : "text-fg-subtle"} />
          {best === null ? t("lab.bar.none", { score: view.passScore }) : <Trans t={t} i18nKey="lab.bar.best" values={{ score: score1(best), need: view.passScore }} components={{ b: <strong className={cn("font-bold tabular-nums", view.passed ? "text-ok-strong" : "text-fg")} /> }} />}
          <ScoreMeter value={(best ?? 0) * 10} pass={view.passScore * 10} tone={view.passed ? "ok" : "brand"} className="w-14" />
        </button>
      </Tooltip>
    </div>
  );
}

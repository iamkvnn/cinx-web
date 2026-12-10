import { Trans, useTranslation } from "react-i18next";
import { CircleDot, Files, FlaskConical, Gauge, Trophy, Zap } from "lucide-react";
import type { LabProjectView } from "@/shared/types/lab-project";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { ScoreMeter } from "../a/marks";
import { nextMonth, score1 } from "../a/format";

const item = "inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5 [&_svg]:shrink-0";

/** The thin line under the panes: stack, limits, files, tests, runs left this month, best score against the pass. */
export function ProjectStatusBar({ view, fileCount, now }: { view: LabProjectView; fileCount: number; now: number }) {
  const { t } = useTranslation("player");
  const runs = view.runsLeftThisMonth;
  const best = view.bestScore;
  return (
    <div className="flex h-8 shrink-0 items-center gap-4 px-2 text-xs font-medium text-fg-muted">
      <Tooltip content={t("lab.project.statement.stackTip", { libs: view.stack.libraries.join(", ") })}>
        <button type="button" className={item}><CircleDot aria-hidden className="text-brand" />{view.stack.label}</button>
      </Tooltip>
      <Tooltip content={t("lab.project.bar.limitTip")}>
        <button type="button" className={cn(item, "max-xl:hidden")}><Gauge aria-hidden className="text-fg-subtle" />{t("lab.project.bar.limit", { s: view.timeLimitSec, mb: view.memoryLimitMb })}</button>
      </Tooltip>
      <Tooltip content={t("lab.project.bar.filesTip")}>
        <button type="button" className={cn(item, "max-lg:hidden")}><Files aria-hidden className="text-fg-subtle" />{t("lab.project.bar.files", { count: fileCount })}</button>
      </Tooltip>
      <Tooltip content={t("lab.project.bar.testsTip", { framework: view.stack.testFramework })}>
        <button type="button" className={item}><FlaskConical aria-hidden className="text-fg-subtle" />{t("lab.project.bar.tests", { visible: view.visibleTests.length, hidden: view.hiddenTestCount })}</button>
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

import { useTranslation } from "react-i18next";
import { Check, Loader, X, Zap } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Tip } from "../../../ui/Tip";
import type { LabEnvSession } from "./use-lab-env-studio";

const BASE = "inline-flex h-5 shrink-0 items-center gap-1 rounded-sm px-1.5 text-xs font-semibold ring-1 ring-inset [&_svg]:size-3";

/**
 * What the last script run of a task in the test machine said, as a small chip that flips in when the run lands:
 * the check passed or did not (its message in the tooltip), or the solve script ran. A run in flight shows a spinner.
 */
export function RunChip({ s, id }: { s: LabEnvSession; id: string }) {
  const { t } = useTranslation("studio");
  const { runs, running } = s.machine;
  if (running === `CHECK:${id}` || running === `SOLVE:${id}`) {
    return <span role="status" className={cn(BASE, "bg-brand-subtle text-brand ring-brand/30")}><Loader aria-hidden className="animate-spin motion-reduce:animate-none" />{t(running.startsWith("CHECK") ? "editor.labEnv.run.checking" : "editor.labEnv.run.solving")}</span>;
  }
  const run = runs[id];
  if (!run) return null;
  const tone = run.kind === "SOLVE" ? (run.passed ? "bg-brand-subtle text-brand ring-brand/30" : "bg-bad-subtle text-bad-strong ring-bad/40") : run.passed ? "bg-ok-subtle text-ok-strong ring-ok/40" : "bg-bad-subtle text-bad-strong ring-bad/40";
  const Icon = run.kind === "SOLVE" ? (run.passed ? Zap : X) : run.passed ? Check : X;
  const label = t(`editor.labEnv.run.${run.kind === "SOLVE" ? (run.passed ? "solved" : "solveFailed") : run.passed ? "checkPassed" : "checkFailed"}`);
  const chip = <span key={run.n} role="status" className={cn(BASE, "se-flip", tone)}><Icon aria-hidden strokeWidth={3} />{label}</span>;
  return run.output ? <Tip label={<span className="block max-w-72 whitespace-pre-wrap font-code text-xs">{run.output.slice(0, 300)}</span>}>{chip}</Tip> : chip;
}

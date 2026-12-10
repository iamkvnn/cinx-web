import { Check, Loader, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { cn } from "@/shared/lib/utils";
import type { LabCaseStatus } from "@/shared/types/lab";
import type { LabTestStatus } from "@/shared/types/lab-project";
import type { CheckTest, Tally } from "./model";

const CASE: Record<Exclude<LabTestStatus, "PASSED">, LabCaseStatus> = { FAILED: "WRONG_ANSWER", ERROR: "RUNTIME_ERROR", TIME_LIMIT: "TIME_LIMIT", SKIPPED: "WRONG_ANSWER" };

/** The solution's verdict: the lime check, the red mark, or dashed while the check runs. */
export function SolutionDot({ status }: { status: LabTestStatus | null }) {
  const { t } = useTranslation("studio");
  if (status === null) return <StatusDot status="pending" size="sm" />;
  return <span role="img" aria-label={t(`editor.labProject.test.status.${status}`)} className="inline-flex"><StatusDot status={status === "PASSED" ? "PASSED" : CASE[status]} size="sm" /></span>;
}

/** The starter's verdict: it is meant to fail, so failing is the quiet mark and passing the one that asks for a look. */
export function StarterDot({ status }: { status: LabTestStatus | null }) {
  const { t } = useTranslation("studio");
  if (status === null) return <StatusDot status="pending" size="sm" />;
  const passes = status === "PASSED";
  const Icon = passes ? Check : X;
  return (
    <span role="img" aria-label={t(passes ? "editor.labProject.test.starterPasses" : "editor.labProject.test.starterFails")} className={cn("grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-inset [&_svg]:size-2.5", passes ? "bg-warn-subtle text-warn-strong ring-warn/50" : "bg-surface text-fg-subtle ring-line-strong")}>
      <Icon aria-hidden strokeWidth={3} />
    </span>
  );
}

/** "Lời giải qua 10/10 · Mã khởi đầu trượt 7/10", each with its mark. */
export function TallyLine({ tally, checking, className }: { tally: Tally; checking: boolean; className?: string }) {
  const { t } = useTranslation("studio");
  if (checking || !tally.done) {
    return <span className={cn("inline-flex items-center gap-1.5 text-sm text-fg-muted", className)}>{checking ? <Loader aria-hidden className="size-3.5 animate-spin text-brand motion-reduce:animate-none" /> : null}{checking ? t("editor.labProject.check.checking") : t("editor.labProject.test.notRun")}</span>;
  }
  const solutionOk = tally.solutionPassed === tally.total;
  const starterOk = tally.starterFailed > 0;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted", className)}>
      <span className="inline-flex items-center gap-1.5"><SolutionDot status={solutionOk ? "PASSED" : "FAILED"} />{t("editor.labProject.test.tallySolution")} <b className={cn("font-semibold tabular-nums", solutionOk ? "text-fg" : "text-bad-strong")}>{tally.solutionPassed}/{tally.total}</b></span>
      <span className="inline-flex items-center gap-1.5">{starterOk ? <StarterDot status="FAILED" /> : <StatusDot status="WRONG_ANSWER" size="sm" />}{t("editor.labProject.test.tallyStarter")} <b className={cn("font-semibold tabular-nums", starterOk ? "text-fg" : "text-bad-strong")}>{tally.starterFailed}/{tally.total}</b></span>
    </span>
  );
}

/** A test the solution did not pass: its name, file and what it said. */
export function FailedTest({ test, onOpenFile }: { test: CheckTest; onOpenFile: (path: string) => void }) {
  const { t } = useTranslation("studio");
  return (
    <li data-test={test.id} className="grid gap-1.5 rounded-md border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <SolutionDot status={test.solution} />
        <span className="min-w-0 flex-1 text-sm font-medium">{test.name}</span>
        <button type="button" onClick={() => onOpenFile(test.file)} className="min-h-6 rounded-sm font-code text-xs text-fg-muted hover:text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{test.file}</button>
      </div>
      {test.message ? <pre className="m-0 max-h-32 overflow-auto whitespace-pre-wrap rounded-sm bg-canvas px-3 py-2 font-code text-xs leading-relaxed text-fg ring-1 ring-inset ring-line scrollbar-thin" aria-label={t("editor.labProject.test.solutionSaid")}>{test.message}</pre> : null}
    </li>
  );
}

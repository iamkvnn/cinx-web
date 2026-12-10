import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, FileTerminal, SquareTerminal } from "lucide-react";
import type { LabAttemptPurpose } from "@/shared/types/lab";
import type { LabProjectAttempt, LabProjectAttemptSummary, LabProjectView } from "@/shared/types/lab-project";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { Notice } from "../../a/Console";
import { StatusDot } from "../../a/marks";
import type { LabProblem } from "../../use-lab";
import { BuildLog } from "../BuildLog";
import { ResultHead } from "../ResultHead";
import { TestRows } from "../TestRows";
import { isSettled } from "../model";

export type BottomTab = "result" | "log";
export const BOTTOM_HEAD = 44;

interface BottomPanelProps {
  view: LabProjectView;
  attempt: LabProjectAttempt | null;
  pending: LabAttemptPurpose | null;
  history: LabProjectAttemptSummary[];
  problem: LabProblem;
  outOfRuns: boolean;
  busy: boolean;
  now: number;
  tab: BottomTab;
  open: boolean;
  onPick: (tab: BottomTab) => void;
  onToggle: () => void;
  onRun: () => void;
  onAsk: (a: LabProjectAttempt) => void;
  onNext?: () => void;
  onOpenFile: (path: string) => void;
}

const tabClass = "inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-sm font-semibold outline-none transition-colors duration-fast ease-standard focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 [&_svg]:size-4";

/**
 * Under the editor, like VS Code's panel: Kết quả and Log build. It starts folded to its tab bar;
 * a tab opens it on that tab, the open tab folds it again, ⌘J does the same.
 */
export function BottomPanel(props: BottomPanelProps) {
  const { t } = useTranslation("player");
  const { view, attempt, pending, history, problem, outOfRuns, busy, now, tab, open, onPick, onToggle } = props;
  const settled = isSettled(attempt);
  const live = Boolean(pending) || (Boolean(attempt) && !settled);
  const ok = settled && attempt!.outcome === "OK" && (attempt!.purpose === "SUBMIT" ? Boolean(attempt!.passed) : attempt!.tests.length > 0 && attempt!.tests.every((x) => x.status === "PASSED"));
  const broken = settled && attempt!.outcome !== "OK" && attempt!.outcome !== null;
  const mark = live
    ? <span aria-hidden className="size-2 rounded-full bg-brand" />
    : settled
      ? <span role="img" aria-label={ok ? t("lab.console.allPassed") : t("lab.console.someFailed")}><StatusDot status={ok ? "PASSED" : "WRONG_ANSWER"} size="sm" /></span>
      : null;
  const tabs: { id: BottomTab; icon: typeof SquareTerminal; label: string; mark: ReactNode }[] = [
    { id: "result", icon: SquareTerminal, label: t("lab.project.console.tabResult"), mark },
    { id: "log", icon: FileTerminal, label: t("lab.project.console.tabLog"), mark: broken ? <span aria-hidden className="size-2 rounded-full bg-bad" /> : null },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 pr-2">
        <div role="tablist" aria-label={t("lab.project.console.label")} className="flex min-w-0 flex-1 items-center gap-5 px-4">
          {tabs.map((x) => {
            const on = open && tab === x.id;
            return (
              <button key={x.id} type="button" role="tab" id={`lpx-bt-${x.id}`} aria-selected={on} aria-controls={`lpx-bp-${x.id}`} onClick={() => onPick(x.id)} className={cn(tabClass, on ? "border-brand text-fg" : "border-transparent text-fg-muted hover:text-fg")}>
                <x.icon aria-hidden />{x.label}{x.mark}
              </button>
            );
          })}
        </div>
        <Tooltip content={<span className="flex items-center gap-1.5">{open ? t("lab.console.collapse") : t("lab.console.open")}<Kbd>⌘J</Kbd></span>}>
          <Button variant="ghost" size="iconSm" aria-label={open ? t("lab.console.collapse") : t("lab.console.open")} aria-expanded={open} aria-keyshortcuts="Meta+J" onClick={onToggle}>
            <ChevronDown aria-hidden className={cn("transition-transform duration-base ease-standard", !open && "rotate-180")} />
          </Button>
        </Tooltip>
      </div>
      {open ? (
        <div className="flex min-h-0 flex-1 flex-col border-t border-line">
          <Notice problem={problem} outOfRuns={outOfRuns} now={now} />
          <div role="tabpanel" tabIndex={-1} id={`lpx-bp-${tab}`} aria-labelledby={`lpx-bt-${tab}`} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-5 pt-3 scrollbar-thin">
            {tab === "log" ? <BuildLog attempt={attempt} /> : (
              <>
                <ResultHead
                  view={view} attempt={attempt} pending={pending} history={history} now={now}
                  onAsk={props.onAsk} onNext={props.onNext}
                  onOpenLog={() => onPick("log")} onRun={props.onRun} canRun={!busy && !outOfRuns}
                />
                {attempt && (live || (settled && attempt.outcome === "OK")) ? <TestRows view={view} attempt={attempt} live={live} onOpenFile={props.onOpenFile} /> : null}
                {pending && !attempt ? <TestRows view={view} attempt={null} live onOpenFile={props.onOpenFile} /> : null}
                {settled && attempt!.outcome === "BUILD_ERROR" && attempt!.purpose === "RUN" ? <BuildLog attempt={attempt} /> : null}
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

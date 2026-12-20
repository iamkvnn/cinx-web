import { ChevronDown, ChevronUp, Loader } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { cn } from "@/shared/lib/utils";
import { IconButton } from "../../../ui/Tip";
import { FailedTest, TallyLine } from "./Results";
import { IssueList } from "./Status";
import { tallyOf, testsOf, type Issue, type Target } from "./model";
import type { LabProjectSession } from "./use-lab-project-studio";

export type PanelTab = "results" | "log";
export interface PanelState { open: boolean; tab: PanelTab }

interface Props {
  s: LabProjectSession;
  issues: Issue[];
  state: PanelState;
  onState: (s: PanelState) => void;
  onJump: (t: Target) => void;
}

/**
 * The panel under the editor, collapsed until asked for: "Kết quả kiểm" (the summary, and only on a failure the issues
 * and the tests that failed, each jumping to its file) and "Log build". A click on a tab while it is collapsed opens it
 * on that tab; a click on the open tab collapses it; ⌘J does the same; a check that fails opens it by itself.
 */
export function BottomPanel({ s, issues, state, onState, onJump }: Props) {
  const { t } = useTranslation("studio");
  const tests = testsOf(s);
  const tally = tallyOf(tests);
  const checking = s.checkState === "checking" || s.checking;
  const failed = s.checkState === "failed";
  const secs = s.validation?.durationMs ? Math.round(s.validation.durationMs / 1000) : null;
  const failing = tests.filter((x) => x.solution !== null && x.solution !== "PASSED");

  const click = (tab: PanelTab) => onState(!state.open ? { open: true, tab } : state.tab === tab ? { open: false, tab } : { open: true, tab });
  const mark = checking ? <Loader aria-hidden className="size-3.5 animate-spin text-brand motion-reduce:animate-none" /> : failed ? <StatusDot status="WRONG_ANSWER" size="sm" /> : s.checkState === "passed" ? <StatusDot status="PASSED" size="sm" /> : null;

  return (
    <section aria-label={t("editor.labProject.panel.title")} className="shrink-0 border-t border-line bg-surface">
      <div role="tablist" aria-label={t("editor.labProject.panel.title")} className="flex h-9 items-center gap-1 px-2">
        {(["results", "log"] as const).map((k) => {
          const on = state.open && state.tab === k;
          return (
            <button key={k} type="button" role="tab" aria-selected={on} aria-controls="sp-panel" onClick={() => click(k)} className={cn("inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-xs font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", on ? "bg-soft text-fg" : "text-fg-muted hover:bg-soft hover:text-fg")}>
              {k === "results" ? mark : null}{t(`editor.labProject.panel.${k}`)}
            </button>
          );
        })}
        <span className="flex-1" />
        <IconButton label={t(state.open ? "editor.labProject.panel.collapse" : "editor.labProject.panel.expand")} keys="⌘J" icon={state.open ? ChevronDown : ChevronUp} aria-expanded={state.open} onClick={() => onState({ ...state, open: !state.open })} />
      </div>
      {state.open ? (
        <div id="sp-panel" role="tabpanel" className="h-56 overflow-y-auto border-t border-line bg-canvas p-3 scrollbar-thin">
          {state.tab === "results" ? (
            <div className="grid content-start gap-3">
              <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1">
                <TallyLine tally={tally} checking={checking} />
                {secs && !checking ? <span className="text-sm text-fg-subtle">{t("editor.labProject.panel.took", { count: secs })}</span> : null}
              </p>
              {failed && issues.length ? <div className="rounded-md border border-line bg-surface p-1.5"><IssueList issues={issues} onJump={onJump} /></div> : null}
              {failed && failing.length ? <ul className="m-0 grid list-none gap-2 p-0">{failing.map((x) => <FailedTest key={x.id} test={x} onOpenFile={(path) => onJump({ kind: "file", path })} />)}</ul> : null}
              {s.checkState === "passed" && !checking ? <p className="m-0 text-xs text-fg-subtle">{t("editor.labProject.panel.allPassed")}</p> : null}
            </div>
          ) : (
            <pre className="m-0 whitespace-pre-wrap font-code text-xs leading-relaxed text-fg">{s.validation?.buildLog ?? t("editor.labProject.panel.noLog")}</pre>
          )}
        </div>
      ) : null}
    </section>
  );
}

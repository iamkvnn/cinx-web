import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, Loader, SquareTerminal } from "lucide-react";
import { Splitter } from "@/features/player/components/lab/a/Splitter";
import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../../../ui/classes";
import { IconButton } from "../../../ui/Tip";
import { RecipeFilesTab } from "./RecipeFilesTab";
import { CheckSummary } from "./Matrix";
import type { MachineTermHandle } from "./Machine";
import { MachinePane } from "./MachinePane";
import { MachineTab } from "./MachineTab";
import { TaskEditor } from "./Scripts";
import { StatementOnly } from "./SettingsTab";
import { MachineButton, Shell, type ShellProps } from "./Shell";
import { ResultStrip, TaskMenu } from "./Strip";
import { TabSwitch } from "./Tabs";
import { TaskList } from "./TaskList";
import { type Issue, type Target } from "./model";
import { useRuns } from "./use-runs";
import { useWorkspaceState, type Tab } from "./use-workspace-state";

type Props = Omit<ShellProps, "onJump" | "onAddTask" | "onPanel" | "panelLabel" | "children" | "lead" | "initialFocus" | "machineButton" | "summary"> & { issues: Issue[]; initial: Target | null };

const TABS: Tab[] = ["statement", "machine", "files", "tasks"];
/** The tabs that work on the machine show the test machine's bottom panel. */
const WITH_MACHINE = new Set<Tab>(["machine", "files", "tasks"]);
const MIN_H = 260;
// where the keyboard lands when the workspace opens on each tab
const FOCUS: Record<Tab, string> = { statement: "#se-statement-text", machine: "[aria-current=location]", files: "[data-tree-path]", tasks: "[role=option][aria-selected=true]", settings: "#se-minutes" };

const openingTab = (): Tab | null => {
  const f = (n: string) => import.meta.env.DEV && previewProposal(n);
  return f("se-tab-files") ? "files" : f("se-tab-tasks") ? "tasks" : null;
};

/**
 * Phase E proposal for the Studio workspace: one concern per tab. Đề bài (write beside the learner view) · Máy (type,
 * image, packages, services, setup scripts on one page with an outline) · Tệp (the work dir as an IDE) · Nhiệm vụ (the
 * list and the selected task) · Cài đặt (session, ports, grading, CozX). The test machine is a bottom panel under
 * Máy, Tệp and Nhiệm vụ: one line while it is closed, at least 260px once it runs.
 */
export function WorkspaceE(props: Props) {
  const { t } = useTranslation("studio");
  const { s, issues, initial, ...shell } = props;
  const ws = useWorkspaceState(s, issues, initial, shell.wide);
  const m = s.machine;
  const term = useRef<MachineTermHandle>(null);
  const runs = useRuns(s, ws);
  const steps = s.content!.steps;
  const sel = ws.sel;
  const at = sel.kind === "task" ? steps.findIndex((x) => x.id === sel.id) : -1;
  const step = at >= 0 ? steps[at] : steps[0] ?? null;
  const stepAt = step ? steps.indexOf(step) : -1;
  const [panel, setPanel] = useState(m.state !== "closed");
  const [panelH, setPanelH] = useState(320);
  // a preview's opening tab; the shared state hook starts on the machine
  const [opened, setOpened] = useState(false);
  if (!opened) { setOpened(true); const o = openingTab(); if (o) ws.setTab(o); }
  // the machine coming up opens its panel
  const [seen, setSeen] = useState(m.state);
  if (seen !== m.state) { setSeen(m.state); if (m.state !== "closed") setPanel(true); }
  // out of minutes the panel still opens: it holds the card that says why no machine starts
  const showPanel = panel && (m.state !== "closed" || m.quotaOut);

  const keys = useRef({ panel });
  useEffect(() => { keys.current = { panel }; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== "j") return;
      e.preventDefault();
      e.stopPropagation();
      setPanel(!keys.current.panel);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const openMachine = () => {
    if (!WITH_MACHINE.has(ws.tab)) ws.setTab("machine");
    setPanel(true);
    if (m.state === "closed" && !m.quotaOut) m.open();
    else requestAnimationFrame(() => term.current?.focus());
  };

  const machineBar = (
    <div className="flex h-10 shrink-0 items-center gap-3 rounded-md bg-surface pl-3 pr-1.5 shadow-xs ring-1 ring-line">
      <SquareTerminal aria-hidden className="size-4 shrink-0 text-fg-muted" />
      <b className="text-xs font-extrabold uppercase tracking-wide text-fg-muted">{t("editor.labEnv.machine.pane")}</b>
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs text-fg-subtle">
        {m.opening || m.state === "starting" ? <Loader aria-hidden className="size-3.5 animate-spin" /> : <span aria-hidden className={cn("size-2 rounded-full", m.state === "ready" ? "bg-ok" : "bg-line-strong")} />}
        {t(`editor.labEnv.workspace.machineState.${m.state === "ready" ? "ready" : m.opening || m.state === "starting" ? "starting" : "closed"}`)}
      </span>
      <span className="flex-1" />
      {m.state === "closed" ? (
        <button type="button" onClick={openMachine} className={btn("ghost", "sm")}><SquareTerminal aria-hidden />{t("editor.labEnv.workspace.openMachine")}</button>
      ) : (
        <IconButton label={t("editor.labEnv.machine.unfold")} keys="⌘J" icon={ChevronUp} onClick={() => setPanel(true)} />
      )}
    </div>
  );

  return (
    <Shell
      {...shell}
      s={s}
      issues={issues}
      onJump={ws.jump}
      onAddTask={() => { ws.setTab("tasks"); ws.ops.add(); }}
      onPanel={() => setPanel(!panel)}
      panelLabel={t("editor.labEnv.workspace.pane")}
      lead={<TabSwitch tab={ws.tab} onTab={ws.setTab} tabs={TABS} />}
      summary={<CheckSummary s={s} onJump={ws.jump} />}
      machineButton={<MachineButton s={s} onClick={openMachine} active={showPanel} />}
      initialFocus={FOCUS[ws.tab]}
    >
      <>
      {ws.tab === "statement" ? (
        <div data-s3-scroller className="min-h-0 flex-1 overflow-y-auto bg-canvas scrollbar-thin"><StatementOnly s={s} /></div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col bg-canvas p-1.5">
          <div className="flex min-h-0 flex-1">
            {ws.tab === "machine" ? (
              <MachineTab s={s} />
            ) : ws.tab === "files" ? (
              <div className="min-h-0 min-w-0 flex-1">{s.recipeCatalog ? <RecipeFilesTab s={s} /> : <span aria-busy aria-label={t("editor.lab.page.loading")} className="skeleton block h-full rounded-md" />}</div>
            ) : (
              <div className="flex min-h-0 min-w-0 flex-1 gap-1.5">
                <aside aria-label={t("editor.labEnv.workspace.tabE.tasks")} className="flex w-72 shrink-0 flex-col overflow-hidden rounded-md bg-surface shadow-xs ring-1 ring-line">
                  <TaskList rich bare tasksOnly className="min-h-0 flex-1 pt-1.5" s={s} sel={step ? { kind: "task", id: step.id } : ws.sel} onSel={ws.setSel} ops={ws.ops} renaming={ws.renaming} onRename={ws.setRenaming} />
                </aside>
                <div className="min-h-0 min-w-0 flex-1 overflow-y-auto rounded-md bg-surface shadow-xs ring-1 ring-line scrollbar-thin">
                  {step ? (
                    <TaskEditor
                      key={step.id}
                      s={s}
                      id={step.id}
                      index={stepAt}
                      script={ws.script}
                      onScript={ws.setScript}
                      onTitle={(title) => ws.ops.update(step.id, { title })}
                      onPatch={(p) => ws.ops.update(step.id, p)}
                      strip={<ResultStrip s={s} id={step.id} withRun />}
                      actions={<TaskMenu s={s} id={step.id} index={stepAt} count={steps.length} ops={ws.ops} onRename={() => document.getElementById(`se-title-${step.id}`)?.focus()} />}
                    />
                  ) : (
                    <p className="m-0 grid h-full place-items-center p-6 text-center text-sm text-fg-subtle">{t("editor.labEnv.list.empty")}</p>
                  )}
                </div>
              </div>
            )}
          </div>
          {showPanel ? (
            <>
              <Splitter orientation="horizontal" value={panelH} min={MIN_H} max={640} direction={-1} onChange={setPanelH} label={t("editor.labEnv.machine.resize")} />
              <div className="flex shrink-0 flex-col overflow-hidden rounded-md shadow-xs ring-1 ring-line" style={{ height: panelH, minHeight: MIN_H }}>
                <MachinePane s={s} ws={ws} term={term} runs={runs} onCollapse={<IconButton label={t("editor.labEnv.machine.fold")} keys="⌘J" icon={ChevronDown} onClick={() => setPanel(false)} />} />
              </div>
            </>
          ) : (
            <div className="mt-1.5">{machineBar}</div>
          )}
        </div>
      )}
      </>
    </Shell>
  );
}

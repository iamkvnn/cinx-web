import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PanelLeftClose, PanelRight } from "lucide-react";
import type { LabProjectAttemptSummary, LabProjectView } from "@/shared/types/lab-project";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import type { LabLessonProps } from "../../props";
import { Splitter } from "../../a/Splitter";
import { Hints } from "../../a/StatementPane";
import { askAbout } from "../../environment/ask-excerpt";
import { excerptOf } from "../ask";
import { CodeArea } from "../CodeArea";
import { Explorer } from "../Explorer";
import { FileTabs } from "../FileTabs";
import { ProjectHeader } from "../Header";
import { ProjectPreview } from "../Preview";
import { ProjectHistory, StatementBody } from "../ProjectStatement";
import { ProjectStatusBar } from "../StatusBar";
import { PathCrumb, ResetButton, RunButtons, SaveState } from "../Toolbar";
import { isSettled } from "../model";
import { readSizes, useBox, writeSizes } from "../use-box";
import { openingPanel, type ProjectSession } from "../use-lab-project";
import { useBlamed, useFileScores, useStart } from "../use-start";
import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { BOTTOM_HEAD, BottomPanel, type BottomTab } from "./BottomPanel";
import { Rail, type RailTab } from "./Rail";

const SIZES_KEY = "cinx.lab.c.sizes";

interface Props extends LabLessonProps {
  view: LabProjectView;
  session: ProjectSession;
  history: LabProjectAttemptSummary[];
  now: number;
}

type Sizes = { side: number; console: number; split: number };

function PanelShell({ title, onCollapse, children }: { title: string; onCollapse: () => void; children: ReactNode }) {
  const { t } = useTranslation("player");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-line pl-4 pr-2">
        <h2 className="m-0 min-w-0 flex-1 truncate text-sm font-bold text-fg">{title}</h2>
        <Tooltip content={t("lab.project.rail.collapse")}>
          <Button variant="ghost" size="iconSm" aria-label={t("lab.project.rail.collapse")} onClick={onCollapse}><PanelLeftClose aria-hidden /></Button>
        </Tooltip>
      </div>
      {children}
    </div>
  );
}

/**
 * Concept C: P2's rail (Đề bài · Tệp · Gợi ý · Lần nộp) and side panel, the editor with its tabs in the centre, and P1's
 * result panel under it, folded until asked. Web stacks carry a browser frame on the right of the editor, which can expand
 * over the whole workbench.
 */
export function Workbench({ view, session, history, now, lesson, chapterSize, slim, onPrev, onNext, nextTitle }: Props) {
  const { t } = useTranslation("player");
  const web = view.stack.preview !== "none";
  const previewKind = view.stack.preview === "none" ? "static" : view.stack.preview;
  const { attempt, entries, active, tabs, changed, roleOf } = session;

  const [tab, setTab] = useState<RailTab>("statement");
  const [panelPref, setPanelOpen] = useState<boolean | null>(null);
  const [sizes, setSizes] = useState(() => readSizes<Sizes>(SIZES_KEY));
  const [rowRef, row] = useBox<HTMLDivElement>();
  const [colRef, col] = useBox<HTMLDivElement>();
  const [bodyRef, body] = useBox<HTMLDivElement>();
  const opening = openingPanel(Boolean(session.openingId));
  const [open, setOpen] = useState(opening.open);
  const [btab, setBtab] = useState<BottomTab>(opening.tab);
  const [split, setSplit] = useState(web);
  // the browser can take the whole workbench (Claude web's artifact panel); `shown` outlives `expanded` by the closing motion
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(import.meta.env.DEV && web && previewProposal("lp-preview-expanded"));
  const [shown, setShown] = useState(expanded);
  // what the browser covers is hidden once it has settled, so nothing under it can take focus or be read
  const [covered, setCovered] = useState(expanded);
  const toggleExpanded = useCallback((next: boolean) => {
    setExpanded(next);
    if (next) {
      setShown(true);
      window.setTimeout(() => setCovered(true), reduced ? 0 : 200);
    } else {
      setCovered(false);
      if (reduced) setShown(false);
      else window.setTimeout(() => setShown(false), 200);
    }
  }, [reduced]);
  const panelOpen = panelPref ?? row.w >= 1100;

  // a result that settles opens the panel, on the log when the build failed
  const [seen, setSeen] = useState<string | null>(session.openingId);
  if (attempt && isSettled(attempt) && attempt.id !== seen) {
    setSeen(attempt.id);
    setOpen(true);
    setBtab(attempt.outcome === "BUILD_ERROR" && attempt.purpose === "RUN" ? "log" : "result");
  }

  const go = useStart(view, session, now, () => { setOpen(true); setBtab("result"); });
  const scores = useFileScores(view, session, go.live);
  const blamed = useBlamed(session);
  const entry = roleOf(active);

  const pick = (next: BottomTab) => {
    if (!open) { setBtab(next); setOpen(true); }
    else if (btab === next) setOpen(false);
    else setBtab(next);
  };
  // ⌘J folds or opens the panel, as in VS Code; ⌘⇧E expands the browser and Esc brings it back
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "j") { e.preventDefault(); setOpen((o) => !o); }
      else if (web && (e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "e") { e.preventDefault(); toggleExpanded(!expanded); }
      else if (e.key === "Escape" && expanded) { e.preventDefault(); toggleExpanded(false); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [web, expanded, toggleExpanded]);

  const sideW = Math.round(Math.min(560, Math.max(260, sizes.side ?? 360)));
  // the editor keeps room for about twenty-four lines unless the learner dragged the divider
  const coMax = Math.max(160, col.h - 200);
  const editorFloor = Math.max(140, col.h - 8 - 88 - 300);
  const wanted = Math.max(140, sizes.console ?? col.h * 0.42);
  const coHeight = open ? Math.round(Math.min(coMax, sizes.console !== undefined ? wanted : Math.min(wanted, editorFloor))) : BOTTOM_HEAD;
  const browserMax = Math.max(280, body.w - 300);
  const browserW = Math.round(Math.min(browserMax, Math.max(280, sizes.split ?? body.w * 0.5)));
  const save = (next: Partial<Sizes>) => { const merged = { ...sizes, ...next }; setSizes(merged); writeSizes(SIZES_KEY, merged); };

  const rail = (next: RailTab) => {
    if (panelOpen && next === tab) setPanelOpen(false);
    else { setTab(next); setPanelOpen(true); }
  };
  const ask = (a: NonNullable<typeof attempt>) => {
    const failed = a.tests.filter((x) => x.status !== "PASSED" && x.status !== "SKIPPED").length;
    askAbout(excerptOf(a) || t("lab.tutor.fromResult", { count: failed }), "check", t("lab.tutor.fromResult", { count: failed }));
  };
  const collapse = () => setPanelOpen(false);

  const panel = (() => {
    switch (tab) {
      case "files":
        return (
          <Explorer
            className="h-full" entries={entries} dirs={session.dirs} active={active} onOpen={session.open} changed={changed} scores={scores} playKey={attempt && isSettled(attempt) ? attempt.id : null} blamed={blamed}
            problemFor={session.problemFor} onCreate={session.create} onCreateDir={session.createDir} onRename={session.rename} onDelete={session.remove} onDeleteDir={session.removeDir} onReset={session.reset}
            maxOwn={view.ownFiles.maxCount} onCollapse={collapse}
          />
        );
      case "statement":
        return <PanelShell title={t("lab.tabs.statement")} onCollapse={collapse}><div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4 scrollbar-thin"><StatementBody view={view} /></div></PanelShell>;
      case "hints":
        return <PanelShell title={t("lab.tabs.hints")} onCollapse={collapse}><div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4 scrollbar-thin"><Hints lessonId={view.lessonId} hints={view.hints} /></div></PanelShell>;
      case "history":
        return <PanelShell title={t("lab.tabs.history")} onCollapse={collapse}><div className="min-h-0 flex-1 overflow-y-auto px-2 pb-6 pt-3 scrollbar-thin"><ProjectHistory view={view} history={history} now={now} compact /></div></PanelShell>;
    }
  })();

  return (
    <div className="flex flex-col gap-3">
      <ProjectHeader lesson={lesson} chapterSize={chapterSize} view={view} slim={slim} onPrev={onPrev} onNext={onNext} nextTitle={nextTitle} />
      <div className="flex flex-col" style={{ height: "max(34rem, calc(100dvh - 13.75rem))" }}>
        <div ref={rowRef} className="relative flex min-h-0 flex-1">
          <div className={cn("contents", covered && "invisible")} inert={shown} aria-hidden={shown || undefined}>
          <Rail active={tab} open={panelOpen} onPick={rail} counts={{ files: entries.length, hints: view.hints.length, history: history.length }} />
          {panelOpen ? (
            <>
              <section aria-label={t("lab.project.rail.panel")} className="ml-2 min-w-0 shrink-0 overflow-hidden rounded-lg bg-surface shadow-sm" style={{ width: sideW } as CSSProperties}>{panel}</section>
              <Splitter orientation="vertical" value={sideW} min={260} max={560} onChange={(n) => save({ side: n })} label={t("lab.project.editor.resizeSide")} />
            </>
          ) : <span className="w-2 shrink-0" />}
          <div ref={colRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
            <section aria-label={t("lab.project.editor.region")} className="laba-editor flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-surface shadow-sm transition-shadow duration-base ease-standard">
              <FileTabs tabs={tabs} active={active} entryOf={roleOf} changed={changed} blamed={blamed} onSelect={session.setActive} onClose={session.close} />
              <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line pl-3 pr-2.5">
                <PathCrumb path={active} locked={entry?.role !== "EDITABLE"} className="min-w-0 max-w-[40%] shrink-0" />
                <SaveState state={session.saveState} hasSaved={session.hasSaved} onRetry={session.retrySave} />
                <span className="flex-1" />
                {web ? (
                  <Tooltip content={split ? t("lab.project.editor.splitOff") : t("lab.project.editor.splitOn")}>
                    <Button variant="ghost" size="iconSm" aria-label={split ? t("lab.project.editor.splitOff") : t("lab.project.editor.splitOn")} aria-pressed={split} onClick={() => setSplit((s) => !s)} className="aria-pressed:bg-brand-subtle aria-pressed:text-brand"><PanelRight aria-hidden /></Button>
                  </Tooltip>
                ) : null}
                <ResetButton path={active} disabled={entry?.role !== "EDITABLE" || !changed.has(active)} onReset={() => session.reset(active)} />
                <RunButtons onRun={() => go.start("RUN")} onSubmit={() => go.start("SUBMIT")} running={go.running} busy={go.busy} blocked={go.blocked} />
              </div>
              <div ref={bodyRef} className="flex min-h-0 flex-1">
                <div className="flex min-w-0 flex-1 flex-col"><CodeArea session={session} /></div>
                {web && split && !covered ? (
                  <>
                    <Splitter orientation="vertical" value={browserW} min={280} max={browserMax} direction={-1} onChange={(n) => save({ split: n })} label={t("lab.project.editor.resizeRight")} />
                    <div className="flex min-h-0 shrink-0 flex-col overflow-hidden rounded-md border border-line" style={{ width: browserW }}>
                      <ProjectPreview kind={previewKind} files={session.previewFiles} expanded={false} onExpand={() => toggleExpanded(true)} className="min-h-0 flex-1" />
                    </div>
                  </>
                ) : null}
              </div>
            </section>
            {open ? <Splitter orientation="horizontal" value={coHeight} min={BOTTOM_HEAD + 60} max={coMax} direction={-1} onChange={(n) => save({ console: n })} label={t("lab.workspace.resizeConsole")} /> : <span className="h-2 shrink-0" />}
            <section aria-label={t("lab.project.console.label")} className="shrink-0 overflow-hidden rounded-lg bg-surface shadow-sm transition-[height] duration-slow ease-standard motion-reduce:transition-none" style={{ height: coHeight }}>
              <BottomPanel
                view={view} attempt={attempt} pending={go.pending} history={history} problem={session.problem} outOfRuns={go.outOfRuns} busy={go.busy} now={now}
                tab={btab} open={open} onPick={pick} onToggle={() => setOpen((o) => !o)}
                onRun={() => go.start("RUN")} onAsk={ask} onNext={onNext} onOpenFile={(p) => session.open(p)}
              />
            </section>
          </div>
          </div>
          {shown ? (
            <section aria-label={t("lab.project.preview.frame")} className={cn("absolute inset-0 flex flex-col overflow-hidden rounded-lg bg-surface shadow-sm", expanded ? "lpx-expand" : "lpx-collapse")}>
              <ProjectPreview kind={previewKind} files={session.previewFiles} expanded onExpand={() => toggleExpanded(false)} className="min-h-0 flex-1" />
            </section>
          ) : null}
        </div>
        <ProjectStatusBar view={view} fileCount={entries.length} now={now} />
      </div>
    </div>
  );
}


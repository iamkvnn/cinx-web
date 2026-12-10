import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronsLeft, ChevronUp, FileText, FolderTree, Globe, History, Keyboard, ListChecks, Maximize2, Minimize2, Radio, Search, SendHorizontal, Sparkles, SquareTerminal, type LucideIcon } from "lucide-react";
import type { LabEnvironmentAttemptSummary, LabEnvironmentView } from "@/shared/types/lab-environment";
import { previewProposal } from "@/shared/config/preview";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import type { LabLessonProps } from "../../props";
import { Splitter } from "../../a/Splitter";
import { readSizes, writeSizes } from "../../project/use-box";
import { EditorBody } from "../Files";
import { MachineTree } from "../Tree";
import { Gate } from "../Gate";
import { EndingBanner } from "../Ending";
import { MachinePreview } from "../Machine";
import { EnvHistory } from "../Panels";
import { Foot, TasksBody } from "../Guide";
import { MachineNotice } from "../Session";
import { portsOf } from "../model";
import { useSubmitKey, type Machine } from "../use-lab-environment";
import type { MachineFiles } from "../use-machine-files";
import { darkIcon, TerminalPanel } from "./TerminalPanel";
import { PortsView, StatusBar, TitleBar } from "./parts";
import { useCozxHost } from "./use-cozx-host";
import { WorkTabs, type WorkTab } from "./WorkTabs";
import { Palette, type PaletteEntry } from "./Palette";
import { Shortcuts } from "./Shortcuts";
import { Results } from "./Results";
import { baseName } from "../../project/model";
import { askAbout } from "../ask-excerpt";

type Side = "tasks" | "files" | "cozx" | "history";
type Bottom = "terminal" | "ports" | "results";

interface Props extends LabLessonProps {
  view: LabEnvironmentView;
  machine: Machine;
  files: MachineFiles;
  history: LabEnvironmentAttemptSummary[];
  now: number;
}

const SIZES_KEY = "cinx.lab.env.ide";
const opening = (): { side: Side | null; bottom: Bottom; preview: number | null } => {
  const f = (n: string) => import.meta.env.DEV && previewProposal(n);
  return {
    side: f("le-side-off") ? null : f("le-files") ? "files" : f("assistant") ? "cozx" : "tasks",
    bottom: f("le-ports") ? "ports" : f("le-results") ? "results" : "terminal",
    preview: f("le-preview") ? 80 : null,
  };
};

/**
 * The lab workspace (phase E): an IDE's layout with a lab console's urgency. From the IDE: an activity rail that opens one
 * side panel at a time (tasks, files, CozX, submissions; the active icon or ⌘B folds it), files and port
 * previews as tabs of one editor group, a bottom panel with the shells (tabs, split, drag to split, maximise) and the
 * ports, a status bar for the machine. From the lab console: the clock as a dark pill beside Kết thúc phiên and Nộp bài
 * in the title bar, the tasks' progress kept on the rail when the guide is folded, the time banner over the machine.
 */
export function IdeLayout({ view, machine, files, history, now, lesson, chapterSize, slim, onPrev, onNext, nextTitle }: Props) {
  const { t } = useTranslation("player");
  useSubmitKey(machine);
  const start = opening();
  const [side, setSide] = useState<Side | null>(start.side);
  const [lastSide, setLastSide] = useState<Side>(start.side ?? "tasks");
  const [bottom, setBottom] = useState<Bottom>(start.bottom);
  const ports = portsOf(view, t("lab.env.preview.plain"));
  // a lab with a web page opens it as a tab beside the files, as an IDE's simple browser
  const [previews, setPreviews] = useState<number[]>(() => (ports[0] ? [start.preview ?? ports[0].port] : []));
  const [work, setWork] = useState<WorkTab | null>(() => (start.preview ? { kind: "preview", port: start.preview } : null));
  const [maxPanel, setMaxPanel] = useState(false);
  const flag = (n: string) => import.meta.env.DEV && previewProposal(n);
  const [palette, setPalette] = useState<"files" | "commands" | null>(() => (flag("le-palette") ? "commands" : flag("le-quick") ? "files" : null));
  const [keysOpen, setKeysOpen] = useState(() => flag("le-keys"));
  const [full, setFull] = useState(() => flag("le-full"));
  const [panelOpen, setPanelOpen] = useState(!(import.meta.env.DEV && previewProposal("le-panel-off")));
  const [sizes, setSizes] = useState(() => readSizes<{ side: number; panel: number }>(SIZES_KEY));
  const sideW = Math.round(Math.min(520, Math.max(280, sizes.side ?? 340)));
  const panelH = Math.round(Math.min(560, Math.max(140, sizes.panel ?? 300)));
  const save = (next: Partial<{ side: number; panel: number }>) => { const all = { ...sizes, ...next }; setSizes(all); writeSizes(SIZES_KEY, all); };
  const ready = machine.phase === "READY";
  const tutor = view.tutorEnabled !== false;
  const shown: WorkTab | null = work ?? (files.active ? { kind: "file", path: files.active } : null);
  const activate = (tab: WorkTab) => { setWork(tab.kind === "preview" ? tab : null); if (tab.kind === "file") files.setActive(tab.path); };
  const openPreview = (port: number) => { setPreviews((cur) => (cur.includes(port) ? cur : [...cur, port])); setWork({ kind: "preview", port }); setMaxPanel(false); };
  const closeTabs = (list: WorkTab[]) => {
    list.forEach((x) => { if (x.kind === "file") files.close(x.path); });
    const gone = new Set(list.flatMap((x) => (x.kind === "preview" ? [x.port] : [])));
    setPreviews((cur) => cur.filter((p) => !gone.has(p)));
    if (work && work.kind === "preview" && gone.has(work.port)) setWork(null);
  };
  const pick = (s: Side) => { if (side === s) { setSide(null); return; } setSide(s); setLastSide(s); };
  const openCozx = useCallback(() => { setSide("cozx"); setLastSide("cozx"); }, []);
  const closeCozx = useCallback(() => setSide((s) => (s === "cozx" ? null : s)), []);
  const hostRef = useCozxHost(tutor, openCozx, closeCozx);

  // a preview's excerpt already in the composer ("le-excerpt"), as after "Hỏi CozX về đoạn này"
  useEffect(() => {
    if (!import.meta.env.DEV || !previewProposal("le-excerpt")) return;
    const id = window.setTimeout(() => void import("@/dev/fixtures/lab-environment-machine").then((m) => askAbout(m.REFUSED_LINES, "terminal", "Terminal 1")), 400);
    return () => window.clearTimeout(id);
  }, []);

  // ⌘B folds and unfolds the side panel, ⌘J the bottom panel, as in an IDE
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") { e.preventDefault(); setSide((s) => (s ? null : lastSide)); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") { e.preventDefault(); setPanelOpen((o) => !o); }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "p") { e.preventDefault(); setPalette("files"); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette("commands"); }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "f") { e.preventDefault(); setFull((f) => !f); }
      // "?" opens the keys, unless the learner is typing (an input, the editor, a terminal)
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA)$/.test(e.target.tagName));
      if (e.key === "?" && !typing) { e.preventDefault(); setKeysOpen(true); }
      if (e.key === "Escape" && full) setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lastSide, full]);

  // a submission that comes back graded shows its results in the bottom panel
  const graded = machine.attempt && !machine.submitting && !machine.busy && machine.attempt.status === "DONE" && machine.attempt.outcome === "OK" ? machine.attempt : null;
  const failed = graded ? graded.steps.filter((x) => !x.passed).length : 0;
  const [awaiting, setAwaiting] = useState(false);
  if (machine.submitting && !awaiting) setAwaiting(true);
  if (awaiting && graded) {
    setAwaiting(false);
    setBottom("results");
    setPanelOpen(true);
  }

  const items: { id: Side; icon: LucideIcon; label: string; count?: number }[] = [
    { id: "tasks", icon: ListChecks, label: t("lab.env.rail.tasks"), count: view.steps.length },
    { id: "files", icon: FolderTree, label: t("lab.env.rail.files") },
    ...(tutor ? [{ id: "cozx" as const, icon: Sparkles, label: "CozX" }] : []),
    { id: "history", icon: History, label: t("lab.env.rail.history"), count: history.length || undefined },
  ];
  const sideTitle = items.find((x) => x.id === side)?.label;
  const panelActions = (
    <>
      {panelOpen ? <MaxButton on={maxPanel} onToggle={() => setMaxPanel(!maxPanel)} /> : null}
      <Tooltip content={<span className="flex items-center gap-1.5">{panelOpen ? t("lab.env.ide.foldPanel") : t("lab.env.ide.unfoldPanel")}<Kbd>⌘J</Kbd></span>}>
        <button type="button" aria-label={panelOpen ? t("lab.env.ide.foldPanel") : t("lab.env.ide.unfoldPanel")} aria-expanded={panelOpen} onClick={() => { setPanelOpen(!panelOpen); setMaxPanel(false); }} className={darkIcon}>{panelOpen ? <ChevronDown aria-hidden /> : <ChevronUp aria-hidden />}</button>
      </Tooltip>
    </>
  );

  // full screen covers the page: everything else goes inert, so focus and screen readers stay in the workspace
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!full || !el) return;
    const made: Element[] = [];
    const hide = (sib: Element) => { if (!sib.hasAttribute("inert") && !sib.contains(el)) { sib.setAttribute("inert", ""); made.push(sib); } };
    const levels: Element[] = [];
    // up to the app root only: portals on the body (toasts, dialogs) stay usable
    for (let node: Element | null = el; node?.parentElement && node.parentElement !== document.body; node = node.parentElement) levels.push(node.parentElement);
    levels.forEach((parent) => [...parent.children].forEach(hide));
    // what the page mounts later (the outline's toggle) goes inert too
    const watch = new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach((n) => { if (n instanceof Element) hide(n); })));
    levels.forEach((parent) => watch.observe(parent, { childList: true }));
    return () => { watch.disconnect(); made.forEach((n) => n.removeAttribute("inert")); };
  }, [full]);
  const fileEntries: PaletteEntry[] = files.entries.map((f) => ({ id: f.path, label: baseName(f.path), hint: f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : undefined, icon: FileText, run: () => { void files.open(f.path); activate({ kind: "file", path: f.path }); } }));
  const commands: PaletteEntry[] = [
    { id: "submit", label: t("lab.toolbar.submit"), hint: "⌘↵", icon: SendHorizontal, run: () => { if (ready) machine.submit(); } },
    { id: "files", label: t("lab.env.ide.keys.quickOpen"), hint: "⌘P", icon: Search, run: () => setPalette("files") },
    { id: "side", label: side ? t("lab.env.ide.fold") : t("lab.env.ide.unfold"), hint: "⌘B", icon: ChevronsLeft, run: () => setSide(side ? null : lastSide) },
    { id: "panel", label: panelOpen ? t("lab.env.ide.foldPanel") : t("lab.env.ide.unfoldPanel"), hint: "⌘J", icon: SquareTerminal, run: () => setPanelOpen(!panelOpen) },
    { id: "results", label: t("lab.env.ide.results.open"), icon: ListChecks, run: () => { setBottom("results"); setPanelOpen(true); } },
    ...ports.map((p) => ({ id: `port-${p.port}`, label: t("lab.env.ide.openPort", { label: p.label, port: p.port }), icon: Globe, run: () => openPreview(p.port) })),
    ...(tutor ? [{ id: "cozx", label: t("lab.env.ide.askCozx"), hint: "⌘I", icon: Sparkles, run: openCozx }] : []),
    { id: "full", label: full ? t("lab.env.ide.exitFull") : t("lab.env.ide.full"), hint: "⌘⇧F", icon: full ? Minimize2 : Maximize2, run: () => setFull(!full) },
    { id: "keys", label: t("lab.env.ide.keys.title"), hint: "?", icon: Keyboard, run: () => setKeysOpen(true) },
  ];

  return (
    <div ref={rootRef} className={cn("flex flex-col overflow-hidden bg-surface ring-1 ring-line", full ? "fixed inset-0 z-overlay" : "rounded-lg shadow-sm")} style={full ? undefined : { height: "max(36rem, calc(100dvh - 5.5rem))" }}>
      {palette ? <Palette mode={palette} entries={palette === "files" ? fileEntries : commands} onClose={() => setPalette(null)} /> : null}
      <Shortcuts open={keysOpen} onOpenChange={setKeysOpen} />
      <TitleBar
        lesson={lesson} chapterSize={chapterSize} view={view} machine={machine} onPrev={onPrev} onNext={onNext} nextTitle={nextTitle} pill slim={slim && !full}
        tools={(
          <Tooltip content={<span className="flex items-center gap-1.5">{full ? t("lab.env.ide.exitFull") : t("lab.env.ide.full")}<Kbd>⌘⇧F</Kbd></span>}>
            <button type="button" aria-label={full ? t("lab.env.ide.exitFull") : t("lab.env.ide.full")} aria-pressed={full} onClick={() => setFull(!full)} className="grid size-8 shrink-0 place-items-center rounded-sm text-fg-muted outline-none transition-colors duration-fast hover:bg-soft hover:text-fg focus-visible:ring-2 focus-visible:ring-brand/40">{full ? <Minimize2 aria-hidden className="size-4" /> : <Maximize2 aria-hidden className="size-4" />}</button>
          </Tooltip>
        )}
      />
      <MachineNotice machine={machine} view={view} className="shrink-0" />
      {/* islands: the side panel, the editor and the bottom panel float as soft cards on the canvas */}
      <div className="flex min-h-0 flex-1 bg-canvas">
        <nav aria-label={t("lab.env.ide.rail")} className="flex w-12 shrink-0 flex-col items-center gap-1 py-2">
          {items.map((x) => {
            const on = side === x.id;
            return (
              <Tooltip key={x.id} content={x.label} side="right">
                <button type="button" aria-label={x.label} aria-pressed={on} onClick={() => pick(x.id)} className={cn("relative grid size-10 place-items-center rounded-md outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-5", on ? "bg-brand-subtle text-brand" : "text-fg-muted hover:bg-soft hover:text-fg")}>
                  <x.icon aria-hidden className={cn(x.id === "cozx" && !on && "text-ai")} />
                  {on ? <span aria-hidden className="absolute -left-1 top-2 h-6 w-0.5 rounded-full bg-brand" /> : null}
                  {x.count ? <span aria-hidden className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-soft px-1 text-xs font-bold leading-none tabular-nums text-fg-muted ring-2 ring-canvas">{x.count}</span> : null}
                </button>
              </Tooltip>
            );
          })}
        </nav>
        {/* the aside stays mounted while folded: it holds CozX's box, and the assistant would otherwise dock beside the page */}
        <aside aria-label={sideTitle} className={cn("my-1.5 flex min-w-0 shrink-0 flex-col overflow-hidden rounded-md bg-surface shadow-xs ring-1 ring-line", !side && "hidden")} style={{ width: sideW }}>
              <div className={cn("flex h-10 shrink-0 items-center gap-2 border-b border-line pl-4 pr-1.5", side === "cozx" && "hidden")}>
                <h2 className="m-0 min-w-0 flex-1 truncate text-xs font-extrabold uppercase tracking-wide text-fg-muted">{sideTitle}</h2>
                <Tooltip content={<span className="flex items-center gap-1.5">{t("lab.env.ide.fold")}<Kbd>⌘B</Kbd></span>}><button type="button" aria-label={t("lab.env.ide.fold")} onClick={() => setSide(null)} className="grid size-7 place-items-center rounded-sm text-fg-subtle outline-none hover:bg-soft hover:text-fg focus-visible:ring-2 focus-visible:ring-brand/40"><ChevronsLeft aria-hidden className="size-4" /></button></Tooltip>
              </div>
              {tutor ? <div ref={hostRef} className={cn("min-h-0 flex-1 overflow-hidden", side !== "cozx" && "hidden")} /> : null}
              {side === "tasks" ? (
                <>
                  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3 scrollbar-thin"><TasksBody view={view} machine={machine} tutor={tutor} /></div>
                  <Foot view={view} machine={machine} onNext={onNext} noSubmit />
                </>
              ) : side === "files" ? (
                <MachineTree files={files} workDir={view.workDir} className="min-h-0 flex-1" />
              ) : side === "history" ? (
                <div className="min-h-0 flex-1 overflow-y-auto p-4 scrollbar-thin"><EnvHistory view={view} history={history} now={now} compact /></div>
              ) : null}
        </aside>
        {side ? <Splitter orientation="vertical" value={sideW} min={280} max={520} onChange={(n) => save({ side: n })} label={t("lab.env.editor.resizeSide")} /> : null}
        <main className={cn("my-1.5 mr-1.5 flex min-w-0 flex-1 flex-col", !side && "ml-0")}>
          {!ready ? (
            <Gate view={view} machine={machine} className="min-h-0 flex-1 overflow-hidden rounded-md bg-ink text-white" />
          ) : (
            <>
              <div className="shrink-0 overflow-hidden rounded-md empty:hidden [&:not(:empty)]:mb-1.5"><EndingBanner view={view} machine={machine} /></div>
              {/* the editor's own focus ring is left out here: the caret shows focus, as in an IDE */}
              <section aria-label={t("lab.env.ide.editor")} className={cn("flex min-h-0 flex-1 flex-col overflow-hidden rounded-md bg-surface shadow-xs ring-1 ring-line [&_.cm-focused::after]:!hidden", maxPanel && "hidden")}>
                <WorkTabs files={files} previews={ports.filter((p) => previews.includes(p.port))} active={shown} onActivate={activate} onClose={closeTabs} onReveal={() => { setSide("files"); setLastSide("files"); }} previewUrlOf={machine.previewUrlOf} />
                {shown?.kind === "preview" ? (
                  <MachinePreview machine={machine} port={shown.port} expanded={false} className="min-h-0 flex-1" />
                ) : (
                  <EditorBody files={files} tutor={tutor} />
                )}
              </section>
              {maxPanel || !panelOpen ? null : <Splitter orientation="horizontal" value={panelH} min={140} max={560} direction={-1} onChange={(n) => save({ panel: n })} label={t("lab.env.ide.resizePanel")} />}
              <div className={cn("flex flex-col overflow-hidden rounded-md shadow-xs", maxPanel && panelOpen ? "min-h-0 flex-1" : "shrink-0", !panelOpen && "mt-1.5")} style={maxPanel || !panelOpen ? undefined : { height: panelH }}>
                <TerminalPanel
                  machine={machine}
                  tutor={tutor}
                  initial={previewProposal("le-split") ? [[1, 2]] : previewProposal("le-term2") ? [[1], [2]] : undefined}
                  lead={<BottomSwitch value={bottom} onChange={(v) => { setBottom(v); setPanelOpen(true); }} ports={ports.length} failed={failed} />}
                  trail={panelActions}
                  folded={!panelOpen}
                  other={bottom === "ports" ? <PortsView ports={ports} machine={machine} onPreview={openPreview} /> : bottom === "results" ? <Results view={view} machine={machine} tutor={tutor} onTask={() => { setSide("tasks"); setLastSide("tasks"); }} /> : undefined}
                  className="min-h-0 flex-1"
                />
              </div>
            </>
          )}
        </main>
      </div>
      <StatusBar view={view} machine={machine} ports={ports} onPorts={() => { setBottom("ports"); setPanelOpen(true); }} onKeys={() => setKeysOpen(true)} />
    </div>
  );
}

/** TERMINAL · CỔNG · KẾT QUẢ, the bottom panel's views, in the IDE's small caps; KẾT QUẢ counts failed tasks in red. */
function BottomSwitch({ value, onChange, ports, failed }: { value: Bottom; onChange: (v: Bottom) => void; ports: number; failed: number }) {
  const { t } = useTranslation("player");
  const tab = (id: Bottom, icon: LucideIcon, label: string, count?: number, bad?: boolean) => {
    const Icon = icon;
    return (
      <button type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)} className={cn("inline-flex h-9 items-center gap-1.5 border-b-2 px-2 text-xs font-bold uppercase tracking-wide outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60", value === id ? "border-pop text-white" : "border-transparent text-white/55 hover:text-white")}>
        <Icon aria-hidden className="size-3.5" />{label}{count ? <span className={cn("rounded-xs px-1 tabular-nums", bad ? "bg-bad text-on-brand" : "bg-white/10")}>{count}</span> : null}
      </button>
    );
  };
  return (
    <div role="tablist" aria-label={t("lab.env.ide.panel")} className="mr-2 flex shrink-0 items-center gap-1 border-r border-white/10 pr-2">
      {tab("terminal", SquareTerminal, t("lab.env.ide.terminal"))}
      {ports ? tab("ports", Radio, t("lab.env.ide.portsTab"), ports) : null}
      {tab("results", ListChecks, t("lab.env.ide.results.tab"), failed, true)}
    </div>
  );
}


/** "Phóng to bảng": the shells take the editor's room too, as an IDE's maximised panel; again to bring it back. */
function MaxButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const { t } = useTranslation("player");
  const label = on ? t("lab.env.ide.restorePanel") : t("lab.env.ide.maxPanel");
  return (
    <Tooltip content={label}>
      <button type="button" aria-label={label} aria-pressed={on} onClick={onToggle} className={darkIcon}>{on ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}</button>
    </Tooltip>
  );
}

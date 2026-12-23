import { useCallback, useRef, useState } from "react";
import { FolderTree } from "lucide-react";
import { useTranslation } from "react-i18next";
import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import { baseOf } from "./model";
import { BottomPanel, type PanelState } from "./BottomPanel";
import { EditorTabs } from "./EditorTabs";
import { CodePane, FileFacts, MarkerNote, StarterState, ViewSwitch } from "./FileEditor";
import type { CodeEditorHandle } from "@/shared/ui/CodeEditor";
import { cleanPath, dirOf, isBlank, join, resultsOf, roleOfPath, starterOf, testsOf, type FileView, type Issue, type Target } from "./model";
import { RoleChip, RoleIcon } from "./Roles";
import { reveal } from "./reveal";
import { Shell, type ShellProps } from "./Shell";
import { SettingsCard, StatementOnlyCard } from "./Statement";
import { TreeAddButton } from "./TreeAdd";
import { FileTree, type Editing, type TreeActions } from "./Tree";
import { useFileOps } from "./use-file-ops";
import { useLandOnce } from "../../../lib/use-land-once";

type Props = Omit<ShellProps, "onJump" | "onAddFile" | "onPanel" | "children" | "lead" | "initialFocus"> & { issues: Issue[]; initial: Target | null };
type Tab = "statement" | "project";

/** The segmented top-level switch in the header strip: "Đề bài & cài đặt" | "Project". */
function TabSwitch({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const { t } = useTranslation("studio");
  return (
    <div role="tablist" aria-label={t("editor.labProject.workspace.tabs")} className="inline-flex gap-0.5 rounded-ctl bg-soft p-0.5">
      {(["statement", "project"] as const).map((k) => (
        <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => onTab(k)} className={cn("inline-flex h-7 items-center rounded-sm px-3 text-sm font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", tab === k ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}>
          {t(`editor.labProject.workspace.tab.${k}`)}
        </button>
      ))}
    </div>
  );
}

/**
 * Concept C: the statement and settings are one tab, the project the other. The project is a plain folder tree on the
 * left (a right-click menu does what an IDE's does), one editor in the centre with a fixed strip of tabs, and a bottom
 * panel, collapsed until asked for, with the check's result and the build log. Roles are an icon on the tree row and a
 * chip in the editor's header; a new file's role comes from its path.
 */
export function CWorkspace(props: Props) {
  const { t } = useTranslation("studio");
  const { s, issues, initial, ...shell } = props;
  const ops = useFileOps(s);
  const codeEditor = useRef<CodeEditorHandle>(null);
  const c = s.content!;
  const scroller = useRef<HTMLDivElement>(null);
  const first = () => {
    const at = issues.find((i) => i.target && i.target.kind !== "statement")?.target;
    const path = at && at.kind !== "statement" ? at.path : undefined;
    return path && c.files.some((f) => f.path === path) ? path : (c.files.find((f) => f.role === "EDITABLE") ?? c.files[0])?.path ?? null;
  };
  const [tab, setTab] = useState<Tab>("project");
  const [active, setActive] = useState<string | null>(first);
  const [tabs, setTabs] = useState<string[]>(() => (previewProposal("sp-many-tabs") ? c.files.slice(0, 10).map((f) => f.path) : first() ? [first()!] : []));
  const [view, setView] = useState<FileView>("solution");
  const [emptyDirs, setEmptyDirs] = useState<string[]>([]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  // collapsed by default; a check that has failed is the one thing worth opening for
  const [panel, setPanel] = useState<PanelState>({ open: s.checkState === "failed", tab: "results" });
  const [seen, setSeen] = useState(s.checkState);
  if (s.checkState !== seen) {
    setSeen(s.checkState);
    if (s.checkState === "failed") setPanel({ open: true, tab: "results" });
  }
  const blank = isBlank(c);
  const file = c.files.find((f) => f.path === active) ?? c.files.find((f) => tabs.includes(f.path)) ?? c.files[0];

  const open = useCallback((path: string) => {
    setActive(path);
    setTabs((cur) => (cur.includes(path) ? cur : [...cur, path]));
  }, []);
  const closeTab = (path: string) => {
    const left = tabs.filter((p) => p !== path);
    setTabs(left);
    if (active === path) setActive(left[left.length - 1] ?? null);
  };

  const jump = useCallback((tg: Target) => {
    if (tg.kind === "statement") {
      setTab("statement");
      requestAnimationFrame(() => { const box = scroller.current; if (box) reveal(box, box.querySelector("#sp-statement"), box.querySelector<HTMLElement>("#sp-statement-text")); });
      return;
    }
    setTab("project");
    open(tg.path);
    if (tg.kind === "file" && tg.view) setView(tg.view);
    if (tg.kind === "test") setPanel({ open: true, tab: "results" });
  }, [open]);

  useLandOnce(initial, shell.wide, jump);

  // ---------- the tree's actions ----------
  const taken = (path: string) => c.files.some((f) => f.path === path || f.path.startsWith(`${path}/`)) || emptyDirs.includes(path);
  const remap = (from: string, to: string) => {
    const m = (p: string) => (p === from ? to : p.startsWith(`${from}/`) ? `${to}/${p.slice(from.length + 1)}` : p);
    setTabs((cur) => cur.map(m));
    setActive((a) => (a ? m(a) : a));
    setEmptyDirs((d) => d.map(m));
  };

  const commit = (e: Editing, raw: string): string | null => {
    const name = raw.trim();
    if (!name) return t("editor.labProject.tree.nameEmpty");
    if (e.kind === "rename") {
      const to = cleanPath(join(dirOf(e.path), name));
      if (!to || name.includes("/")) return t("editor.labProject.tree.pathInvalid");
      if (to !== e.path && taken(to)) return t("editor.labProject.tree.pathTaken");
      if (to !== e.path) {
        if (e.dir) ops.renameDir(e.path, to);
        else ops.rename(e.path, to);
        remap(e.path, to);
      }
    } else {
      const to = cleanPath(join(e.dir, name));
      if (!to) return t("editor.labProject.tree.pathInvalid");
      if (taken(to)) return t("editor.labProject.tree.pathTaken");
      if (e.kind === "dir") setEmptyDirs((d) => [...d, to]);
      else {
        const role = roleOfPath(to);
        ops.add(to, role);
        open(to);
        setView("solution");
        // a role found from the path is said once, with a way to change it
        if (role !== "EDITABLE") s.toasts.push({ text: t("editor.labProject.tree.roleInferred", { role: t(`editor.labProject.role.${role}`) }), tone: "info", action: { label: t("editor.labProject.tree.roleChange"), onClick: () => { open(to); setRoleOpen(true); } } });
      }
    }
    setEditing(null);
    return null;
  };

  const remove = (path: string, dir: boolean) => {
    const paths = dir ? c.files.filter((f) => f.path.startsWith(`${path}/`)).map((f) => f.path) : [path];
    ops.remove(paths);
    if (dir) setEmptyDirs((d) => d.filter((x) => x !== path && !x.startsWith(`${path}/`)));
    const left = tabs.filter((p) => !paths.includes(p));
    setTabs(left);
    if (active && paths.includes(active)) setActive(left[left.length - 1] ?? null);
    s.toasts.push({ text: t("editor.labProject.tree.deleted", { name: baseOf(path) }), tone: "info" });
  };

  const actions: TreeActions = {
    open: (p) => { open(p); setView("solution"); },
    startNew: (kind, dir) => setEditing({ kind, dir }),
    startRename: (path, dir) => setEditing({ kind: "rename", path, dir }),
    duplicate: (p) => { const to = ops.duplicate(p); if (to) open(to); },
    remove,
    role: (p, r) => ops.role(p, r),
    copyPath: (p) => {
      void navigator.clipboard?.writeText(p).then(() => s.toasts.push({ text: t("editor.labProject.tree.copied"), tone: "info", duration: 2500 })).catch(() => undefined);
    },
  };
  const addHere = () => { setTab("project"); setEditing({ kind: "file", dir: file ? dirOf(file.path) : "" }); };

  const editable = file?.role === "EDITABLE";
  const shown = editable && view === "starter";
  const code = file ? (shown ? starterOf(file) : file.solution) : "";
  const starterIssue = file && shown ? issues.find((i) => i.key === "STARTER_PASSES" && i.target?.kind === "file" && i.target.path === file.path) : undefined;

  return (
    <Shell {...shell} s={s} issues={issues} onJump={jump} onAddFile={addHere} onPanel={() => setPanel((p) => ({ ...p, open: !p.open }))} lead={<TabSwitch tab={tab} onTab={setTab} />} initialFocus={blank ? "[role=tab][aria-selected=true]" : "#sp-statement-text, [role=tab][aria-selected=true]"}>
      <>
      {blank ? (
        <p className="m-0 min-h-0 flex-1 bg-canvas p-6 text-sm text-fg-muted">{t("editor.labProject.editor.empty")}</p>
      ) : tab === "statement" ? (
        <div ref={scroller} data-s3-scroller className="min-h-0 flex-1 overflow-y-auto bg-canvas scrollbar-thin">
          <div className="grid gap-4 p-5 lg:grid-cols-5">
            <StatementOnlyCard s={s} className="flex flex-col lg:col-span-3" />
            <SettingsCard s={s} className="lg:col-span-2" />
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 overflow-y-auto bg-surface scrollbar-thin lg:grid-cols-[17rem_minmax(0,1fr)] lg:overflow-hidden">
          <section aria-label={t("editor.labProject.tree.title")} className="flex flex-col border-line max-lg:border-b lg:min-h-0 lg:border-r">
            <div className="flex h-10 shrink-0 items-center justify-between pl-4 pr-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-subtle [&_svg]:size-3.5"><FolderTree aria-hidden />{t("editor.labProject.tree.title")}</span>
              <TreeAddButton onClick={addHere} disabled={s.locked} />
            </div>
            <FileTree
              className="max-lg:h-64 lg:flex-1"
              files={c.files}
              emptyDirs={emptyDirs}
              selected={file?.path ?? null}
              results={resultsOf(testsOf(s))}
              readOnly={s.locked}
              editing={editing}
              onCommit={commit}
              onCancel={() => setEditing(null)}
              actions={actions}
            />
          </section>
          <div className="flex min-w-0 flex-col max-lg:min-h-[34rem] lg:min-h-0">
            <EditorTabs files={c.files} tabs={tabs} active={file?.path ?? null} onActive={(p) => { setActive(p); setView("solution"); }} onClose={closeTab} />
            {file ? (
              <>
                <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
                  <span className="flex min-w-0 flex-1 items-center gap-2 font-code text-xs text-fg-muted"><RoleIcon role={file.role} /><span className="truncate">{file.path}</span></span>
                  {editable ? <ViewSwitch view={view} onView={setView} /> : null}
                  <RoleChip role={file.role} locked={s.locked} onRole={(r) => ops.role(file.path, r)} open={roleOpen} onOpenChange={setRoleOpen} />
                </div>
                {editable ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-2">
                    {view === "solution" ? <MarkerNote file={file} editor={codeEditor} locked={s.locked} /> : <StarterState file={file} ops={ops} locked={s.locked} />}
                  </div>
                ) : null}
                {starterIssue ? <p role="alert" className="m-0 mx-4 mb-2 shrink-0 rounded-sm bg-bad-subtle px-3 py-2 text-sm text-bad-strong">{t("editor.labProject.file.starterPasses")}</p> : null}
                <div className="min-h-0 flex-1 px-4 max-lg:h-96"><CodePane s={s} file={file} view={view} ops={ops} editorRef={codeEditor} fill /></div>
                <div className="shrink-0 px-4 py-2"><FileFacts file={file} code={code} /></div>
              </>
            ) : <p className="m-0 flex-1 p-6 text-sm text-fg-muted">{t("editor.labProject.editor.none")}</p>}
            <BottomPanel s={s} issues={issues} state={panel} onState={setPanel} onJump={jump} />
          </div>
        </div>
      )}
      </>
    </Shell>
  );
}

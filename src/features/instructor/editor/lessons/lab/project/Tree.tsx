import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight, Copy, CopyPlus, File, FilePlus, Folder, FolderOpen, FolderPlus, PencilLine, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import {
  ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuRadioGroup, ContextMenuRadioItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger,
} from "@/shared/ui/ContextMenu";
import type { LabDraftFile, LabFileRole } from "@/shared/types/lab-project";
import { Tip } from "../../../ui/Tip";
import { dirOf, treeOf, type FileResults, type TreeNode } from "./model";
import { RoleIcon } from "./Roles";
import { AUTHOR_ROLES } from "./role-meta";

/** What the author is typing a name for: a new file or folder in `dir`, or the new name of `path`. */
export type Editing = { kind: "file" | "dir"; dir: string } | { kind: "rename"; path: string; dir: boolean };

export interface TreeActions {
  open: (path: string) => void;
  startNew: (kind: "file" | "dir", dir: string) => void;
  startRename: (path: string, dir: boolean) => void;
  duplicate: (path: string) => void;
  remove: (path: string, dir: boolean) => void;
  role: (path: string, role: LabFileRole) => void;
  copyPath: (path: string) => void;
}

interface TreeProps {
  files: LabDraftFile[];
  emptyDirs: string[];
  selected: string | null;
  results: FileResults | null;
  readOnly: boolean;
  editing: Editing | null;
  /** the name typed; an error message keeps the field open, null commits */
  onCommit: (editing: Editing, name: string) => string | null;
  onCancel: () => void;
  actions: TreeActions;
  className?: string;
}

/** The row a menu is open on, and the empty-space menu's target (the whole tree). */
const ROOT = "\u0000root";
const TARGET = "bg-soft text-fg ring-2 ring-inset ring-brand/60";

const ROW = "group relative flex h-8 w-full min-w-0 items-center gap-2 rounded-sm pr-2 text-left text-sm transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40";

/** The mark after a test file's name: how many of its tests the solution passed. */
function Result({ r }: { r?: { passed: number; total: number } }) {
  if (!r || !r.total) return null;
  return <span className={cn("ml-auto shrink-0 pl-1 text-xs font-semibold tabular-nums", r.passed === r.total ? "text-ok-strong" : "text-bad-strong")}>{r.passed}/{r.total}</span>;
}

/** The inline name field: Enter commits, Esc cancels (the dialog stays), and an error stays under the field. */
function NameField({ initial, depth, icon, onSubmit, onCancel, label }: { initial: string; depth: number; icon: ReactNode; onSubmit: (name: string) => string | null; onCancel: () => void; label: string }) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const ref = useRef<HTMLInputElement | null>(null);
  // a menu that has just closed hands focus back to its row; the field takes it again once that is done
  useEffect(() => {
    const id = window.setTimeout(() => ref.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, []);
  const submit = () => {
    if (done.current) return;
    const problem = onSubmit(text);
    if (problem) setError(problem);
    else done.current = true;
  };
  return (
    <li style={{ paddingLeft: 8 + depth * 14 }} className="py-0.5 pr-1.5">
      <div className="flex items-center gap-2">
        {icon}
        <input
          data-esc-local
          ref={(el) => {
            ref.current = el;
            if (el && !el.dataset.sel) {
              el.dataset.sel = "1";
              el.focus();
              const dot = initial.lastIndexOf(".");
              el.setSelectionRange(0, dot > 0 ? dot : initial.length);
            }
          }}
          value={text}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          onChange={(e) => { setText(e.target.value); setError(null); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); submit(); }
            else if (e.key === "Escape") { e.preventDefault(); done.current = true; onCancel(); }
          }}
          onBlur={() => { if (!done.current) { done.current = true; onCancel(); } }}
          className={cn("h-7 min-w-0 flex-1 rounded-sm bg-surface px-1.5 font-code text-xs ring-1 ring-inset focus:outline-none focus:ring-2", error ? "ring-bad focus:ring-bad" : "ring-brand/60 focus:ring-brand")}
        />
      </div>
      {error ? <p role="alert" className="m-0 mt-0.5 pl-6 text-xs text-bad-strong">{error}</p> : null}
    </li>
  );
}

/**
 * The project's files as a plain folder tree. A right-click (or Shift+F10) opens a menu like an IDE's: open, new file or
 * folder, rename (F2), duplicate, role, copy path, delete. The role is a small icon on the row; a stack-owned file
 * can only be opened and copied.
 */
export function FileTree({ files, emptyDirs, selected, results, readOnly, editing, onCommit, onCancel, actions, className }: TreeProps) {
  const { t } = useTranslation("studio");
  const [shut, setShut] = useState<Set<string>>(new Set());
  // the row (or the whole tree) a right-click menu is open on keeps an outline until the menu closes
  const [target, setTarget] = useState<string | null>(null);
  const menuState = (o: boolean) => { if (!o) setTarget(null); };
  const toggle = (path: string, to?: boolean) => setShut((s) => { const n = new Set(s); if (to ?? !n.has(path)) n.add(path); else n.delete(path); return n; });

  const menu = (node: { path: string; kind: "file" | "dir"; role?: LabFileRole }) => {
    const stack = node.role === "STACK";
    const off = readOnly || stack;
    const why = stack ? t("editor.labProject.menu.stackWhy") : readOnly ? t("editor.labProject.menu.lockedWhy") : undefined;
    const dir = node.kind === "dir" ? node.path : dirOf(node.path);
    const lock = (disabled: boolean) => ({ disabled, title: disabled ? why : undefined });
    return (
      <ContextMenuContent className="z-float" onCloseAutoFocus={(e) => { if (editing) e.preventDefault(); }}>
        {node.kind === "file" ? <ContextMenuItem onSelect={() => actions.open(node.path)}><File aria-hidden />{t("editor.labProject.menu.open")}</ContextMenuItem> : null}
        <ContextMenuItem {...lock(readOnly)} onSelect={() => actions.startNew("file", dir)}><FilePlus aria-hidden />{t("editor.labProject.menu.newFile")}</ContextMenuItem>
        <ContextMenuItem {...lock(readOnly)} onSelect={() => actions.startNew("dir", dir)}><FolderPlus aria-hidden />{t("editor.labProject.menu.newFolder")}</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem {...lock(off)} onSelect={() => actions.startRename(node.path, node.kind === "dir")}><PencilLine aria-hidden />{t("editor.labProject.menu.rename")}<ContextMenuShortcut>F2</ContextMenuShortcut></ContextMenuItem>
        {node.kind === "file" ? <ContextMenuItem {...lock(off)} onSelect={() => actions.duplicate(node.path)}><CopyPlus aria-hidden />{t("editor.labProject.menu.duplicate")}</ContextMenuItem> : null}
        {node.kind === "file" ? (
          <ContextMenuSub>
            <ContextMenuSubTrigger disabled={off} title={off ? why : undefined}><RoleIcon role={node.role ?? "EDITABLE"} className="size-4" />{t("editor.labProject.menu.role")}</ContextMenuSubTrigger>
            <ContextMenuSubContent className="z-float">
              <ContextMenuRadioGroup value={node.role} onValueChange={(r) => actions.role(node.path, r as LabFileRole)}>
                {AUTHOR_ROLES.map((r) => <ContextMenuRadioItem key={r} value={r}>{t(`editor.labProject.role.${r}`)}</ContextMenuRadioItem>)}
              </ContextMenuRadioGroup>
            </ContextMenuSubContent>
          </ContextMenuSub>
        ) : null}
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => actions.copyPath(node.path)}><Copy aria-hidden />{t("editor.labProject.menu.copyPath")}</ContextMenuItem>
        <ContextMenuItem {...lock(off)} destructive onSelect={() => actions.remove(node.path, node.kind === "dir")}><Trash aria-hidden />{t("editor.labProject.menu.delete")}<ContextMenuShortcut>Del</ContextMenuShortcut></ContextMenuItem>
        {stack || readOnly ? <p role="note" className="m-0 border-t border-line px-2 pb-1 pt-1.5 text-xs text-fg-subtle">{why}</p> : null}
      </ContextMenuContent>
    );
  };

  const keys = (e: KeyboardEvent, path: string, dir: boolean, stack: boolean) => {
    if (readOnly || stack) return;
    if (e.key === "F2") { e.preventDefault(); actions.startRename(path, dir); }
    else if (e.key === "Delete") { e.preventDefault(); actions.remove(path, dir); }
  };

  const stop = (e: React.MouseEvent) => e.stopPropagation();

  const nodes = (list: TreeNode[], depth: number, dir: string): ReactNode => (
    <>
      {editing && editing.kind !== "rename" && editing.dir === dir ? (
        <NameField
          initial=""
          depth={depth}
          label={t(editing.kind === "file" ? "editor.labProject.tree.newLabel" : "editor.labProject.tree.newFolderLabel")}
          icon={editing.kind === "file" ? <File aria-hidden className="size-3.5 shrink-0 text-fg-subtle" /> : <Folder aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />}
          onSubmit={(name) => onCommit(editing, name)}
          onCancel={onCancel}
        />
      ) : null}
      {list.map((n) => {
        const renaming = editing?.kind === "rename" && editing.path === n.path;
        if (n.kind === "file") {
          if (renaming) return <NameField key={n.path} initial={n.name} depth={depth} label={t("editor.labProject.tree.renameLabel")} icon={<RoleIcon role={n.file.role} />} onSubmit={(name) => onCommit(editing!, name)} onCancel={onCancel} />;
          const on = n.path === selected;
          return (
            <li key={n.path}>
              <ContextMenu onOpenChange={menuState}>
                <ContextMenuTrigger asChild>
                  <button
                    type="button"
                    onContextMenu={(e) => { stop(e); setTarget(n.path); }}
                    onClick={() => actions.open(n.path)}
                    onKeyDown={(e) => keys(e, n.path, false, n.file.role === "STACK")}
                    aria-current={on || undefined}
                    style={{ paddingLeft: 8 + depth * 14 }}
                    className={cn(ROW, on ? "bg-brand-subtle font-semibold text-fg" : "text-fg-muted hover:bg-soft hover:text-fg", target === n.path && TARGET)}
                  >
                    <Tip label={t(`editor.labProject.role.${n.file.role}`)}><span className="inline-flex"><RoleIcon role={n.file.role} /></span></Tip>
                    <Tip label={<span className="font-code text-xs">{n.path}</span>}><span className="min-w-0 truncate font-code text-xs">{n.name}</span></Tip>
                    <Result r={results?.[n.path]} />
                  </button>
                </ContextMenuTrigger>
                {menu({ path: n.path, kind: "file", role: n.file.role })}
              </ContextMenu>
            </li>
          );
        }
        if (renaming) return <NameField key={n.path} initial={n.name} depth={depth} label={t("editor.labProject.tree.renameLabel")} icon={<Folder aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />} onSubmit={(name) => onCommit(editing!, name)} onCancel={onCancel} />;
        const closed = shut.has(n.path) && !(editing && editing.kind !== "rename" && editing.dir === n.path);
        const Icon = closed ? Folder : FolderOpen;
        return (
          <li key={n.path}>
            <ContextMenu onOpenChange={menuState}>
              <ContextMenuTrigger asChild>
                <button
                  type="button"
                  aria-expanded={!closed}
                  onContextMenu={(e) => { stop(e); setTarget(n.path); }}
                  onClick={() => toggle(n.path)}
                  onKeyDown={(e) => keys(e, n.path, true, false)}
                  style={{ paddingLeft: 4 + depth * 14 }}
                  className={cn(ROW, "gap-1.5 text-fg-muted hover:bg-soft hover:text-fg", target === n.path && TARGET)}
                >
                  <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 text-fg-subtle transition-transform duration-fast", !closed && "rotate-90")} />
                  <Icon aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
                  <span className="min-w-0 truncate font-code text-xs">{n.name}</span>
                </button>
              </ContextMenuTrigger>
              {menu({ path: n.path, kind: "dir" })}
            </ContextMenu>
            {closed ? null : <ul className="m-0 list-none p-0">{nodes(n.children, depth + 1, n.path)}</ul>}
          </li>
        );
      })}
    </>
  );

  return (
    <ContextMenu onOpenChange={menuState}>
      <ContextMenuTrigger asChild>
        <div onContextMenu={() => setTarget(ROOT)} className={cn("min-h-0 overflow-y-auto px-1.5 py-1 scrollbar-thin", className, target === ROOT && "ring-2 ring-inset ring-brand/60")}>
          <ul className="m-0 list-none p-0">{nodes(treeOf(files, emptyDirs), 0, "")}</ul>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="z-float" onCloseAutoFocus={(e) => { if (editing) e.preventDefault(); }}>
        <ContextMenuItem disabled={readOnly} onSelect={() => actions.startNew("file", "")}><FilePlus aria-hidden />{t("editor.labProject.menu.newFile")}</ContextMenuItem>
        <ContextMenuItem disabled={readOnly} onSelect={() => actions.startNew("dir", "")}><FolderPlus aria-hidden />{t("editor.labProject.menu.newFolder")}</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}


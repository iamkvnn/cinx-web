import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronRight, Copy, FilePlus2, FolderOpen, Folder, FolderPlus, PanelLeftClose, Pencil, Plus, RotateCcw, SquareArrowOutUpRight, Trash2, X } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuTrigger } from "@/shared/ui/ContextMenu";
import { Tooltip } from "@/shared/ui/Tooltip";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { FileIcon } from "./FileIcon";
import { baseName, buildTree, dirName, type PathOptions, type PathProblem, type ProjectFile, type TreeNode } from "./model";

/** Pass count of a test file after a run, and whether every test of it has a verdict. */
export interface FileScore {
  passed: number;
  total: number;
  settled: boolean;
}

export interface ExplorerProps {
  entries: ProjectFile[];
  /** Folders the learner made that hold no file yet. */
  dirs: string[];
  active: string;
  onOpen: (path: string) => void;
  /** Files that differ from their starter. */
  changed: Set<string>;
  /** Test file path to its pass count in the last result. */
  scores: Map<string, FileScore>;
  /** Changes with each settled result, so the failing file pulses once per run. */
  playKey: string | null;
  /** Files the build log points at. */
  blamed: string[];
  problemFor: (raw: string, opts?: PathOptions) => PathProblem | null;
  onCreate: (raw: string) => PathProblem | null;
  onCreateDir: (raw: string) => PathProblem | null;
  onRename: (from: string, raw: string) => PathProblem | null;
  onDelete: (path: string) => void;
  onDeleteDir: (path: string) => void;
  onReset: (path: string) => void;
  maxOwn: number;
  onCollapse?: () => void;
  className?: string;
}

type Target = { path: string; kind: "file" | "dir" } | null;
type Adding = { kind: "file" | "dir"; dir: string };

/** What a row looks like while its context menu is open: the hover tint with a brand outline, as VS Code keeps it. */
const ctxClass = "bg-soft ring-2 ring-inset ring-brand/60";

const rowBase = "flex h-6 w-full min-w-0 items-center gap-2 rounded-sm pr-2 text-left text-sm outline-none transition-colors duration-fast ease-standard focus-visible:ring-2 focus-visible:ring-brand/40";

/**
 * The project's files by folder: roles as icons, results as pass counts on the test files, the learner's own files marked.
 * A right-click (or Shift+F10) opens the actions of VS Code's explorer; rename and delete are for own files only.
 */
export function Explorer(props: ExplorerProps) {
  const { entries, dirs, active, onOpen, changed, scores, playKey, blamed, problemFor, onCreate, onCreateDir, onRename, onDelete, onDeleteDir, onReset, maxOwn, onCollapse, className } = props;
  const { t } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  const tree = buildTree(entries, dirs);
  const [shut, setShut] = useState<Set<string>>(() => new Set());
  const [adding, setAdding] = useState<Adding | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [target, setTarget] = useState<Target>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // the row a menu was opened on keeps its look while the menu is up; no target means the empty space
  const ctxPath = menuOpen ? target?.path ?? null : null;
  const ctxRoot = menuOpen && target === null;
  const own = entries.filter((e) => e.own).length;
  const toggle = (path: string) => setShut((cur) => new Set(cur.has(path) ? [...cur].filter((p) => p !== path) : [...cur, path]));
  const fileOf = (path: string) => entries.find((e) => e.path === path);

  const start = (kind: Adding["kind"], dir: string) => {
    setRenaming(null);
    setShut((cur) => new Set([...cur].filter((p) => p !== dir)));
    setAdding({ kind, dir });
  };
  const targetDir = target ? (target.kind === "dir" ? target.path : dirName(target.path)) : "";
  const targetFile = target?.kind === "file" ? fileOf(target.path) : undefined;
  const ownFile = Boolean(targetFile?.own);
  const ownDir = target?.kind === "dir" && dirs.includes(target.path);
  const canReset = Boolean(targetFile && targetFile.role === "EDITABLE" && !targetFile.own && changed.has(targetFile.path));
  const copy = (path: string) => {
    void navigator.clipboard?.writeText(path).then(() => addToast(t("lab.project.explorer.copied", { name: path }), "success"), () => addToast(t("lab.project.explorer.copyFailed"), "error"));
  };

  // the right-clicked (or keyboard-focused) row decides what the menu offers
  const aim = (e: MouseEvent) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-tree-path]");
    setTarget(row ? { path: row.dataset.treePath!, kind: row.dataset.treeKind as "file" | "dir" } : null);
  };
  const keys = (e: KeyboardEvent, file: ProjectFile) => {
    if (!file.own) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); onDelete(file.path); }
    else if (e.key === "F2") { e.preventDefault(); setAdding(null); setRenaming(file.path); }
  };

  return (
    <nav aria-label={t("lab.project.explorer.label")} className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex h-11 shrink-0 items-center gap-1 pl-3.5 pr-2">
        <span className="min-w-0 flex-1 truncate text-xs font-bold uppercase tracking-wide text-fg-subtle">{t("lab.project.explorer.title")}</span>
        <Tooltip content={t("lab.project.explorer.newTip")}>
          <Button variant="ghost" size="iconSm" aria-label={t("lab.project.explorer.new")} onClick={() => start("file", active ? dirName(active) : "")} disabled={own >= maxOwn}><Plus aria-hidden /></Button>
        </Tooltip>
        {onCollapse ? (
          <Tooltip content={t("lab.project.explorer.collapse")}>
            <Button variant="ghost" size="iconSm" aria-label={t("lab.project.explorer.collapse")} onClick={onCollapse}><PanelLeftClose aria-hidden /></Button>
          </Tooltip>
        ) : null}
      </div>
      <ContextMenu onOpenChange={setMenuOpen}>
        <ContextMenuTrigger asChild>
          <div onContextMenu={aim} className={cn("min-h-0 flex-1 overflow-y-auto rounded-md px-2 pb-2 scrollbar-thin transition-shadow duration-fast", ctxRoot && "ring-2 ring-inset ring-brand/50")}>
            {adding && adding.dir === "" ? <PathInput mode={adding.kind} dir="" problemFor={problemFor} onSubmit={(raw) => submitAdd(adding, raw)} onCancel={() => setAdding(null)} /> : null}
            <ul role="tree" aria-label={t("lab.project.explorer.label")} className="m-0 flex list-none flex-col gap-px p-0">
              {tree.map((node) => (
                <Node key={node.path} node={node} depth={0} ctxPath={ctxPath} shut={shut} onToggle={toggle} active={active} onOpen={onOpen} changed={changed} scores={scores} playKey={playKey} blamed={blamed} onDelete={onDelete}
                  adding={adding} renaming={renaming} onKeys={keys} problemFor={problemFor} onSubmitAdd={submitAdd} onCancelAdd={() => setAdding(null)} onSubmitRename={submitRename} onCancelRename={() => setRenaming(null)} />
              ))}
            </ul>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="min-w-56" onCloseAutoFocus={(e) => e.preventDefault()}>
          {targetFile ? <ContextMenuItem onSelect={() => onOpen(targetFile.path)}><SquareArrowOutUpRight aria-hidden />{t("lab.project.menu.open")}</ContextMenuItem> : null}
          <ContextMenuItem disabled={own >= maxOwn} onSelect={() => start("file", targetDir)}><FilePlus2 aria-hidden />{t("lab.project.menu.newFile")}</ContextMenuItem>
          <ContextMenuItem onSelect={() => start("dir", targetDir)}><FolderPlus aria-hidden />{t("lab.project.menu.newFolder")}</ContextMenuItem>
          {target ? (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem disabled={!ownFile} onSelect={() => { setAdding(null); setRenaming(target.path); }}><Pencil aria-hidden />{t("lab.project.menu.rename")}<ContextMenuShortcut>F2</ContextMenuShortcut></ContextMenuItem>
              <ContextMenuItem onSelect={() => copy(target.path)}><Copy aria-hidden />{t("lab.project.menu.copyPath")}</ContextMenuItem>
              {targetFile?.role === "EDITABLE" && !targetFile.own ? <ContextMenuItem disabled={!canReset} onSelect={() => onReset(target.path)}><RotateCcw aria-hidden />{t("lab.project.menu.reset")}</ContextMenuItem> : null}
              <ContextMenuSeparator />
              <ContextMenuItem destructive disabled={!ownFile && !ownDir} onSelect={() => (ownDir ? onDeleteDir(target.path) : onDelete(target.path))}><Trash2 aria-hidden />{t("lab.project.menu.delete")}<ContextMenuShortcut>Delete</ContextMenuShortcut></ContextMenuItem>
              {!ownFile && !ownDir ? <p className="m-0 px-2 pb-1 pt-1.5 text-xs text-fg-subtle">{t("lab.project.menu.ownOnly")}</p> : null}
            </>
          ) : null}
        </ContextMenuContent>
      </ContextMenu>
      <p className="m-0 shrink-0 border-t border-line px-3.5 py-2 text-xs text-fg-subtle">{t("lab.project.explorer.count", { count: entries.length, own, max: maxOwn })}</p>
    </nav>
  );

  function submitAdd(at: Adding, raw: string): PathProblem | null {
    const full = at.dir ? `${at.dir}/${raw.trim()}` : raw.trim();
    const bad = at.kind === "dir" ? onCreateDir(full) : onCreate(full);
    if (!bad) setAdding(null);
    return bad;
  }
  function submitRename(from: string, raw: string): PathProblem | null {
    const dir = dirName(from);
    const bad = onRename(from, dir ? `${dir}/${raw.trim()}` : raw.trim());
    if (!bad) setRenaming(null);
    return bad;
  }
}

interface NodeProps {
  node: TreeNode;
  depth: number;
  /** The path whose context menu is open. */
  ctxPath: string | null;
  shut: Set<string>;
  onToggle: (path: string) => void;
  active: string;
  onOpen: (path: string) => void;
  changed: Set<string>;
  scores: Map<string, FileScore>;
  playKey: string | null;
  blamed: string[];
  onDelete: (path: string) => void;
  adding: Adding | null;
  renaming: string | null;
  onKeys: (e: KeyboardEvent, file: ProjectFile) => void;
  problemFor: (raw: string, opts?: PathOptions) => PathProblem | null;
  onSubmitAdd: (at: Adding, raw: string) => PathProblem | null;
  onCancelAdd: () => void;
  onSubmitRename: (from: string, raw: string) => PathProblem | null;
  onCancelRename: () => void;
}

function Node(props: NodeProps) {
  const { node, depth, ctxPath, shut, onToggle, active, onOpen, changed, scores, playKey, blamed, onDelete, adding, renaming, onKeys } = props;
  const targeted = ctxPath === node.path;
  const { t } = useTranslation("player");
  if (!node.file) {
    const open = !shut.has(node.path);
    const Icon = open ? FolderOpen : Folder;
    return (
      <li role="none">
        <button type="button" role="treeitem" aria-selected={false} aria-expanded={open} data-tree-path={node.path} data-tree-kind="dir" onClick={() => onToggle(node.path)} style={{ paddingLeft: 4 + depth * 12 }} className={cn(rowBase, "font-medium text-fg-muted hover:bg-soft hover:text-fg", targeted && ctxClass)}>
          <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 text-fg-subtle transition-transform duration-fast ease-standard", open && "rotate-90")} />
          <Icon aria-hidden className="size-4 shrink-0 text-fg-subtle" />
          <span className="min-w-0 flex-1 truncate">{node.name}</span>
        </button>
        {open ? (
          <ul role="group" className="m-0 flex list-none flex-col gap-px p-0">
            {adding && adding.dir === node.path ? <li role="none" style={{ paddingLeft: 4 + (depth + 1) * 12 }}><PathInput mode={adding.kind} dir={node.path} problemFor={props.problemFor} onSubmit={(raw) => props.onSubmitAdd(adding, raw)} onCancel={props.onCancelAdd} /></li> : null}
            {node.children.map((c) => <Node key={c.path} {...props} node={c} depth={depth + 1} />)}
          </ul>
        ) : null}
      </li>
    );
  }
  const file = node.file;
  const on = active === file.path;
  const score = scores.get(file.path);
  const bad = score && score.settled && score.passed < score.total;
  const good = score && score.settled && score.passed === score.total;
  const blame = blamed.includes(file.path);
  const role = file.own ? "OWN" : file.role;
  const indent = 4 + depth * 12 + 16;
  if (renaming === file.path) {
    return (
      <li role="none" style={{ paddingLeft: indent - 16 }}>
        <PathInput mode="rename" dir={dirName(file.path)} initial={baseName(file.path)} problemFor={(raw) => props.problemFor(dirName(file.path) ? `${dirName(file.path)}/${raw.trim()}` : raw.trim(), { ignore: file.path })} onSubmit={(raw) => props.onSubmitRename(file.path, raw)} onCancel={props.onCancelRename} />
      </li>
    );
  }
  return (
    <li role="none" className="group relative">
      <Tooltip content={<span className="flex flex-col gap-0.5"><span className="font-code">{file.path}</span><span className="text-white/70">{t(`lab.project.explorer.role.${role}`)}</span></span>} side="right">
      <button
        type="button"
        role="treeitem"
        aria-selected={on}
        aria-current={on ? "true" : undefined}
        data-tree-path={file.path}
        data-tree-kind="file"
        onClick={() => onOpen(file.path)}
        onKeyDown={(e) => onKeys(e, file)}
        // the folder's chevron column is kept, so a file's name lines up under its siblings' folders
        style={{ paddingLeft: indent }}
        // the failing test file pulses once per result
        key={bad && playKey ? playKey : "row"}
        className={cn(rowBase, on ? "bg-brand-subtle font-semibold text-brand" : "text-fg hover:bg-soft", bad && playKey && "lpx-pulse", targeted && ctxClass)}
      >
        <FileIcon file={file} />
        <span className="min-w-0 flex-1 truncate">{node.name}</span>
        {file.own ? <span className="shrink-0 rounded-xs bg-ai-subtle px-1.5 text-xs font-semibold text-ai transition-opacity duration-fast group-focus-within:opacity-0 group-hover:opacity-0">{t("lab.project.own.badge")}</span> : null}
        {blame ? <span role="img" aria-label={t("lab.project.explorer.buildError")} className="size-2 shrink-0 rounded-full bg-bad" /> : null}
        {changed.has(file.path) && !file.own && !blame && file.role === "EDITABLE" ? <span role="img" aria-label={t("lab.project.explorer.changed")} className="size-1.5 shrink-0 rounded-full bg-brand" /> : null}
        {score ? (
          <span
            key={playKey ?? "score"}
            aria-label={t("lab.project.explorer.passCount", { passed: score.passed, total: score.total })}
            className={cn("lpx-badge shrink-0 rounded-xs px-1.5 text-xs font-bold tabular-nums", good ? "bg-ok-subtle text-ok-strong" : bad ? "bg-bad-subtle text-bad-strong" : "bg-soft text-fg-muted")}
          >
            {score.settled ? `${score.passed}/${score.total}` : `–/${score.total}`}
          </span>
        ) : null}
      </button>
      </Tooltip>
      {file.own ? (
        <Tooltip content={t("lab.project.explorer.delete")}>
          <button
            type="button"
            aria-label={t("lab.project.explorer.deleteName", { name: file.path })}
            onClick={() => onDelete(file.path)}
            className="absolute right-1 top-0 grid size-6 place-items-center rounded-xs text-fg-muted opacity-0 outline-none transition-opacity duration-fast hover:bg-bad-subtle hover:text-bad-strong focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/40 group-hover:opacity-100"
          >
            <Trash2 aria-hidden className="size-3.5" />
          </button>
        </Tooltip>
      ) : null}
    </li>
  );
}

interface PathInputProps {
  mode: "file" | "dir" | "rename";
  /** The folder the name goes in; "" for the project root. */
  dir: string;
  initial?: string;
  problemFor: (raw: string, opts?: PathOptions) => PathProblem | null;
  onSubmit: (raw: string) => PathProblem | null;
  onCancel: () => void;
}

/** The inline row that takes a name (a new file, a new folder, a rename), its problem named as it is typed. */
function PathInput({ mode, dir, initial = "", problemFor, onSubmit, onCancel }: PathInputProps) {
  const { t } = useTranslation("player");
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.focus();
    // a rename selects the name without its extension
    if (mode === "rename") el.setSelectionRange(0, initial.includes(".") ? initial.lastIndexOf(".") : initial.length);
  }, [mode, initial]);
  const full = (raw: string) => (dir && mode !== "rename" ? `${dir}/${raw.trim()}` : raw.trim());
  const check = (raw: string) => (mode === "rename" ? problemFor(raw) : problemFor(full(raw), mode === "dir" ? { dir: true } : undefined));
  const problem = check(value);
  // an empty field is not scolded until it has been tried
  const shown = problem && (touched || (value.trim() !== "" && value !== initial)) ? problem : null;
  const submit = () => { setTouched(true); if (!check(value)) onSubmit(value); };
  const label = mode === "dir" ? t("lab.project.explorer.folderLabel") : mode === "rename" ? t("lab.project.explorer.renameLabel") : t("lab.project.explorer.pathLabel");
  return (
    <div className="lpx-rise my-0.5 flex flex-col gap-1 rounded-md bg-canvas p-1.5">
      <div className="flex items-center gap-1">
        <input
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } else if (e.key === "Escape") { e.preventDefault(); onCancel(); } }}
          aria-label={label}
          aria-invalid={shown ? true : undefined}
          placeholder={mode === "dir" ? t("lab.project.explorer.folderPlaceholder") : t("lab.project.explorer.placeholder")}
          spellCheck={false}
          autoComplete="off"
          className={cn("h-7 min-w-0 flex-1 rounded-sm bg-surface px-2 font-code text-xs text-fg shadow-xs outline-none placeholder:text-fg-subtle focus-visible:ring-2", shown ? "ring-1 ring-bad/50 focus-visible:ring-bad/50" : "focus-visible:ring-brand/40")}
        />
        <Tooltip content={t("lab.project.explorer.add")}>
          <Button variant="soft" size="iconSm" aria-label={t("lab.project.explorer.add")} onClick={submit} disabled={Boolean(problem) && touched}><Check aria-hidden /></Button>
        </Tooltip>
        <Tooltip content={t("lab.project.explorer.cancel")}>
          <Button variant="ghost" size="iconSm" aria-label={t("lab.project.explorer.cancel")} onClick={onCancel}><X aria-hidden /></Button>
        </Tooltip>
      </div>
      <p role="status" className={cn("m-0 px-1 text-xs", shown ? "text-bad-strong" : "sr-only")}>{shown ? t(`lab.project.explorer.err.${shown}`) : ""}</p>
    </div>
  );
}

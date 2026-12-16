import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, Copy, FilePlus2, Folder, FolderOpen, FolderPlus, Link2, Lock, Pencil, RotateCw, SquareArrowOutUpRight, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuTrigger } from "@/shared/ui/ContextMenu";
import { Dialog, DialogClose, DialogContent } from "@/shared/ui/Dialog";
import { Tooltip } from "@/shared/ui/Tooltip";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { FileIcon } from "../project/FileIcon";
import { baseName, buildTree, dirName, type TreeNode } from "../project/model";
import { FsProblem } from "./FsProblem";
import type { MachineFiles, NameProblem } from "./use-machine-files";

type Kind = "file" | "dir";
type Target = { path: string; kind: Kind } | null;
type Adding = { kind: Kind; dir: string };

/** What a row looks like while its context menu is open: the hover tint with a brand outline, as the project lab's tree keeps it. */
const ctxClass = "bg-soft ring-2 ring-inset ring-brand/60";
const row = "flex h-7 w-full min-w-0 items-center gap-2 rounded-sm pr-2 text-left text-sm outline-none transition-colors duration-fast ease-standard focus-visible:ring-2 focus-visible:ring-brand/40";

interface Ctx {
  files: MachineFiles;
  ctxPath: string | null;
  adding: Adding | null;
  renaming: string | null;
  onKeys: (e: KeyboardEvent, path: string, kind: Kind) => void;
  checkAdd: (dir: string, raw: string) => NameProblem | null;
  checkRename: (from: string, raw: string) => NameProblem | null;
  onSubmitAdd: (at: Adding, raw: string) => void;
  onSubmitRename: (from: string, raw: string) => void;
  onCancelAdd: () => void;
  onCancelRename: () => void;
  /** The row picked last, file or folder: where the header's new file and new folder go. */
  selected: string | null;
  onSelect: (path: string, kind: Kind) => void;
}

interface NameInputProps {
  mode: "file" | "dir" | "rename";
  initial?: string;
  check: (raw: string) => NameProblem | null;
  onSubmit: (raw: string) => void;
  onCancel: () => void;
}

/**
 * The inline row that takes a name (a new file, a new folder, a rename), as an IDE's explorer does: Enter keeps it (an
 * empty name is asked for), Esc drops it, and leaving the field keeps a good name and drops an empty or wrong one.
 */
function NameInput({ mode, initial = "", check, onSubmit, onCancel }: NameInputProps) {
  const { t } = useTranslation("player");
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // a frame later, so a closing context menu does not take the focus back
    const id = window.requestAnimationFrame(() => {
      const el = input.current;
      if (!el) return;
      el.focus();
      // a rename selects the name without its extension
      if (mode === "rename") el.setSelectionRange(0, initial.lastIndexOf(".") > 0 ? initial.lastIndexOf(".") : initial.length);
    });
    return () => window.cancelAnimationFrame(id);
  }, [mode, initial]);
  const problem = check(value);
  // an empty field is not scolded until it has been tried
  const shown = problem && (touched || (value.trim() !== "" && value !== initial)) ? problem : null;
  const submit = () => { setTouched(true); if (!problem) onSubmit(value); };
  const done = useRef(false);
  const leave = () => {
    if (done.current) return;
    done.current = true;
    if (value.trim() && !problem) onSubmit(value);
    else onCancel();
  };
  const label = mode === "dir" ? t("lab.env.fsops.folderLabel") : mode === "rename" ? t("lab.env.fsops.renameLabel") : t("lab.env.fsops.fileLabel");
  return (
    <div className="lpx-rise my-0.5 flex flex-col gap-1 rounded-md bg-canvas p-1.5">
      <div className="flex items-center gap-1">
        <input
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!problem) done.current = true; submit(); } else if (e.key === "Escape") { e.preventDefault(); done.current = true; onCancel(); } }}
          onBlur={leave}
          aria-label={label}
          aria-invalid={shown ? true : undefined}
          placeholder={mode === "dir" ? t("lab.env.fsops.folderPlaceholder") : t("lab.env.fsops.filePlaceholder")}
          spellCheck={false}
          autoComplete="off"
          className={cn("h-7 min-w-0 flex-1 rounded-sm bg-surface px-2 font-code text-xs text-fg shadow-xs outline-none placeholder:text-fg-subtle focus-visible:ring-2", shown ? "ring-1 ring-bad/50 focus-visible:ring-bad/50" : "focus-visible:ring-brand/40")}
        />
      </div>
      <p role="status" className={cn("m-0 px-1 text-xs", shown ? "text-bad-strong" : "sr-only")}>{shown ? t(`lab.env.fsops.err.${shown}`) : ""}</p>
    </div>
  );
}

function Node({ node, depth, ctx }: { node: TreeNode; depth: number; ctx: Ctx }) {
  const { t } = useTranslation("player");
  const { files, ctxPath, adding, renaming, selected } = ctx;
  const targeted = ctxPath === node.path;
  if (!node.file) {
    const isShut = !files.isOpenDir(node.path, depth);
    const locked = files.lockOf(node.path, "dir");
    return (
      <li>
        {renaming === node.path ? (
          <div style={{ paddingLeft: `${depth * 14 + 8}px` }}><NameInput mode="rename" initial={node.name} check={(raw) => ctx.checkRename(node.path, raw)} onSubmit={(raw) => ctx.onSubmitRename(node.path, raw)} onCancel={ctx.onCancelRename} /></div>
        ) : (
          <button type="button" aria-expanded={!isShut} data-tree-path={node.path} data-tree-kind="dir" data-picked={selected === node.path || undefined} onClick={() => { ctx.onSelect(node.path, "dir"); files.toggleDir(node.path, depth); }} onKeyDown={(e) => ctx.onKeys(e, node.path, "dir")} style={{ paddingLeft: `${depth * 14 + 8}px` }} className={cn(row, "font-medium", selected === node.path ? "bg-brand-subtle/70 text-fg ring-1 ring-inset ring-brand/30" : "text-fg-muted hover:bg-soft hover:text-fg", targeted && ctxClass)}>
            <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 transition-transform duration-fast ease-standard", !isShut && "rotate-90")} />
            {isShut ? <Folder aria-hidden className="size-4 shrink-0 text-fg-subtle" /> : <FolderOpen aria-hidden className="size-4 shrink-0 text-brand" />}
            <span className="min-w-0 flex-1 truncate">{node.name}</span>
            {locked ? <Lock aria-label={t(`lab.env.fsops.lock.${locked}`)} role="img" className="size-3 shrink-0 text-fg-subtle" /> : null}
          </button>
        )}
        {isShut ? null : (
          <ul className="m-0 list-none p-0">
            {adding && adding.dir === node.path ? <li style={{ paddingLeft: `${(depth + 1) * 14 + 8}px` }}><NameInput mode={adding.kind} check={(raw) => ctx.checkAdd(node.path, raw)} onSubmit={(raw) => ctx.onSubmitAdd(adding, raw)} onCancel={ctx.onCancelAdd} /></li> : null}
            {node.children.map((c) => <Node key={c.path} node={c} depth={depth + 1} ctx={ctx} />)}
          </ul>
        )}
      </li>
    );
  }
  const f = node.file;
  if (renaming === f.path) {
    return <li style={{ paddingLeft: `${depth * 14 + 8}px` }}><NameInput mode="rename" initial={node.name} check={(raw) => ctx.checkRename(f.path, raw)} onSubmit={(raw) => ctx.onSubmitRename(f.path, raw)} onCancel={ctx.onCancelRename} /></li>;
  }
  const link = files.linkOf(f.path);
  const on = files.active === f.path;
  return (
    <li>
      <Tooltip content={<span className="flex flex-col gap-0.5"><span className="font-code">{link ?? f.path}</span><span className="text-white/70">{link ? t("lab.env.tree.linkTip") : f.role === "EDITABLE" ? t("lab.env.tree.yours") : t("lab.env.tree.rootOwned")}</span></span>} side="right">
        <button type="button" aria-current={on ? "true" : undefined} data-tree-path={f.path} data-tree-kind="file" onClick={() => { ctx.onSelect(f.path, "file"); files.open(f.path); }} onKeyDown={(e) => ctx.onKeys(e, f.path, "file")} style={{ paddingLeft: `${depth * 14 + 26}px` }} className={cn(row, on ? "bg-brand-subtle font-semibold text-brand" : "text-fg hover:bg-soft", targeted && ctxClass)}>
          <FileIcon file={f} />
          <span className="min-w-0 flex-1 truncate">{node.name}</span>
          {link ? <Link2 aria-hidden className="size-3.5 shrink-0 text-fg-subtle" /> : null}
          {files.changed.has(f.path) ? <span role="img" aria-label={t("lab.env.tree.changed")} className="size-1.5 shrink-0 rounded-full bg-brand" /> : null}
        </button>
      </Tooltip>
    </li>
  );
}

/** A disabled menu item says why in a tooltip (and to a screen reader, in its text). */
function Gated({ reason, children }: { reason: string | null; children: ReactNode }) {
  if (!reason) return <>{children}</>;
  return <Tooltip content={reason} side="right"><span className="block">{children}</span></Tooltip>;
}

/**
 * The machine's work directory as a tree: your files, and root-owned ones locked. A right-click (or Shift+F10) opens the
 * project lab's menu; F2 renames, Delete asks first (the machine cannot take a delete back, so there is no undo).
 */
export function MachineTree({ files, workDir, className, note = true }: { files: MachineFiles; workDir: string; className?: string; note?: boolean }) {
  const { t } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  const [adding, setAdding] = useState<Adding | null>(null);
  const [picked, setPicked] = useState<{ path: string; kind: Kind } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [target, setTarget] = useState<Target>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ path: string; kind: Kind } | null>(null);
  const [busy, setBusy] = useState(false);
  const [spin, setSpin] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const tree = buildTree(files.entries, files.folders);
  // the row a menu was opened on keeps its look while the menu is up; no target means the empty space
  const ctxPath = menuOpen ? target?.path ?? null : null;
  const ctxRoot = menuOpen && target === null;

  const targetDir = target ? (target.kind === "dir" ? target.path : dirName(target.path)) : "";
  const lock = target ? files.lockOf(target.path, target.kind) : null;
  const addBlock = files.canAddIn(targetDir) ? null : t("lab.env.fsops.lock.dir");
  const lockReason = lock ? t(`lab.env.fsops.lock.${lock}`) : null;
  // the header's buttons add into the folder picked last (a file's folder when a file was picked), else at the top
  const pickedDir = picked ? (picked.kind === "dir" ? picked.path : dirName(picked.path)) : "";
  const headDir = files.canAddIn(pickedDir) ? pickedDir : "";

  const start = (kind: Kind, dir: string) => {
    setRenaming(null);
    if (dir) files.openDir(dir);
    setAdding({ kind, dir });
  };
  const rename = (path: string) => { setAdding(null); setRenaming(path); };
  const copy = (path: string) => {
    const abs = `${workDir}/${path}`;
    void navigator.clipboard?.writeText(abs).then(() => addToast(t("lab.env.fsops.copied", { name: abs }), "success"), () => addToast(t("lab.env.fsops.copyFailed"), "error"));
  };

  const aim = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-tree-path]");
    setTarget(el ? { path: el.dataset.treePath!, kind: el.dataset.treeKind as Kind } : null);
  };
  const keys = (e: KeyboardEvent, path: string, kind: Kind) => {
    if (files.lockOf(path, kind)) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); setConfirm({ path, kind }); }
    else if (e.key === "F2") { e.preventDefault(); rename(path); }
  };

  const checkAdd = (dir: string, raw: string): NameProblem | null => (raw.trim() ? files.problemFor(dir ? `${dir}/${raw.trim()}` : raw.trim()) : "empty");
  const checkRename = (from: string, raw: string): NameProblem | null => {
    const name = raw.trim();
    if (!name) return "empty";
    if (name.includes("/")) return "slash";
    if (name === baseName(from)) return null;
    const dir = dirName(from);
    return files.problemFor(dir ? `${dir}/${name}` : name, from);
  };
  const submitAdd = (at: Adding, raw: string) => {
    const name = raw.trim();
    if (!files.create(at.dir ? `${at.dir}/${name}` : name, at.kind)) setAdding(null);
  };
  const submitRename = (from: string, raw: string) => {
    const name = raw.trim();
    setRenaming(null);
    if (name === baseName(from)) return;
    const dir = dirName(from);
    void files.rename(from, dir ? `${dir}/${name}` : name);
  };
  const remove = async () => {
    if (!confirm) return;
    setBusy(true);
    const ok = await files.remove(confirm.path);
    setBusy(false);
    setConfirm(null);
    if (ok) addToast(t("lab.env.fsops.del.done", { name: baseName(confirm.path) }), "success");
  };

  const ctx: Ctx = { files, ctxPath, adding, renaming, onKeys: keys, checkAdd, checkRename, onSubmitAdd: submitAdd, onSubmitRename: submitRename, onCancelAdd: () => setAdding(null), onCancelRename: () => setRenaming(null), selected: picked?.path ?? null, onSelect: (path, kind) => setPicked({ path, kind }) };
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-line pl-4 pr-2">
        <h2 className="m-0 min-w-0 flex-1 truncate text-sm font-bold text-fg">{t("lab.env.tree.title")}</h2>
        <Tooltip content={t("lab.env.tree.new")}><Button variant="ghost" size="iconSm" aria-label={t("lab.env.tree.new")} onClick={() => start("file", headDir)}><FilePlus2 aria-hidden /></Button></Tooltip>
        <Tooltip content={t("lab.env.tree.newFolder")}><Button variant="ghost" size="iconSm" aria-label={t("lab.env.tree.newFolder")} onClick={() => start("dir", headDir)}><FolderPlus aria-hidden /></Button></Tooltip>
        <Tooltip content={t("lab.env.tree.refresh")}><Button variant="ghost" size="iconSm" aria-label={t("lab.env.tree.refresh")} onClick={() => { files.refresh(); setSpin(true); window.setTimeout(() => setSpin(false), 600); }}><RotateCw aria-hidden className={cn(spin && "animate-spin motion-reduce:animate-none")} /></Button></Tooltip>
      </div>
      <p className="m-0 flex shrink-0 items-center gap-1.5 truncate px-4 py-2 font-code text-xs text-fg-subtle"><FolderOpen aria-hidden className="size-3.5 shrink-0" /><span className="truncate" title={workDir}>{workDir}</span></p>
      <ContextMenu onOpenChange={setMenuOpen}>
        <ContextMenuTrigger asChild>
          <nav aria-label={t("lab.env.tree.label")} onContextMenu={aim} onClick={(e) => { if (!(e.target as HTMLElement).closest("[data-tree-path], input")) setPicked(null); }} className={cn("min-h-0 flex-1 overflow-y-auto px-2 pb-3 scrollbar-thin transition-shadow duration-fast", ctxRoot && "ring-2 ring-inset ring-brand/50")}>
            {adding && adding.dir === "" ? <NameInput mode={adding.kind} check={(raw) => checkAdd("", raw)} onSubmit={(raw) => submitAdd(adding, raw)} onCancel={() => setAdding(null)} /> : null}
            <ul className="m-0 list-none p-0">{tree.map((n) => <Node key={n.path} node={n} depth={0} ctx={ctx} />)}</ul>
          </nav>
        </ContextMenuTrigger>
        {/* z-float: the Studio shows this tree inside its workspace dialog */}
        <ContextMenuContent className="z-float min-w-56" onCloseAutoFocus={(e) => e.preventDefault()}>
          {target?.kind === "file" ? <ContextMenuItem onSelect={() => files.open(target.path)}><SquareArrowOutUpRight aria-hidden />{t("lab.env.fsops.menu.open")}</ContextMenuItem> : null}
          <Gated reason={addBlock}><ContextMenuItem disabled={Boolean(addBlock)} onSelect={() => start("file", targetDir)}><FilePlus2 aria-hidden />{t("lab.env.fsops.menu.newFile")}{addBlock ? <span className="sr-only">{addBlock}</span> : null}</ContextMenuItem></Gated>
          <Gated reason={addBlock}><ContextMenuItem disabled={Boolean(addBlock)} onSelect={() => start("dir", targetDir)}><FolderPlus aria-hidden />{t("lab.env.fsops.menu.newFolder")}{addBlock ? <span className="sr-only">{addBlock}</span> : null}</ContextMenuItem></Gated>
          {target ? (
            <>
              <ContextMenuSeparator />
              <Gated reason={lockReason}><ContextMenuItem disabled={Boolean(lock)} onSelect={() => rename(target.path)}><Pencil aria-hidden />{t("lab.env.fsops.menu.rename")}<ContextMenuShortcut>F2</ContextMenuShortcut>{lockReason ? <span className="sr-only">{lockReason}</span> : null}</ContextMenuItem></Gated>
              <ContextMenuItem onSelect={() => copy(target.path)}><Copy aria-hidden />{t("lab.env.fsops.menu.copyPath")}</ContextMenuItem>
              <ContextMenuSeparator />
              <Gated reason={lockReason}><ContextMenuItem destructive disabled={Boolean(lock)} onSelect={() => setConfirm(target)}><Trash2 aria-hidden />{t("lab.env.fsops.menu.delete")}<ContextMenuShortcut>Delete</ContextMenuShortcut>{lockReason ? <span className="sr-only">{lockReason}</span> : null}</ContextMenuItem></Gated>
            </>
          ) : null}
        </ContextMenuContent>
      </ContextMenu>
      {files.error ? <FsProblem code={files.error} onDismiss={files.dismissError} className="shrink-0 border-t border-line" /> : null}
      {note ? <p className="m-0 flex shrink-0 items-start gap-2 border-t border-line px-3.5 py-2 text-xs text-fg-subtle"><Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />{t(files.sudo ? "lab.env.tree.note" : "lab.env.tree.noteNoSudo")}</p> : null}
      <Dialog open={confirm !== null} onOpenChange={(o) => { if (!o && !busy) setConfirm(null); }}>
        {confirm ? (
          <DialogContent
            size="sm"
            title={t(confirm.kind === "dir" ? "lab.env.fsops.del.dirTitle" : "lab.env.fsops.del.fileTitle", { name: baseName(confirm.path) })}
            description={t(confirm.kind === "dir" ? "lab.env.fsops.del.dirBody" : "lab.env.fsops.del.fileBody")}
            // the safe button takes the focus, so a stray Enter does not delete
            onOpenAutoFocus={(e) => { e.preventDefault(); cancel.current?.focus(); }}
            footer={
              <>
                <DialogClose asChild><Button ref={cancel} variant="secondary" disabled={busy}>{t("lab.env.fsops.cancel")}</Button></DialogClose>
                <Button variant="danger" loading={busy} onClick={() => { void remove(); }}>{t("lab.env.fsops.del.confirm")}</Button>
              </>
            }
          />
        ) : null}
      </Dialog>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CodeEditorHandle } from "@/shared/ui/CodeEditor";
import { MachineFsError, type FsEntry, type FsErrorCode, type MachineLink } from "@/shared/lib/machine-socket";
import { checkNewPath, dirName, type PathProblem, type ProjectFile } from "../project/model";

/** Why a name is refused: the project lab's reasons, a `/` in a rename, or a folder that belongs to root. */
export type NameProblem = PathProblem | "slash" | "locked";
/** Why an entry cannot be edited: root-owned file, shortcut or folder, or inside one. */
export type Lock = "file" | "link" | "dir" | "inside";

const SAVE_DELAY_MS = 1000;

type FileState = { state: "loading" } | { state: "ready"; writable: boolean } | { state: "error"; code: FsErrorCode };

const codeOf = (error: unknown): FsErrorCode => (error instanceof MachineFsError ? error.code : "FAILED");
const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);
const ancestors = (path: string) => path.split("/").slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join("/"));

/**
 * The machine's work directory as the editor sees it, over the socket: a directory is listed when it is first opened, a
 * file is read when its tab opens, and an edit is written back 1 s after the last keystroke. Paths here are relative to
 * `workDir`; the machine's own permissions decide what is read-only (`writable` false).
 */
export function useMachineFiles(link: MachineLink | null, workDir: string, sudo = true) {
  const abs = useCallback((path: string) => (path ? `${workDir}/${path}` : workDir), [workDir]);
  const [dirs, setDirs] = useState<Record<string, FsEntry[]>>({});
  const [openDirs, setOpenDirs] = useState<Record<string, boolean>>({});
  const [fileStates, setFileStates] = useState<Record<string, FileState>>({});
  const contents = useRef<Record<string, string>>({});
  const [tabs, setTabs] = useState<string[]>([]);
  const [active, setActive] = useState("");
  const [changed, setChanged] = useState<Set<string>>(() => new Set());
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<FsErrorCode | null>(null);
  const editor = useRef<CodeEditorHandle>(null);
  const timers = useRef<Record<string, number>>({});
  const dirty = useRef(new Set<string>());
  const inflight = useRef(0);

  const flushTimers = useRef<() => void>(() => undefined);

  const load = useCallback(async (dir: string) => {
    if (!link) return;
    try {
      const list = await link.list(abs(dir));
      setDirs((cur) => ({ ...cur, [dir]: list }));
    } catch (e) {
      setError(codeOf(e));
    }
  }, [link, abs]);

  const ensure = useCallback(async (path: string) => {
    if (!link || path in contents.current) return;
    setFileStates((cur) => ({ ...cur, [path]: { state: "loading" } }));
    try {
      const file = await link.read(abs(path));
      contents.current[path] = file.content;
      setFileStates((cur) => ({ ...cur, [path]: { state: "ready", writable: file.writable } }));
    } catch (e) {
      setFileStates((cur) => ({ ...cur, [path]: { state: "error", code: codeOf(e) } }));
    }
  }, [link, abs]);

  const reveal = useCallback((path: string) => setOpenDirs((cur) => ({ ...cur, ...Object.fromEntries(ancestors(path).map((a) => [a, true])) })), []);

  const open = useCallback((path: string) => {
    reveal(path);
    setTabs((cur) => (cur.includes(path) ? cur : [...cur, path]));
    setActive(path);
    void ensure(path);
  }, [reveal, ensure]);

  // the root, then the folders that are open from the start (the first level); a fixture machine also opens its files
  useEffect(() => {
    if (!link) return;
    void load("");
    link.fixture?.opening.forEach((p) => open(p));
    // opened once per link
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);
  const rootDirs = dirs[""];
  useEffect(() => {
    rootDirs?.filter((e) => e.dir).forEach((e) => { void load(e.name); });
  }, [rootDirs, load]);

  const toggleDir = useCallback((path: string, depth: number) => {
    const isOpen = openDirs[path] ?? depth === 0;
    setOpenDirs((cur) => ({ ...cur, [path]: !isOpen }));
    if (!isOpen && !(path in dirs)) void load(path);
  }, [openDirs, dirs, load]);
  const isOpenDir = useCallback((path: string, depth: number) => openDirs[path] ?? depth === 0, [openDirs]);

  const entries = useMemo<ProjectFile[]>(() => Object.entries(dirs).flatMap(([dir, list]) => list.filter((e) => !e.dir).map((e): ProjectFile => ({ path: join(dir, e.name), role: e.writable ? "EDITABLE" : "READ_ONLY", own: false }))), [dirs]);
  const folders = useMemo(() => Object.entries(dirs).flatMap(([dir, list]) => list.filter((e) => e.dir).map((e) => join(dir, e.name))), [dirs]);
  const links = useMemo(() => new Map(Object.entries(dirs).flatMap(([dir, list]) => list.filter((e) => e.link).map((e): [string, string] => [join(dir, e.name), e.link!]))), [dirs]);

  const entryOf = useCallback((path: string): ProjectFile | undefined => {
    const known = entries.find((e) => e.path === path);
    if (known) return known;
    const s = fileStates[path];
    return s?.state === "ready" ? { path, role: s.writable ? "EDITABLE" : "READ_ONLY", own: false } : undefined;
  }, [entries, fileStates]);

  // ---------- saving ----------

  const writeNow = useCallback(async (path: string) => {
    if (!link || !dirty.current.has(path)) return;
    inflight.current += 1;
    let failed = false;
    try {
      await link.write(abs(path), contents.current[path] ?? "");
      dirty.current.delete(path);
      setError(null);
    } catch (e) {
      failed = true;
      setError(codeOf(e));
      setSave("error");
    } finally {
      inflight.current -= 1;
    }
    if (!failed && inflight.current === 0 && dirty.current.size === 0 && Object.keys(timers.current).length === 0) setSave("saved");
  }, [link, abs]);

  useEffect(() => {
    flushTimers.current = () => {
      Object.entries(timers.current).forEach(([path, id]) => { window.clearTimeout(id); delete timers.current[path]; void writeNow(path); });
    };
  });
  useEffect(() => () => flushTimers.current(), []);

  const onEdit = useCallback((path: string, text: string) => {
    contents.current[path] = text;
    dirty.current.add(path);
    setChanged((cur) => (cur.has(path) ? cur : new Set([...cur, path])));
    setSave("saving");
    if (timers.current[path]) window.clearTimeout(timers.current[path]);
    timers.current[path] = window.setTimeout(() => { delete timers.current[path]; void writeNow(path); }, SAVE_DELAY_MS);
  }, [writeNow]);
  const retrySave = useCallback(() => {
    setSave("saving");
    [...dirty.current].forEach((p) => { void writeNow(p); });
  }, [writeNow]);

  const close = useCallback((path: string) => {
    // the last tab may close too, as in an IDE: the editor then asks for a file
    setTabs((cur) => {
      const next = cur.filter((p) => p !== path);
      setActive((a) => (a === path ? next[Math.max(0, cur.indexOf(path) - 1)] ?? "" : a));
      return next;
    });
  }, []);

  // ---------- new files and folders, rename, delete ----------

  const lockedDirs = useMemo(() => new Set(Object.entries(dirs).flatMap(([dir, list]) => list.filter((e) => e.dir && !e.writable).map((e) => join(dir, e.name)))), [dirs]);
  /** Why a path cannot be renamed or deleted: a root-owned file, shortcut or folder, or one inside such a folder. */
  const lockOf = useCallback((path: string, kind: "file" | "dir"): Lock | null => {
    if (ancestors(path).some((a) => lockedDirs.has(a))) return "inside";
    if (kind === "dir") return lockedDirs.has(path) ? "dir" : null;
    if (links.has(path)) return "link";
    return entryOf(path)?.role === "EDITABLE" ? null : "file";
  }, [lockedDirs, links, entryOf]);
  /** Whether something can be added in the folder (the work directory itself always can). */
  const canAddIn = useCallback((dir: string) => !dir || (!lockedDirs.has(dir) && !ancestors(dir).some((a) => lockedDirs.has(a))), [lockedDirs]);

  const problemFor = useCallback((raw: string, ignore?: string): NameProblem | null => {
    const path = raw.trim();
    if (path.split("/").some((part) => part === ".")) return "path";
    // a folder on the way is where the new entry goes, not a clash: only files count as blocking the path
    if (folders.some((f) => f !== ignore && f.toLowerCase() === path.toLowerCase())) return "exists";
    const bad = checkNewPath(raw, entries.map((e) => e.path), 0, Infinity, { dir: true, ignore });
    if (bad) return bad;
    return ancestors(path).some((a) => lockedDirs.has(a)) ? "locked" : null;
  }, [entries, folders, lockedDirs]);

  const openDir = useCallback((path: string) => setOpenDirs((cur) => ({ ...cur, ...Object.fromEntries([...ancestors(path), path].filter(Boolean).map((a) => [a, true])) })), []);

  const create = useCallback((raw: string, kind: "file" | "dir" = "file"): NameProblem | null => {
    const bad = problemFor(raw);
    if (bad) return bad;
    const path = raw.trim();
    setError(null);
    void (async () => {
      try {
        const parent = kind === "dir" ? path : dirName(path);
        if (parent) await link?.mkdir(abs(parent));
        if (kind === "file") {
          await link?.write(abs(path), "");
          contents.current[path] = "";
          setFileStates((cur) => ({ ...cur, [path]: { state: "ready", writable: true } }));
        }
        for (const dir of ["", ...ancestors(path), ...(kind === "dir" ? [path] : [])]) await load(dir);
        if (kind === "file") open(path);
        else openDir(path);
      } catch (e) {
        setError(codeOf(e));
      }
    })();
    return null;
  }, [problemFor, link, abs, load, open, openDir]);

  const refresh = useCallback(() => { Object.keys(dirs).forEach((d) => { void load(d); }); }, [dirs, load]);

  /** Moves a file or folder; what the editor holds for it (tabs, text, unsaved edits) follows it. */
  const rename = useCallback(async (from: string, to: string): Promise<boolean> => {
    if (!link) return false;
    const within = (p: string) => p === from || p.startsWith(`${from}/`);
    const mv = (p: string) => (within(p) ? to + p.slice(from.length) : p);
    const rekey = <T,>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [mv(k), v]));
    setError(null);
    try {
      // an edit still waiting is written first, while the old path is the right one
      await Promise.all(Object.keys(timers.current).filter(within).map((p) => { window.clearTimeout(timers.current[p]); delete timers.current[p]; return writeNow(p); }));
      await link.rename(abs(from), abs(to));
    } catch (e) {
      setError(codeOf(e));
      return false;
    }
    contents.current = rekey(contents.current);
    dirty.current = new Set([...dirty.current].map(mv));
    setFileStates(rekey);
    setOpenDirs(rekey);
    setDirs(rekey);
    setTabs((cur) => cur.map(mv));
    setActive(mv);
    setChanged((cur) => new Set([...cur].map(mv)));
    await Promise.all([...new Set([dirName(from), dirName(to)])].map((d) => load(d)));
    return true;
  }, [link, abs, writeNow, load]);

  /** Deletes a file, or a folder with its content; its tabs close and its unsaved edits are dropped. */
  const remove = useCallback(async (path: string): Promise<boolean> => {
    if (!link) return false;
    const within = (p: string) => p === path || p.startsWith(`${path}/`);
    const drop = <T,>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).filter(([k]) => !within(k)));
    setError(null);
    Object.keys(timers.current).filter(within).forEach((p) => { window.clearTimeout(timers.current[p]); delete timers.current[p]; });
    [...dirty.current].filter(within).forEach((p) => dirty.current.delete(p));
    try {
      await link.remove(abs(path));
    } catch (e) {
      setError(codeOf(e));
      return false;
    }
    if (dirty.current.size === 0 && Object.keys(timers.current).length === 0 && inflight.current === 0) setSave("idle");
    contents.current = drop(contents.current);
    setFileStates(drop);
    setOpenDirs(drop);
    setDirs(drop);
    setChanged((cur) => new Set([...cur].filter((p) => !within(p))));
    const left = tabs.filter((p) => !within(p));
    setTabs(left);
    if (within(active)) setActive(left[left.length - 1] ?? "");
    await load(dirName(path));
    return true;
  }, [link, abs, load, tabs, active]);

  return {
    sudo,
    entries, folders, entryOf, contents, tabs, active, setActive, open, close, onEdit, changed, save, retrySave, editor, create, problemFor, refresh, rename, remove, lockOf, canAddIn, openDir,
    linkOf: (p: string) => links.get(p),
    fileState: (p: string): FileState | undefined => fileStates[p],
    isOpenDir, toggleDir, error, dismissError: () => setError(null),
  };
}

export type MachineFiles = ReturnType<typeof useMachineFiles>;

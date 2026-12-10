import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LabProjectApi } from "@/shared/api/endpoints/lab-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import { toApiError } from "@/shared/api/errors";
import { previewProposal } from "@/shared/config/preview";
import { useToastStore } from "@/shared/stores/toast-store";
import type { CodeEditorHandle } from "@/shared/ui/CodeEditor";
import type { LabProjectAttempt, LabProjectView } from "@/shared/types/lab-project";
import { labKeys } from "../../../lib/lab-data";
import { settledStatus, type LabProblem } from "../use-lab";
import { checkNewPath, type PathOptions, type PathProblem, type ProjectFile } from "./model";

const SAVE_DELAY_MS = 1500;
const POLL_MS = 700;

/** The learner's submissions of the released project lab. */
export function useLabProjectData(view: LabProjectView) {
  const lessonId = view.lessonId;
  const attempts = useQuery({ queryKey: labKeys.attempts(lessonId), queryFn: async () => (await LabProjectApi.attempts(lessonId)).data ?? [] });
  return { attempts };
}

/** The saved text of each file, else its starter; a file differing from its starter is "changed". */
function seed(view: LabProjectView) {
  const starters: Record<string, string> = {};
  const contents: Record<string, string> = {};
  const changed = new Set<string>();
  for (const f of view.files) {
    starters[f.path] = f.content;
    const saved = f.role === "EDITABLE" ? view.workspace[f.path] : undefined;
    contents[f.path] = saved ?? f.content;
    if (saved !== undefined && saved !== f.content) changed.add(f.path);
  }
  const own = Object.keys(view.workspace).filter((p) => !view.files.some((f) => f.path === p)).sort((a, b) => a.localeCompare(b));
  for (const p of own) { starters[p] = ""; contents[p] = view.workspace[p]; changed.add(p); }
  return { starters, contents, changed, own };
}

/** The result a dev preview frame opens with, by flag (phase A's `lab-open-*` pattern); none in the app. */
function openingAttempt(): string | null {
  if (!import.meta.env.DEV || !previewProposal("lab-project")) return null;
  if (previewProposal("lp-fresh")) return null;
  if (previewProposal("lp-running")) return "pv-running";
  if (previewProposal("lp-build")) return "pv-build";
  if (previewProposal("lp-submit")) return "pv-submit";
  if (previewProposal("lp-pass")) return "pv-pass";
  return previewProposal("lp-react") ? "pv-react" : "pv-run";
}

/** How a preview frame opens the bottom panel: a result that is already there opens it, as a run that just settled would; the plain default stays folded. */
export function openingPanel(hasAttempt: boolean): { open: boolean; tab: "result" | "log" } {
  if (!hasAttempt || !import.meta.env.DEV || !previewProposal("lab-project")) return { open: false, tab: "result" };
  // a web lab stays folded so the editor and the browser keep the height
  const opens = ["lp-open", "lp-running", "lp-build", "lp-submit", "lp-pass", "lp-quota"].some((f) => previewProposal(f));
  return { open: opens, tab: previewProposal("lp-build") ? "log" : "result" };
}

function problemOf(error: unknown): LabProblem {
  switch (toApiError(error)?.code) {
    case "QUOTA_EXCEEDED": return "QUOTA";
    case "FEATURE_NOT_ENTITLED": return "NOT_ENTITLED";
    case "LAB_RATE_LIMITED": return "RATE";
    case "LAB_ATTEMPT_IN_FLIGHT": return "IN_FLIGHT";
    case "LAB_SUBMISSIONS_USED_UP": return "USED_UP";
    default: return "FAILED";
  }
}

/**
 * One learner's session on a PROJECT lab: the files (edited, created, deleted with undo), open tabs, a save 1.5 s after
 * typing stops, and run or submit on the whole tree with the attempt followed until it settles. Preview-grade.
 */
export function useProjectSession(view: LabProjectView, onPassed?: () => void) {
  const { t } = useTranslation("player");
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const lessonId = view.lessonId;

  const first = view.files.find((f) => f.role === "EDITABLE")?.path ?? view.files[0].path;
  const [initial] = useState(() => seed(view));
  const starters = useRef(initial.starters);
  const contents = useRef(initial.contents);
  const [own, setOwn] = useState<string[]>(initial.own);
  const [ownDirs, setOwnDirs] = useState<string[]>([]);
  const [changed, setChanged] = useState<Set<string>>(initial.changed);
  const [tabs, setTabs] = useState<string[]>(() => (import.meta.env.DEV && previewProposal("lp-many-tabs") ? [first, ...view.files.map((f) => f.path).filter((p) => p !== first), ...Object.keys(view.workspace).filter((p) => !view.files.some((f) => f.path === p))] : [first]));
  const [active, setActive] = useState(first);
  const editor = useRef<CodeEditorHandle>(null);

  const entries = useMemo<ProjectFile[]>(() => [
    ...view.files.map((f) => ({ path: f.path, role: f.role, own: false })),
    ...own.map((p): ProjectFile => ({ path: p, role: "EDITABLE", own: true })),
  ], [view.files, own]);
  const roleOf = useCallback((path: string) => entries.find((e) => e.path === path), [entries]);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveTimer = useRef<number | null>(null);
  const dirty = useRef(false);
  const entriesRef = useRef(entries);
  useEffect(() => { entriesRef.current = entries; }, [entries]);
  const payload = useCallback(() => Object.fromEntries(entriesRef.current.filter((e) => e.role === "EDITABLE").map((e) => [e.path, contents.current[e.path] ?? ""])), []);
  const flushSave = useCallback(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    setSaveState("saving");
    LabProjectApi.saveWorkspace(lessonId, payload()).then(() => setSaveState(dirty.current ? "saving" : "saved"), () => { dirty.current = true; setSaveState("error"); });
  }, [lessonId, payload]);
  // what the live preview shows follows the files a moment after typing stops
  const [previewFiles, setPreviewFiles] = useState<Record<string, string>>(() => ({ ...initial.contents }));
  const previewTimer = useRef<number | null>(null);
  const touch = useCallback(() => {
    dirty.current = true;
    setSaveState("saving");
    if (previewTimer.current) window.clearTimeout(previewTimer.current);
    previewTimer.current = window.setTimeout(() => setPreviewFiles({ ...contents.current }), 600);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flushSave, SAVE_DELAY_MS);
  }, [flushSave]);
  useEffect(() => flushSave, [flushSave]);

  const onEdit = useCallback((path: string, text: string) => {
    contents.current[path] = text;
    const differs = text !== (starters.current[path] ?? "");
    setChanged((cur) => (cur.has(path) === differs ? cur : new Set(differs ? [...cur, path] : [...cur].filter((p) => p !== path))));
    touch();
  }, [touch]);

  const open = useCallback((path: string) => {
    setTabs((cur) => (cur.includes(path) ? cur : [...cur, path]));
    setActive(path);
  }, []);
  const close = useCallback((path: string) => {
    setTabs((cur) => {
      if (cur.length === 1) return cur;
      const next = cur.filter((p) => p !== path);
      setActive((a) => (a === path ? next[Math.max(0, cur.indexOf(path) - 1)] : a));
      return next;
    });
  }, []);

  // a folder you made stays in the tree, empty, until a file lands in it
  const dirs = useMemo(() => ownDirs.filter((d) => !entries.some((e) => e.path.startsWith(`${d}/`))), [ownDirs, entries]);
  const problemFor = useCallback((raw: string, opts?: PathOptions): PathProblem | null => checkNewPath(raw, [...entries.map((e) => e.path), ...dirs], own.length, view.ownFiles.maxCount, opts), [entries, dirs, own.length, view.ownFiles.maxCount]);
  const createDir = useCallback((raw: string): PathProblem | null => {
    const bad = problemFor(raw, { dir: true });
    if (bad) return bad;
    setOwnDirs((cur) => [...cur, raw.trim()]);
    return null;
  }, [problemFor]);
  const removeDir = useCallback((path: string) => setOwnDirs((cur) => cur.filter((d) => d !== path)), []);
  const rename = useCallback((from: string, raw: string): PathProblem | null => {
    const to = raw.trim();
    if (to === from) return null;
    const bad = problemFor(to, { ignore: from });
    if (bad) return bad;
    contents.current[to] = contents.current[from] ?? "";
    delete contents.current[from];
    starters.current[to] = "";
    delete starters.current[from];
    setOwn((cur) => cur.map((p) => (p === from ? to : p)).sort((a, b) => a.localeCompare(b)));
    setChanged((cur) => new Set([...cur].map((p) => (p === from ? to : p))));
    setTabs((cur) => cur.map((p) => (p === from ? to : p)));
    setActive((a) => (a === from ? to : a));
    touch();
    return null;
  }, [problemFor, touch]);
  const create = useCallback((raw: string): PathProblem | null => {
    const bad = problemFor(raw);
    if (bad) return bad;
    const path = raw.trim();
    starters.current[path] = "";
    contents.current[path] = "";
    setOwn((cur) => [...cur, path].sort((a, b) => a.localeCompare(b)));
    setChanged((cur) => new Set([...cur, path]));
    open(path);
    touch();
    return null;
  }, [problemFor, open, touch]);
  const remove = useCallback((path: string) => {
    const text = contents.current[path] ?? "";
    delete contents.current[path];
    setOwn((cur) => cur.filter((p) => p !== path));
    setChanged((cur) => new Set([...cur].filter((p) => p !== path)));
    setTabs((cur) => {
      const next = cur.filter((p) => p !== path);
      const base = next.length ? next : [first];
      setActive((a) => (a === path ? base[Math.max(0, cur.indexOf(path) - 1)] ?? base[0] : a));
      return base;
    });
    touch();
    addToast(t("lab.project.explorer.deleted", { name: path }), "info", undefined, 6000, {
      label: t("lab.workspace.undo"),
      onClick: () => {
        starters.current[path] = "";
        contents.current[path] = text;
        setOwn((cur) => [...cur, path].sort((a, b) => a.localeCompare(b)));
        setChanged((cur) => new Set([...cur, path]));
        open(path);
        touch();
      },
    });
  }, [addToast, first, open, t, touch]);

  const reset = useCallback((path: string) => {
    const before = contents.current[path] ?? "";
    const starter = starters.current[path] ?? "";
    // the editor is only mounted for the active file
    if (path === active && editor.current) editor.current.setValue(starter);
    else onEdit(path, starter);
    addToast(t("lab.project.editor.resetDone", { name: path }), "info", undefined, 6000, {
      label: t("lab.workspace.undo"),
      onClick: () => { if (path === active && editor.current) editor.current.setValue(before); else onEdit(path, before); },
    });
  }, [active, addToast, onEdit, t]);

  // ---------- attempts ----------
  const [openingId] = useState<string | null>(openingAttempt);
  const [attemptId, setAttemptId] = useState<string | null>(openingId);
  const [problem, setProblem] = useState<LabProblem>(null);
  const attempt = useQuery({
    queryKey: labKeys.attempt(attemptId ?? ""),
    enabled: Boolean(attemptId),
    queryFn: async () => (await LabProjectApi.attempt(attemptId!)).data as LabProjectAttempt,
    refetchInterval: (q) => (settledStatus(q.state.data?.status) ? false : POLL_MS),
  });
  const settled = settledStatus(attempt.data?.status);
  const busy = Boolean(attemptId) && !settled;
  const started = (a: LabProjectAttempt) => { setProblem(null); setAttemptId(a.id); qc.setQueryData(labKeys.attempt(a.id), a); };
  const run = useMutation({ mutationFn: async () => (await LabProjectApi.run(lessonId, payload())).data as LabProjectAttempt, onSuccess: started, onError: (e) => setProblem(problemOf(e)) });
  const submit = useMutation({ mutationFn: async (key: string) => (await LabProjectApi.submit(lessonId, payload(), key)).data as LabProjectAttempt, onSuccess: started, onError: (e) => setProblem(problemOf(e)) });

  const handled = useRef<string | null>(null);
  useEffect(() => {
    const a = attempt.data;
    if (!a || !settled || handled.current === a.id) return;
    handled.current = a.id;
    void qc.invalidateQueries({ queryKey: labKeys.view(lessonId), exact: true });
    if (a.purpose === "SUBMIT") {
      void qc.invalidateQueries({ queryKey: labKeys.attempts(lessonId) });
      if (a.passed) onPassed?.();
    }
  }, [attempt.data, settled, qc, lessonId, onPassed]);

  return {
    entries, dirs, roleOf, contents, changed, tabs, active, open, close, setActive, editor, onEdit, create, createDir, removeDir, rename, remove, reset, problemFor,
    saveState, retrySave: flushSave, previewFiles, hasSaved: Object.keys(view.workspace).length > 0,
    attempt: attempt.data ?? null, openingId, busy, problem,
    run: () => run.mutate(),
    submit: () => submit.mutate(newIdempotencyKey()),
    starting: run.isPending || submit.isPending,
  };
}

export type ProjectSession = ReturnType<typeof useProjectSession>;

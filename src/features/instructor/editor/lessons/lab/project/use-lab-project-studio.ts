import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LabProjectAuthoringApi, type LabProjectContent } from "@/shared/api/endpoints/lab-api";
import type { LabRelease } from "@/shared/types/lab";
import type { LabProjectAuthoring } from "@/shared/types/lab-project";
import { useEditor } from "../../../editor-context";
import { useManualSave } from "../../../lib/use-manual-save";
import { checkDone, settledCheck, useLabRelease } from "../lab-release";

const asJson = (c: LabProjectContent) => JSON.stringify(c);
const contentOf = ({ draftHash: _h, ...rest }: LabProjectAuthoring["draft"]): LabProjectContent => rest;

/**
 * The author's copy after the server answered: the server's own copy when nothing was edited since `base`, else only
 * the starters it derived laid over the author's edits.
 */
function adopt(cur: LabProjectContent, base: LabProjectContent, saved: LabProjectContent): LabProjectContent {
  if (asJson(cur) === asJson(base)) return saved;
  return {
    ...cur,
    files: cur.files.map((f) => {
      const before = base.files.find((x) => x.path === f.path);
      const after = saved.files.find((x) => x.path === f.path);
      return after && before && !f.starterEdited && before.solution === f.solution ? { ...f, starter: after.starter } : f;
    }),
  };
}

export const labProjectKeys = {
  lab: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "lab-project", lessonId] as const,
  stacks: ["studio", "lab-stacks"] as const,
  check: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "lab-project", lessonId, "validation"] as const,
};

/** Where the check stands for what is on screen: `unsaved` is a check of older content (an edit since). */
export type ProjectCheckState = "unsaved" | "checking" | "passed" | "failed" | "none";

/**
 * A PROJECT lab in the Studio: the author edits the statement, the files and their roles. A save (Save, ⌘S, a release)
 * has the server derive the starters and never runs the check; "Chạy kiểm tra" saves, then has the server run it (the
 * solution must pass every test, the starter must fail one). The check is polled while it runs; release is one call on a
 * passed check. Preview-grade, like `useLabStudio`.
 */
export function useLabProjectStudio(lessonId: string) {
  const { courseId, locked, tracker, toasts } = useEditor();
  const qc = useQueryClient();
  const key = useMemo(() => labProjectKeys.lab(courseId, lessonId), [courseId, lessonId]);
  const checkKey = useMemo(() => labProjectKeys.check(courseId, lessonId), [courseId, lessonId]);

  const data = useQuery({
    queryKey: key,
    queryFn: async () => {
      const res = (await LabProjectAuthoringApi.get(courseId, lessonId)).data;
      if (!res) throw new Error("Empty lab response");
      qc.setQueryData(checkKey, res.validation);
      return res;
    },
    staleTime: 30_000,
    retry: false,
  });
  const stacks = useQuery({ queryKey: labProjectKeys.stacks, queryFn: async () => (await LabProjectAuthoringApi.stacks()).data ?? [], staleTime: Infinity });

  const server = data.data?.draft ?? null;
  const [local, setLocal] = useState<LabProjectContent | null>(null);
  if (server && local === null) setLocal(contentOf(server));
  const [hash, setHash] = useState<string | null>(null);
  const contentHash = hash ?? server?.draftHash ?? null;
  // what the last save left, to tell an unsaved edit from a saved one
  const [savedJson, setSavedJson] = useState<string | null>(null);
  const baseJson = savedJson ?? (server ? asJson(contentOf(server)) : null);

  const held = useRef<{ content: LabProjectContent; hash: string } | null>(null);
  const saveFailed = useRef(false);
  useEffect(() => {
    if (server && !held.current) held.current = { content: contentOf(server), hash: server.draftHash };
  }, [server]);

  const edit = useCallback((fn: (d: LabProjectContent) => LabProjectContent) => setLocal((cur) => (cur ? fn(cur) : cur)), []);

  const saveNow = useCallback(async (sent: LabProjectContent, check = false) => {
    let res: LabProjectAuthoring | undefined;
    try {
      res = (await LabProjectAuthoringApi.save(courseId, lessonId, sent, check, held.current?.hash)).data;
    } catch (error) {
      saveFailed.current = true;
      throw error;
    }
    if (!res) throw new Error("Empty lab response");
    saveFailed.current = false;
    const saved = contentOf(res.draft);
    held.current = { content: saved, hash: res.draft.draftHash };
    setHash(res.draft.draftHash);
    setSavedJson(asJson(saved));
    qc.setQueryData<LabProjectAuthoring>(key, (old) => ({ draft: res.draft, validation: res.validation, releases: old?.releases ?? res.releases }));
    qc.setQueryData(checkKey, res.validation);
    setLocal((cur) => (cur ? adopt(cur, sent, saved) : cur));
    return { baseline: saved };
  }, [courseId, lessonId, qc, key, checkKey]);

  const manual = useManualSave<LabProjectContent | null>({
    id: `lab-project-${lessonId}`,
    value: local,
    tracker,
    ready: Boolean(local),
    enabled: Boolean(local) && !locked,
    save: (sent) => (sent ? saveNow(sent) : Promise.resolve(null)),
    baselineOf: (result) => (result as { baseline: LabProjectContent } | null)?.baseline,
  });

  const check = useQuery({
    queryKey: checkKey,
    enabled: Boolean(server),
    queryFn: async () => (await LabProjectAuthoringApi.validation(courseId, lessonId)).data ?? null,
    staleTime: Infinity,
    refetchInterval: (q) => (q.state.data && !checkDone(q.state.data.status) ? 700 : false),
  });
  const validation = check.data ?? null;

  // the author asks for the check: save what is on screen, then have the server run it
  const localRef = useRef(local);
  useEffect(() => { localRef.current = local; });
  const [starting, setStarting] = useState(false);
  const runCheck = useCallback(async () => {
    setStarting(true);
    try {
      await manual.flush();
      if (saveFailed.current || !localRef.current) return;
      const { baseline } = await saveNow(localRef.current, true);
      manual.rebase(baseline);
    } catch {
      // the save state already says what failed
    } finally {
      setStarting(false);
    }
  }, [manual, saveNow]);

  const saving = manual.state === "saving" || starting;
  const checkState: ProjectCheckState = !validation
    ? "none"
    : saving || !checkDone(validation.status)
      ? "checking"
      : validation.contentHash !== contentHash
        ? "unsaved"
        : validation.status === "FAILED" ? "failed" : "passed";

  const release = useLabRelease<NonNullable<LabProjectAuthoring["validation"]>>({
    flush: manual.flush,
    saveFailed,
    readCheck: () => settledCheck(async () => (await LabProjectAuthoringApi.validation(courseId, lessonId)).data ?? null),
    onCheck: (v) => qc.setQueryData(checkKey, v),
    release: async (contentHash) => (await LabProjectAuthoringApi.release(courseId, lessonId, { contentHash })).data as LabRelease,
    releases: async () => (await LabProjectAuthoringApi.releases(courseId, lessonId)).data,
    onReleases: (list) => qc.setQueryData<LabProjectAuthoring>(key, (old) => (old ? { ...old, releases: list } : old)),
  });

  const releases = data.data?.releases ?? [];
  const live = releases.find((r) => r.status === "PUBLISHED") ?? null;
  const catalog = stacks.data ?? [];
  const stack = catalog.find((x) => x.id === local?.stackId);

  return {
    courseId, lessonId,
    data, locked, toasts, stacks: catalog, stack,
    content: local, edit, contentHash, saveState: manual.state, flush: manual.flush, runCheck, checking: starting,
    pending: local !== null && baseJson !== null && asJson(local) !== baseJson,
    validation, checkState,
    releases, live, release: () => release.mutate(), releasing: release.isPending,
    /** The draft differs from what learners get now. */
    changedSinceRelease: !live || live.contentHash !== contentHash,
    canRelease: checkState === "passed" && (!live || live.contentHash !== contentHash),
  };
}

export type LabProjectSession = ReturnType<typeof useLabProjectStudio>;

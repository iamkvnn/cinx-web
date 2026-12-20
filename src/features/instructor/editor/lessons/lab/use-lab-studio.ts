import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LabAuthoringApi, type LabContent } from "@/shared/api/endpoints/lab-api";
import { toApiError } from "@/shared/api/errors";
import type { LabAiDraft, LabAuthoring, LabDraft, LabRelease, LabRuntimeId, LabValidation } from "@/shared/types/lab";
import { useEditor } from "../../editor-context";
import { useManualSave } from "../../lib/use-manual-save";
import { DEFAULT_SIGNATURE } from "./s3/model";
import { labAuthoringKeys, newCaseId, problemsOf } from "./lab-model";
import { checkDone, settledCheck, useLabRelease } from "./lab-release";

// a FUNCTION lab saved without a signature is refused, and the editor shows the default one: make it real
const contentOf = ({ contentHash: _h, updatedAt: _u, ...rest }: LabDraft): LabContent => ({ ...rest, signature: rest.mode === "FUNCTION" ? (rest.signature ?? DEFAULT_SIGNATURE) : rest.signature });
const asJson = (c: LabContent) => JSON.stringify(c);

// ---------- case ids ----------
// The server replaces an id it does not know with its own on the first save. The web keeps its own id for a case for
// good (rows and open editors are keyed by it) and translates at the two edges: what it sends and what it reads.

interface Ids { toLocal: Record<string, string>; toServer: Record<string, string> }
const NO_IDS: Ids = { toLocal: {}, toServer: {} };
const withIds = (c: LabContent, map: (id: string) => string): LabContent => ({ ...c, cases: c.cases.map((k) => ({ ...k, id: map(k.id) })) });

/** Pairs each sent case with the one the server returned at the same position, where the server chose another id. */
function learnIds(ids: Ids, sent: LabContent, wire: LabContent, saved: LabContent): Ids {
  const toLocal = { ...ids.toLocal };
  const toServer = { ...ids.toServer };
  for (let i = 0; i < Math.min(sent.cases.length, saved.cases.length); i++) {
    if (saved.cases[i].id === wire.cases[i].id) continue;
    toServer[sent.cases[i].id] = saved.cases[i].id;
    toLocal[saved.cases[i].id] = sent.cases[i].id;
  }
  return { toLocal, toServer };
}

/**
 * The author's copy after the server answered: the server's own copy when nothing was edited since `base` (what the
 * server was last known to hold, or what was sent), else only what the server filled in (expected outputs, derived
 * starters) laid over the author's edits.
 */
function adopt(cur: LabContent, base: LabContent, saved: LabContent): LabContent {
  if (asJson(cur) === asJson(base)) return saved;
  return {
    ...cur,
    languages: cur.languages.map((l) => {
      const before = base.languages.find((x) => x.runtimeId === l.runtimeId);
      const after = saved.languages.find((x) => x.runtimeId === l.runtimeId);
      return after && before && !l.starterEdited && before.solutionCode === l.solutionCode ? { ...l, starterCode: after.starterCode } : l;
    }),
    cases: cur.cases.map((c) => {
      const before = base.cases.find((x) => x.id === c.id);
      const after = saved.cases.find((x) => x.id === c.id);
      return after && before && !c.expectedLocked && before.input === c.input ? { ...c, expected: after.expected } : c;
    }),
  };
}

/** One problem the server found in a save (a 400 `VALIDATION_FAILED`), placed on the row or language it names. */
export interface LabFieldError {
  field: string;
  message: string;
  caseId?: string;
  runtimeId?: LabRuntimeId;
}

function fieldErrorsOf(error: unknown, sent: LabContent): LabFieldError[] {
  const e = toApiError(error);
  if (e?.status !== 400 || e.code !== "VALIDATION_FAILED") return [];
  return (e.body.errors ?? []).map(({ field, message }) => {
    const k = /^cases\[(\d+)\]/.exec(field);
    const l = /^languages\[(\d+)\]/.exec(field);
    return { field, message, caseId: k ? sent.cases[Number(k[1])]?.id : undefined, runtimeId: l ? sent.languages[Number(l[1])]?.runtimeId : undefined };
  });
}

/** Where the automatic check stands for what is on screen. */
export type LabCheckState = "unsaved" | "checking" | "passed" | "failed" | "none";

/** Why CozX gave no proposal. */
export interface LabAiProblem { code: string; reason: string | null }

/**
 * A LAB lesson in the Studio, solution first: the author edits the statement, the solutions and the cases' inputs;
 * every save (the author asks for it) has the server fill the expected outputs from the reference solution, derive
 * starters and check the whole lab. The check is polled while it runs, and the draft is read again once the server has
 * filled the expected outputs (that changes its hash). Release is one call on a passed check. CozX can propose a whole
 * lab from a description; nothing changes until it is applied.
 */
export function useLabStudio(lessonId: string) {
  const { courseId, locked, tracker } = useEditor();
  const qc = useQueryClient();
  const key = useMemo(() => labAuthoringKeys.lab(courseId, lessonId), [courseId, lessonId]);
  const checkKey = useMemo(() => [...key, "validation"] as const, [key]);

  // a lab that does not exist yet is created empty (the author opens it on the CozX start)
  const data = useQuery({
    queryKey: key,
    queryFn: async () => {
      let res: LabAuthoring | undefined;
      try {
        res = (await LabAuthoringApi.get(courseId, lessonId)).data;
      } catch (error) {
        if (toApiError(error)?.status !== 404 || locked) throw error;
        try {
          res = (await LabAuthoringApi.create(courseId, lessonId)).data;
        } catch (conflict) {
          if (toApiError(conflict)?.status !== 409) throw conflict;
          res = (await LabAuthoringApi.get(courseId, lessonId)).data;
        }
      }
      if (!res) throw new Error("Empty lab response");
      qc.setQueryData(checkKey, res.validation);
      return res;
    },
    staleTime: 30_000,
    retry: false,
  });
  const runtimes = useQuery({ queryKey: labAuthoringKeys.runtimes, queryFn: async () => (await LabAuthoringApi.runtimes()).data ?? [], staleTime: Infinity });

  const server = data.data?.draft ?? null;
  const [local, setLocal] = useState<LabContent | null>(null);
  if (server && local === null) setLocal(contentOf(server));
  const [hash, setHash] = useState<string | null>(null);
  const contentHash = hash ?? server?.contentHash ?? null;
  const [ids, setIds] = useState<Ids>(NO_IDS);
  const [fieldErrors, setFieldErrors] = useState<LabFieldError[]>([]);

  // what the server holds, for the async code below (state would be stale in it)
  const held = useRef<{ content: LabContent; hash: string; ids: Ids } | null>(null);
  const saveFailed = useRef(false);
  useEffect(() => {
    if (server && !held.current) held.current = { content: contentOf(server), hash: server.contentHash, ids: NO_IDS };
  }, [server]);
  const commit = useCallback((content: LabContent, nextHash: string, nextIds: Ids) => {
    held.current = { content, hash: nextHash, ids: nextIds };
    setHash(nextHash);
    setIds(nextIds);
  }, []);

  const edit = useCallback((fn: (d: LabContent) => LabContent) => {
    setLocal((cur) => (cur ? fn(cur) : cur));
  }, []);

  // ---------- saving ----------
  const saveNow = useCallback(async (sent: LabContent, check = false) => {
    const before = held.current?.ids ?? NO_IDS;
    const wire = withIds(sent, (id) => before.toServer[id] ?? id);
    let res: LabAuthoring | undefined;
    try {
      res = (await LabAuthoringApi.save(courseId, lessonId, wire, check)).data;
    } catch (error) {
      saveFailed.current = true;
      setFieldErrors(fieldErrorsOf(error, sent));
      throw error;
    }
    if (!res) throw new Error("Empty lab response");
    saveFailed.current = false;
    setFieldErrors([]);
    const savedWire = contentOf(res.draft);
    const next = learnIds(before, sent, wire, savedWire);
    const saved = withIds(savedWire, (id) => next.toLocal[id] ?? id);
    commit(saved, res.draft.contentHash, next);
    qc.setQueryData<LabAuthoring>(key, (old) => ({ draft: res.draft, validation: res.validation, releases: old?.releases ?? res.releases }));
    qc.setQueryData(checkKey, res.validation);
    // what was sent is what the server answered for; edits made while it ran stay on top of it
    setLocal((cur) => (cur ? adopt(cur, sent, saved) : cur));
    return { baseline: saved };
  }, [courseId, lessonId, commit, qc, key, checkKey]);

  const manual = useManualSave<LabContent | null>({
    id: `lab-${lessonId}`,
    value: local,
    tracker,
    ready: Boolean(local),
    enabled: Boolean(local) && !locked,
    save: (sent) => (sent ? saveNow(sent) : Promise.resolve(null)),
    baselineOf: (result) => (result as { baseline: LabContent } | null)?.baseline,
  });

  // ---------- the check ----------
  const check = useQuery({
    queryKey: checkKey,
    enabled: Boolean(server),
    queryFn: async () => (await LabAuthoringApi.validation(courseId, lessonId)).data ?? null,
    staleTime: Infinity,
    refetchInterval: (q) => (q.state.data && !checkDone(q.state.data.status) ? 700 : false),
  });
  const validation = useMemo<LabValidation | null>(() => {
    const v = check.data;
    if (!v) return null;
    const mine = (id: string | null) => (id ? ids.toLocal[id] ?? id : id);
    return {
      ...v,
      issues: v.issues.map((i) => ({ ...i, caseId: mine(i.caseId) })),
      languages: v.languages.map((l) => ({
        ...l,
        starter: l.starter && { ...l.starter, failures: l.starter.failures.map((f) => ({ ...f, caseId: mine(f.caseId) as string })) },
        solution: l.solution && { ...l.solution, failures: l.solution.failures.map((f) => ({ ...f, caseId: mine(f.caseId) as string })) },
      })),
    };
  }, [check.data, ids]);

  // the server re-hashes the draft once the reference solution has filled the expected outputs: read it again then
  const { rebase } = manual;
  const [syncing, setSyncing] = useState(false);
  const watched = useRef(new Set<string>());
  const resync = useCallback(async () => {
    setSyncing(true);
    try {
      const res = (await LabAuthoringApi.get(courseId, lessonId)).data;
      const cur = held.current;
      if (!res || !cur) return;
      const saved = withIds(contentOf(res.draft), (id) => cur.ids.toLocal[id] ?? id);
      commit(saved, res.draft.contentHash, cur.ids);
      qc.setQueryData<LabAuthoring>(key, res);
      setLocal((now) => (now ? adopt(now, cur.content, saved) : now));
      rebase(saved);
    } catch {
      // the next poll or save reads it again
    } finally {
      setSyncing(false);
    }
  }, [courseId, lessonId, commit, qc, key, rebase]);
  const checkData = check.data;
  useEffect(() => {
    if (!checkData) return;
    if (!checkDone(checkData.status)) watched.current.add(checkData.id);
    if (watched.current.has(checkData.id) && checkData.contentHash !== held.current?.hash) void resync();
  }, [checkData, resync]);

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
      // the field errors and the save state already say what failed
    } finally {
      setStarting(false);
    }
  }, [manual, saveNow]);

  const saving = manual.state === "saving" || starting;
  const checkState: LabCheckState = !validation
    ? "none"
    : saving || syncing || !checkDone(validation.status)
      ? "checking"
      : validation.contentHash !== contentHash
        ? "unsaved"
        : validation.status === "FAILED" ? "failed" : "passed";

  // ---------- CozX ----------
  const [aiId, setAiId] = useState<string | null>(null);
  const [aiStarting, setAiStarting] = useState(false);
  const [aiRefused, setAiRefused] = useState<LabAiProblem | null>(null);
  // a request or a poll that finished after the author dropped the draft or asked again is ignored
  const aiRun = useRef(0);
  const ai = useQuery({
    queryKey: [...key, "ai", aiId],
    enabled: Boolean(aiId),
    queryFn: () => LabAuthoringApi.aiDraftJob(aiId!),
    refetchInterval: (q) => (checkDone(q.state.data?.status) ? false : 900),
    retry: false,
  });
  const askAi = useCallback(async (prompt: string, runtimeId: LabRuntimeId) => {
    const run = ++aiRun.current;
    setAiId(null);
    setAiRefused(null);
    setAiStarting(true);
    const mode = runtimes.data?.find((r) => r.id === runtimeId)?.functionMode === false ? "PROGRAM" : local?.mode;
    try {
      const d = await LabAuthoringApi.aiDraft({ courseId, lessonId, prompt, runtimeId, ...(mode ? { mode } : {}) });
      if (aiRun.current === run) setAiId(d.id);
    } catch (error) {
      if (aiRun.current !== run) return;
      const e = toApiError(error);
      const code = e?.code ?? (e?.status === 429 ? "QUOTA_EXCEEDED" : e?.status === 403 ? "CAPABILITY_DISABLED" : "ERROR");
      setAiRefused({ code, reason: e?.body.detail ?? null });
    } finally {
      if (aiRun.current === run) setAiStarting(false);
    }
  }, [courseId, lessonId, runtimes.data, local?.mode]);
  const dismissProposal = useCallback(() => {
    aiRun.current += 1;
    setAiId(null);
    setAiStarting(false);
    setAiRefused(null);
  }, []);
  const proposal = ai.data?.status === "PASSED" ? ai.data : null;
  const aiProblem: LabAiProblem | null = aiRefused ?? (ai.data?.status === "FAILED" ? { code: ai.data.error ?? "ERROR", reason: ai.data.reason ?? null } : ai.isError ? { code: "ERROR", reason: null } : null);
  const applyProposal = (p: LabAiDraft) => {
    edit((d) => ({
      ...d,
      statement: p.statement,
      mode: p.mode,
      signature: p.signature,
      comparator: p.mode === "FUNCTION" ? "VALUE" : d.comparator === "VALUE" ? "TOKENS" : d.comparator,
      hints: p.hints,
      referenceRuntimeId: p.runtimeId,
      languages: [{ runtimeId: p.runtimeId, starterCode: "", solutionCode: p.solutionCode }, ...d.languages.filter((l) => l.runtimeId !== p.runtimeId)],
      cases: p.cases.map((c) => ({ id: newCaseId(), name: c.name ?? "", input: c.input, expected: "", visible: c.visible, weight: 1 })),
    }));
    dismissProposal();
  };

  // ---------- release ----------
  // Flush what is waiting, wait for the check that save started, then release the content that check passed.
  const release = useLabRelease<LabValidation>({
    flush: manual.flush,
    saveFailed,
    readCheck: () => settledCheck(async () => (await LabAuthoringApi.validation(courseId, lessonId)).data ?? null),
    onCheck: (v) => qc.setQueryData(checkKey, v),
    release: async (contentHash) => (await LabAuthoringApi.release(courseId, lessonId, { contentHash })).data as LabRelease,
    releases: async () => (await LabAuthoringApi.releases(courseId, lessonId)).data,
    onReleases: (list) => qc.setQueryData<LabAuthoring>(key, (old) => (old ? { ...old, releases: list } : old)),
  });

  const releases = data.data?.releases ?? [];
  const live = releases.find((r) => r.status === "PUBLISHED") ?? null;
  const problems = local ? problemsOf(local, validation, contentHash, checkState === "unsaved") : [];

  return {
    data, runtimes: runtimes.data ?? [], locked,
    content: local, edit, contentHash, saveState: manual.state, flush: manual.flush, runCheck, checking: starting,
    validation, checkState, fieldErrors,
    askAi, aiWorking: aiStarting || (Boolean(aiId) && !checkDone(ai.data?.status) && !ai.isError),
    proposal, aiProblem, applyProposal, dismissProposal,
    releases, live, release: () => release.mutate(), releasing: release.isPending,
    /** The draft differs from what learners get now. */
    changedSinceRelease: !live || live.contentHash !== contentHash,
    problems,
    canRelease: checkState === "passed" && problems.length === 0 && (!live || live.contentHash !== contentHash),
  };
}

export type LabStudioSession = ReturnType<typeof useLabStudio>;

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LabEnvironmentAuthoringApi, type LabEnvironmentContent } from "@/shared/api/endpoints/lab-api";
import type { LabRelease } from "@/shared/types/lab";
import { previewProposal } from "@/shared/config/preview";
import { MachineExecError } from "@/shared/lib/machine-socket";
import { useMachineLink } from "@/shared/lib/use-machine-link";
import { toApiError } from "@/shared/api/errors";
import type { LabEnvironmentAuthoring, LabSession } from "@/shared/types/lab-environment";
import { useEditor } from "../../../editor-context";
import { useAutosave } from "../../../lib/use-autosave";
import { checkDone, useLabRelease } from "../lab-release";

const asJson = (c: LabEnvironmentContent) => JSON.stringify(c);
const contentOf = ({ draftHash: _h, ...rest }: LabEnvironmentAuthoring["draft"]): LabEnvironmentContent => rest;

export const labEnvKeys = {
  lab: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "lab-env", lessonId] as const,
  catalog: ["studio", "lab-environments"] as const,
  check: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "lab-env", lessonId, "validation"] as const,
  machine: (id: string | null) => ["studio", "lab-env-machine", id] as const,
};

/** Where the check stands for what is on screen: `stale` is a check of older content (an edit since). */
export type EnvCheckState = "none" | "stale" | "checking" | "passed" | "failed";

export type MachineState = "closed" | "starting" | "ready";

export type RunKind = "SETUP" | "CHECK" | "SOLVE";

/** The last script run of a task in the test machine. `n` changes with every run, so a chip can play once per result. */
export interface StepRun { kind: RunKind; passed: boolean; output: string; n: number }

/** A new test machine is refused under 5 minutes left (400 QUOTA_EXCEEDED). */
export const MIN_TEST_MINUTES = 5;

/** The runner refuses a script over 32 KB. */
const MAX_SCRIPT_BYTES = 32 * 1024;

/**
 * An ENVIRONMENT lab in the Studio: the author edits the statement, the image, the setup script and the tasks; a save
 * (1 s after the last edit) never checks anything. "Kiểm tra" starts the throwaway-machine check of the saved draft and
 * polls it; release needs a passing check of the same content hash. "Mở máy thử" opens the author's own machine on the
 * saved draft; its terminal is a socket, and "Chạy script" sends the script text on screen (unsaved edits included) as an
 * `exec` frame, one at a time.
 */
export function useLabEnvStudio(lessonId: string) {
  const { courseId, locked, tracker, toasts } = useEditor();
  const { t } = useTranslation("studio");
  const qc = useQueryClient();
  const key = useMemo(() => labEnvKeys.lab(courseId, lessonId), [courseId, lessonId]);
  const checkKey = useMemo(() => labEnvKeys.check(courseId, lessonId), [courseId, lessonId]);

  const data = useQuery({
    queryKey: key,
    queryFn: async () => {
      const res = (await LabEnvironmentAuthoringApi.get(courseId, lessonId)).data;
      if (!res) throw new Error("Empty lab response");
      qc.setQueryData(checkKey, res.validation);
      return res;
    },
    staleTime: 30_000,
    retry: false,
  });
  const catalogQuery = useQuery({ queryKey: labEnvKeys.catalog, queryFn: async () => (await LabEnvironmentAuthoringApi.catalog()).data ?? null, staleTime: Infinity });

  const server = data.data?.draft ?? null;
  const [local, setLocal] = useState<LabEnvironmentContent | null>(null);
  if (server && local === null) setLocal(contentOf(server));
  const [hash, setHash] = useState<string | null>(null);
  const contentHash = hash ?? server?.draftHash ?? null;
  const [savedJson, setSavedJson] = useState<string | null>(null);
  const baseJson = savedJson ?? (server ? asJson(contentOf(server)) : null);

  const held = useRef<{ hash: string } | null>(null);
  const saveFailed = useRef(false);
  useEffect(() => {
    if (server && !held.current) held.current = { hash: server.draftHash };
  }, [server]);

  const edit = useCallback((fn: (d: LabEnvironmentContent) => LabEnvironmentContent) => setLocal((cur) => (cur ? fn(cur) : cur)), []);
  // a draft the server replaced (an imported package) becomes the editor's, with nothing pending
  const adopt = useCallback((res: LabEnvironmentAuthoring) => {
    qc.setQueryData(key, res);
    const next = contentOf(res.draft);
    setLocal(next);
    setSavedJson(asJson(next));
    setHash(res.draft.draftHash);
    held.current = { hash: res.draft.draftHash };
  }, [qc, key]);

  const saveNow = useCallback(async (sent: LabEnvironmentContent) => {
    let res: LabEnvironmentAuthoring | undefined;
    try {
      // a STANDARD draft never carries a setup script (400 LAB_SETUP_NEEDS_ROOT); on screen it stays until the page closes
      res = (await LabEnvironmentAuthoringApi.save(courseId, lessonId, sent.profile === "STANDARD" && sent.setupScript ? { ...sent, setupScript: "" } : sent, held.current?.hash)).data;
    } catch (error) {
      saveFailed.current = true;
      throw error;
    }
    if (!res) throw new Error("Empty lab response");
    saveFailed.current = false;
    held.current = { hash: res.draft.draftHash };
    setHash(res.draft.draftHash);
    setSavedJson(asJson(sent));
    qc.setQueryData<LabEnvironmentAuthoring>(key, (old) => ({ draft: res.draft, validation: res.validation, releases: old?.releases ?? res.releases, testSession: old?.testSession ?? null, rootAllowed: res.rootAllowed, testMachineMinutesLeft: res.testMachineMinutesLeft }));
    return { baseline: sent };
  }, [courseId, lessonId, qc, key]);

  const autosave = useAutosave<LabEnvironmentContent | null>({
    id: `lab-env-${lessonId}`,
    value: local,
    delayMs: 1000,
    tracker,
    ready: Boolean(local),
    enabled: Boolean(local) && !locked,
    save: (sent) => (sent ? saveNow(sent) : Promise.resolve(null)),
    baselineOf: (result) => (result as { baseline: LabEnvironmentContent } | null)?.baseline,
  });

  // ---------- the check ----------

  const check = useQuery({
    queryKey: checkKey,
    enabled: Boolean(server),
    queryFn: async () => (await LabEnvironmentAuthoringApi.validation(courseId, lessonId)).data ?? null,
    staleTime: Infinity,
    refetchInterval: (q) => (q.state.data && !checkDone(q.state.data.status) ? 700 : false),
  });
  const validation = check.data ?? null;

  const startCheck = useMutation({
    mutationFn: async () => {
      await autosave.flush();
      if (saveFailed.current || !held.current) throw new Error("save failed");
      return (await LabEnvironmentAuthoringApi.startCheck(courseId, lessonId, { contentHash: held.current.hash })).data ?? null;
    },
    onSuccess: (v) => qc.setQueryData(checkKey, v),
    onError: () => toasts.push({ text: t("editor.labEnv.toast.checkFailed"), tone: "error" }),
  });

  const checkState: EnvCheckState = !validation
    ? startCheck.isPending ? "checking" : "none"
    : !checkDone(validation.status) || startCheck.isPending
      ? "checking"
      : validation.contentHash !== contentHash
        ? "stale"
        : validation.status === "FAILED" ? "failed" : "passed";

  const release = useLabRelease<NonNullable<LabEnvironmentAuthoring["validation"]>>({
    flush: autosave.flush,
    saveFailed,
    // an environment's check is started by the author, so it is read once, not waited for
    readCheck: async () => (await LabEnvironmentAuthoringApi.validation(courseId, lessonId)).data ?? null,
    onCheck: (v) => qc.setQueryData(checkKey, v),
    accept: (v) => v.contentHash === held.current?.hash,
    release: async (contentHash) => (await LabEnvironmentAuthoringApi.release(courseId, lessonId, { contentHash })).data as LabRelease,
    releases: async () => (await LabEnvironmentAuthoringApi.releases(courseId, lessonId)).data,
    onReleases: (list) => qc.setQueryData<LabEnvironmentAuthoring>(key, (old) => (old ? { ...old, releases: list } : old)),
    toastKey: (r) => (r.reviewStatus === "PENDING_REVIEW" ? "editor.labEnv.toast.sentToReview" : "editor.lab.toast.released"),
  });

  // ---------- the test machine ----------

  const [sid, setSid] = useState<string | null | undefined>(undefined);
  const machineId = sid !== undefined ? sid : (data.data?.testSession?.id ?? null);
  const machineQuery = useQuery({
    queryKey: labEnvKeys.machine(machineId),
    enabled: Boolean(machineId),
    queryFn: async () => (await LabEnvironmentAuthoringApi.machine(machineId!)).data ?? null,
    initialData: () => (data.data?.testSession?.id === machineId ? data.data.testSession : undefined),
    staleTime: Infinity,
    refetchInterval: (q) => (q.state.data && (q.state.data.status === "STARTING" || q.state.data.status === "QUEUED") ? 700 : q.state.data?.status === "READY" ? 30_000 : false),
  });
  const session: LabSession | null = machineId && machineQuery.data && machineQuery.data.status !== "ENDED" && machineQuery.data.status !== "FAILED" ? machineQuery.data : null;
  const machineState: MachineState = !session ? "closed" : session.status === "READY" ? "ready" : "starting";

  const [runs, setRuns] = useState<Record<string, StepRun>>({});
  const [running, setRunning] = useState<string | null>(null);
  const counter = useRef(0);

  const { link, state: linkState } = useMachineLink({
    sessionId: session?.id ?? null,
    enabled: machineState === "ready",
    fetchTicket: async (id) => {
      const res = (await LabEnvironmentAuthoringApi.ticket(id)).data;
      if (!res) throw new Error("Empty ticket response");
      return res;
    },
    onSession: (f) => {
      if (f.status !== "ENDED" || !machineId) return;
      qc.setQueryData<LabSession>(labEnvKeys.machine(machineId), (cur) => (cur ? { ...cur, status: "ENDED", endReason: f.endReason ?? cur.endReason ?? "STOPPED", endedAt: cur.endedAt ?? new Date().toISOString() } : cur));
      setRuns({});
    },
    preview: import.meta.env.DEV && previewProposal("lab-env-studio") ? (events) => import("@/dev/fixtures/lab-environment-studio-machine").then((m) => m.previewStudioMachine(events)) : undefined,
  });

  const openMachine = useMutation({
    mutationFn: async () => {
      await autosave.flush();
      return (await LabEnvironmentAuthoringApi.openMachine(courseId, lessonId)).data ?? null;
    },
    onSuccess: (s) => {
      if (!s) return;
      qc.setQueryData(labEnvKeys.machine(s.id), s);
      setSid(s.id);
      setRuns({});
    },
    onError: (error) => {
      if (toApiError(error)?.code === "QUOTA_EXCEEDED") qc.setQueryData<LabEnvironmentAuthoring>(key, (old) => (old ? { ...old, testMachineMinutesLeft: 0 } : old));
      else toasts.push({ text: t("editor.labEnv.toast.machineFailed"), tone: "error" });
    },
  });
  const closeMachine = useMutation({
    mutationFn: async () => {
      if (machineId) await LabEnvironmentAuthoringApi.closeMachine(machineId);
    },
    onSuccess: () => { setSid(null); setRuns({}); void qc.invalidateQueries({ queryKey: key }); },
  });

  const draft = useRef(local);
  useEffect(() => { draft.current = local; });

  /** Runs the setup script, or one task's check or solve script, as it stands on screen, in the test machine as root; `label` heads the output in the terminal. */
  const runScript = useCallback(async (kind: RunKind, stepId: string | null, label: string): Promise<{ exitCode: number; output: string } | null> => {
    const content = draft.current;
    const step = stepId ? content?.steps.find((x) => x.id === stepId) : null;
    const script = kind === "SETUP" ? content?.setupScript : kind === "CHECK" ? step?.checkScript : step?.solveScript;
    if (!link || script === undefined) return null;
    if (new Blob([script]).size > MAX_SCRIPT_BYTES) {
      toasts.push({ text: t("editor.labEnv.toast.scriptTooLong"), tone: "error" });
      return null;
    }
    setRunning(`${kind}:${stepId ?? ""}`);
    try {
      const res = await link.exec(script, label);
      if (kind === "SETUP") setRuns({});
      else if (stepId) setRuns((cur) => ({ ...cur, [stepId]: { kind, passed: res.exitCode === 0, output: res.output, n: ++counter.current } }));
      return res;
    } catch (error) {
      toasts.push({ text: t(error instanceof MachineExecError && error.code === "TIMEOUT" ? "editor.labEnv.toast.runTimeout" : "editor.labEnv.toast.runFailed"), tone: "error" });
      return null;
    } finally {
      setRunning(null);
    }
  }, [link, toasts, t]);

  const releases = data.data?.releases ?? [];
  const live = releases.find((r) => r.status === "PUBLISHED") ?? null;
  // a ROOT release waits for an admin; learners stay on `live` until it is approved
  const waiting = releases.find((r) => r.reviewStatus === "PENDING_REVIEW") ?? null;
  const rejected = !waiting && releases[0]?.reviewStatus === "REJECTED" ? releases[0] : null;
  const catalog = catalogQuery.data?.images ?? [];
  const minutesLeft = data.data?.testMachineMinutesLeft ?? null;

  return {
    courseId, lessonId,
    data, locked, toasts, images: catalog, image: catalog.find((x) => x.id === local?.imageId), recipeCatalog: catalogQuery.data?.recipe ?? null,
    rootAllowed: data.data?.rootAllowed ?? false,
    content: local, edit, adopt, contentHash, saveState: autosave.state, flush: autosave.flush,
    pending: local !== null && baseJson !== null && asJson(local) !== baseJson,
    validation, checkState, startCheck: () => startCheck.mutate(),
    releases, live, waiting, rejected, nextVersion: Math.max(0, ...releases.map((r) => r.version)) + 1, release: () => release.mutate(), releasing: release.isPending,
    changedSinceRelease: !live || live.contentHash !== contentHash,
    canRelease: checkState === "passed" && !waiting && (!live || live.contentHash !== contentHash),
    machine: { minutesLeft, quotaOut: minutesLeft !== null && minutesLeft < MIN_TEST_MINUTES, state: machineState, session, link, linkState, opening: openMachine.isPending, open: () => openMachine.mutate(), closing: closeMachine.isPending, close: () => closeMachine.mutate(), runs, running, run: runScript },
  };
}

export type LabEnvSession = ReturnType<typeof useLabEnvStudio>;

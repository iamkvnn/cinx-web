import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { AiBuildApi, type AiBuildsView, type AttachAiBuild, type StartAiBuild } from "@/shared/api/endpoints/ai-build-api";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { LessonDraftApi, type DraftPatch, type DraftRevision, type DraftRevisionView, type LessonDraft, type LessonDraftSummary, type Scene, type SceneChanges, type SceneContent, type SceneKind, type SceneOp } from "@/shared/api/endpoints/lesson-draft-api";
import { toApiError } from "@/shared/api/errors";
import { applyOps, isActive, pushOp, textOf, totalSeconds } from "./model";

export const lessonAiKeys = {
  draftOf: (courseId: string, lessonId: string) => ["lesson-ai", courseId, lessonId, "draft"] as const,
  builds: (courseId: string, lessonId: string) => ["lesson-ai", courseId, lessonId, "builds"] as const,
  drafts: (courseId: string) => ["lesson-ai", courseId, "drafts"] as const,
  revisions: (draftId: string) => ["lesson-ai", "revisions", draftId] as const,
  revision: (draftId: string, version: number) => ["lesson-ai", "revision", draftId, version] as const,
  materials: (courseId: string) => ["assistant", "materials", courseId] as const,
};

const DRAFT_POLL_MS = 1500;
const BUILD_POLL_MS = 5000;
const SAVE_DEBOUNCE_MS = 600;
const UNDO_MS = 5000;
export const MAX_SCENES = 40;

/** The draft as the views read it: only the scenes already written; `progress` carries how many are planned. */
function written<T extends LessonDraft | null>(draft: T): T {
  if (!draft || !draft.scenes.some((scene) => scene.pending)) return draft;
  const planned = draft.scenes.map((scene) => ({ id: scene.id, heading: scene.heading, seconds: scene.seconds, pending: Boolean(scene.pending) }));
  return { ...draft, scenes: draft.scenes.filter((scene) => !scene.pending), planned };
}

/** The lesson's draft, or null while it has none; read by id every 1.5 s while the first draft is being written. */
export function useLessonDraft(courseId: string, lessonId: string, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = lessonAiKeys.draftOf(courseId, lessonId);
  return useQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<LessonDraft | null> => {
      const known = queryClient.getQueryData<LessonDraft | null>(queryKey);
      if (known?.status === "DRAFTING") return written(await LessonDraftApi.get(known.id, { signal }));
      return written((await LessonDraftApi.ofLesson(courseId, lessonId, { signal })).item);
    },
    refetchInterval: (query) => (query.state.data?.status === "DRAFTING" ? DRAFT_POLL_MS : false),
    enabled,
    staleTime: 10_000,
    retry: false,
  });
}

/** The course's drafts, for the tree chips and the lesson banner; read again every 4 s while one is being written. */
export function useCourseDrafts(courseId: string, enabled = true) {
  return useQuery({
    queryKey: lessonAiKeys.drafts(courseId),
    queryFn: async ({ signal }): Promise<LessonDraftSummary[]> => (await LessonDraftApi.ofCourse(courseId, { signal })).items,
    refetchInterval: (query) => ((query.state.data ?? []).some((draft) => draft.status === "DRAFTING") ? 4000 : false),
    enabled,
    staleTime: 15_000,
    retry: false,
  });
}

/** The draft's versions for the panel's menu; read when it opens and after every save. */
export function useDraftRevisions(draftId: string | undefined, version: number | undefined) {
  return useQuery({
    queryKey: [...lessonAiKeys.revisions(draftId ?? ""), version],
    queryFn: async ({ signal }): Promise<DraftRevision[]> => (await LessonDraftApi.revisions(draftId as string, { signal })).items,
    enabled: !!draftId,
    staleTime: 10_000,
    retry: false,
  });
}

/** An older version in full, for the panel's "viewing version N" mode. */
export function useDraftRevision(draftId: string | undefined, version: number | null) {
  return useQuery({
    queryKey: lessonAiKeys.revision(draftId ?? "", version ?? 0),
    queryFn: ({ signal }): Promise<DraftRevisionView> => LessonDraftApi.revision(draftId as string, version as number, { signal }),
    enabled: !!draftId && version !== null,
    staleTime: Infinity,
    retry: false,
  });
}

/** Restores a version as a new one; the draft's cache takes the answer. 409 means the draft moved: the caller shows the conflict. */
export function useRestoreRevision(draft: LessonDraft | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ revision }: { revision: number }) => LessonDraftApi.restore((draft as LessonDraft).id, revision, (draft as LessonDraft).version),
    onSuccess: (saved) => {
      if (!draft) return;
      queryClient.setQueryData(lessonAiKeys.draftOf(draft.courseId, draft.lessonId), saved);
      void queryClient.invalidateQueries({ queryKey: lessonAiKeys.revisions(draft.id) });
      void queryClient.invalidateQueries({ queryKey: lessonAiKeys.drafts(draft.courseId) });
    },
  });
}

/** A draft read by its id, for a card that names one; the lesson's own query is read by lesson. */
export function useDraftById(draftId: string) {
  return useQuery({
    queryKey: ["lesson-ai", "draft", draftId] as const,
    queryFn: ({ signal }) => LessonDraftApi.get(draftId, { signal }),
    staleTime: 5_000,
    retry: false,
  });
}

/**
 * Writes a layout change to a draft (the undo of a layout card): its own layout set or one scene's page, against the draft's
 * current version. The draft's caches take the answer.
 */
export function usePatchDraftLayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ draft, patch }: { draft: LessonDraft; patch: Omit<DraftPatch, "version"> }) => LessonDraftApi.patch(draft.id, { version: draft.version, ...patch }),
    onSuccess: (saved) => {
      queryClient.setQueryData(lessonAiKeys.draftOf(saved.courseId, saved.lessonId), saved);
      queryClient.setQueryData(["lesson-ai", "draft", saved.id], saved);
      void queryClient.invalidateQueries({ queryKey: lessonAiKeys.revisions(saved.id) });
      void queryClient.invalidateQueries({ queryKey: lessonAiKeys.drafts(saved.courseId) });
    },
  });
}

/** Writes a failed first draft again from its approved outline; the answer is the draft, DRAFTING again. */
export function useRetryDraft(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draftId: string) => LessonDraftApi.retry(draftId),
    onSuccess: (draft) => queryClient.setQueryData(lessonAiKeys.draftOf(courseId, lessonId), draft),
  });
}

/** The course's materials, as CozX reads them; polled while one is still being read. */
export function useCourseMaterials(courseId: string) {
  return useQuery({
    queryKey: lessonAiKeys.materials(courseId),
    queryFn: ({ signal }) => AssistantApi.materials(courseId, { signal }),
    refetchInterval: (query) => (query.state.data?.items.some((item) => item.status === "PENDING") ? 4000 : false),
    retry: false,
  });
}

/** The plan view and the lesson's builds, newest first; polled every 5 s while one is queued or running. */
export function aiBuildsOptions(courseId: string, lessonId: string, trackedId?: string) {
  return {
    queryKey: lessonAiKeys.builds(courseId, lessonId),
    queryFn: async ({ signal, client }: { signal?: AbortSignal; client: QueryClient }): Promise<AiBuildsView> => {
      const body = (await AiBuildApi.list(courseId, lessonId, { signal })).data;
      if (!body) throw new Error("Empty ai-builds response");
      // A stale list must not drop a just-accepted build from the shared panel/card cache.
      const previous = client.getQueryData<AiBuildsView>(lessonAiKeys.builds(courseId, lessonId));
      const active = previous?.builds.find(isActive);
      if (active && !body.builds.some((b) => b.id === active.id)) {
        throw new Error("Active build missing from the latest response");
      }
      return body;
    },
    refetchInterval: (query: { state: { data?: AiBuildsView } }) => {
      const builds = query.state.data?.builds ?? [];
      return builds.some((b) => isActive(b) || (b.status === "READY" && b.attachWhenReady)) || (trackedId && !builds.some((b) => b.id === trackedId)) ? BUILD_POLL_MS : false;
    },
    retry: false,
  };
}

export function useAiBuilds(courseId: string, lessonId: string, enabled = true, trackedId?: string) {
  return useQuery({ ...aiBuildsOptions(courseId, lessonId, trackedId), enabled, staleTime: 0 });
}

export function useBuildActions(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  const key = lessonAiKeys.builds(courseId, lessonId);
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });
  return {
    start: useMutation({
      mutationFn: async (body: StartAiBuild) => (await AiBuildApi.start(courseId, lessonId, body)).data,
      onSuccess: async (build) => {
        // The initial queued build must start polling even if the first refresh fails.
        if (build) {
          await queryClient.cancelQueries({ queryKey: key });
          queryClient.setQueryData<AiBuildsView>(key, (old) => old && ({
            ...old, builds: [build, ...old.builds.filter((item) => item.id !== build.id)],
          }));
        }
        void refresh();
      },
    }),
    cancel: useMutation({ mutationFn: async (buildId: string) => (await AiBuildApi.cancel(courseId, lessonId, buildId)).data, onSuccess: refresh }),
    attach: useMutation({ mutationFn: async ({ buildId, ...body }: AttachAiBuild & { buildId: string }) => (await AiBuildApi.attach(courseId, lessonId, buildId, body)).data, onSuccess: refresh }),
  };
}

export type SaveState = "idle" | "saving" | "saved" | "error";

/** The changes that redraw a scene as another kind from the text it has: nothing is invented, only carried over. */
export function kindChanges(scene: Scene, kind: SceneKind): SceneChanges {
  const lines = textOf(scene).map((line) => line.slice(0, 200));
  if (kind === "code") return { kind, code: (scene.code ?? "").trim() ? scene.code : (lines.join("\n") || "…").slice(0, 1200), lines: lines.slice(0, 1) };
  if (kind === "compare") {
    if (scene.columns?.length === 2) return { kind };
    const half = Math.ceil(lines.length / 2);
    return { kind, lines: [], columns: [{ title: "A", items: lines.slice(0, half).slice(0, 6) }, { title: "B", items: lines.slice(half).slice(0, 6) }] };
  }
  return { kind, lines: lines.slice(0, 6) };
}

const newSceneId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12);
const contentOf = (scene: Scene): SceneContent => ({ kind: scene.kind, heading: scene.heading, lines: scene.lines, code: scene.code ?? null, columns: scene.columns ?? null, narration: scene.narration });

/**
 * Saves what the instructor does to the draft scene by scene. An edit shows at once in the cached draft and goes to the
 * server in one PATCH carrying the draft's `version`: text edits after 600 ms of quiet, structural ones now, one request at
 * a time. A deleted scene waits 5 s for "Hoàn tác" before its operation is sent. A 409 is a conflict, any other failure
 * keeps the edit and offers a retry.
 */
export function useDraftEditor(draft: LessonDraft, blank: () => SceneContent) {
  const queryClient = useQueryClient();
  const key = lessonAiKeys.draftOf(draft.courseId, draft.lessonId);
  const draftId = draft.id;
  const version = useRef(draft.version);
  const queue = useRef<SceneOp[]>([]);
  const voice = useRef<string | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const inflight = useRef<Promise<void> | null>(null);
  const failed = useRef(false);
  const held = useRef<{ scene: Scene; index: number; timer: number } | null>(null);
  const [state, setState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [conflict, setConflict] = useState(false);

  const patchCache = useCallback((change: (value: LessonDraft) => LessonDraft) => {
    queryClient.setQueryData<LessonDraft | null>(key, (value) => {
      if (!value) return value;
      const next = change(value);
      // The export card reads the total while optimistic scene edits are still saving.
      return next.status === "OPEN" && next.scenes !== value.scenes
        ? { ...next, seconds: totalSeconds(next.scenes) }
        : next;
    });
  }, [queryClient, key]);
  const scenes = useCallback(() => queryClient.getQueryData<LessonDraft | null>(key)?.scenes ?? [], [queryClient, key]);
  const idle = () => queue.current.length === 0 && voice.current === undefined && !inflight.current && !held.current;

  // a draft that changed on the server (an agent turn, a reload) moves the version while nothing of ours is waiting
  useEffect(() => {
    if (idle()) version.current = draft.version;
  }, [draft.version]);

  const flushRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const flush = useCallback(async (): Promise<void> => {
    window.clearTimeout(timer.current);
    failed.current = false;
    while (inflight.current) await inflight.current;
    if (queue.current.length === 0 && voice.current === undefined) return;
    const ops = queue.current;
    const nextVoice = voice.current;
    queue.current = [];
    voice.current = undefined;
    setState("saving");
    const run = LessonDraftApi.patch(draftId, { version: version.current, ops, ...(nextVoice !== undefined ? { voice: nextVoice } : {}) })
      .then((saved) => {
        version.current = saved.version;
        // the server's scenes replace ours only when nothing newer is waiting
        if (queue.current.length === 0 && voice.current === undefined && !held.current) patchCache(() => saved);
        else patchCache((value) => ({ ...value, version: saved.version }));
        setSavedAt(Date.now());
        setState("saved");
      })
      .catch((error: unknown) => {
        failed.current = true;
        queue.current = [...ops, ...queue.current];
        if (nextVoice !== undefined && voice.current === undefined) voice.current = nextVoice;
        if (toApiError(error)?.status === 409) setConflict(true);
        setState("error");
      })
      .finally(() => {
        inflight.current = null;
      });
    inflight.current = run;
    await run;
    if (queue.current.length && !failed.current) await flushRef.current();
  }, [draftId, patchCache]);

  useEffect(() => {
    flushRef.current = flush;
  });

  const schedule = (ms: number) => {
    window.clearTimeout(timer.current);
    setState("saving");
    timer.current = window.setTimeout(() => void flushRef.current(), ms);
  };

  const commitHeld = () => {
    const waiting = held.current;
    if (!waiting) return;
    window.clearTimeout(waiting.timer);
    held.current = null;
    queue.current = pushOp(queue.current, { op: "delete", sceneId: waiting.scene.id });
  };

  // `wire` is what the server gets when it differs from what the editor shows (a heading cleared while typing)
  const push = (op: SceneOp, immediate: boolean, wire?: SceneOp) => {
    if (op.op === "insert" || op.op === "move") commitHeld();
    queue.current = pushOp(queue.current, wire ?? op);
    patchCache((value) => ({ ...value, scenes: applyOps(value.scenes, [op]) }));
    schedule(immediate ? 0 : SAVE_DEBOUNCE_MS);
  };

  // closing the workspace or leaving the page sends what is waiting
  useEffect(
    () => () => {
      commitHeld();
      void flushRef.current();
    },
    [],
  );

  const update = (id: string, changes: SceneChanges, immediate = false) => {
    const clipped: SceneChanges = { ...changes, ...(changes.lines ? { lines: changes.lines.slice(0, 6).map((line) => line.slice(0, 200)) } : {}) };
    const local: SceneOp = { op: "update", sceneId: id, ...clipped };
    // the server refuses an empty heading: the field may be empty while typing, the server keeps the last one
    const blankHeading = clipped.heading !== undefined && clipped.heading.trim() === "";
    const { heading: _heading, ...rest } = clipped;
    push(local, immediate, blankHeading ? { op: "update", sceneId: id, ...rest } : undefined);
  };

  const ops = {
    narration: (id: string, text: string) => update(id, { narration: text }),
    kind: (id: string, kind: SceneKind) => {
      const scene = scenes().find((item) => item.id === id);
      if (scene) update(id, kindChanges(scene, kind), true);
    },
    text: (id: string, heading: string, lines: string[]) => update(id, { heading, lines }),
    add: (after: number): string | undefined => {
      if (scenes().length >= MAX_SCENES) return undefined;
      const sceneId = newSceneId();
      push({ op: "insert", index: after + 1, sceneId, scene: blank() }, true);
      return sceneId;
    },
    duplicate: (position: number): string | undefined => {
      const scene = scenes()[position];
      if (!scene || scenes().length >= MAX_SCENES) return undefined;
      const sceneId = newSceneId();
      push({ op: "insert", index: position + 1, sceneId, scene: contentOf(scene) }, true);
      return sceneId;
    },
    /** Takes the scene out at once and returns it; its delete operation is sent once `restore` can no longer be used. */
    remove: (position: number): Scene | undefined => {
      const list = scenes();
      if (list.length < 2) return undefined;
      commitHeld();
      const scene = list[position];
      patchCache((value) => ({ ...value, scenes: value.scenes.filter((item) => item.id !== scene.id) }));
      held.current = {
        scene,
        index: position,
        timer: window.setTimeout(() => {
          commitHeld();
          schedule(0);
        }, UNDO_MS),
      };
      return scene;
    },
    restore: (id: string) => {
      const waiting = held.current;
      if (!waiting || waiting.scene.id !== id) return;
      window.clearTimeout(waiting.timer);
      held.current = null;
      patchCache((value) => ({ ...value, scenes: [...value.scenes.slice(0, waiting.index), waiting.scene, ...value.scenes.slice(waiting.index)] }));
    },
    move: (from: number, to: number) => {
      const list = scenes();
      if (to < 0 || to >= list.length || from === to) return;
      push({ op: "move", sceneId: list[from].id, index: to }, true);
    },
    voice: (id: string) => {
      voice.current = id;
      patchCache((value) => ({ ...value, voice: id }));
      schedule(0);
    },
  };

  return {
    ops,
    state,
    savedAt,
    conflict,
    /** sends everything waiting, a held delete included */
    flush: async (requireSaved = false) => {
      commitHeld();
      await flush();
      if (requireSaved && failed.current) throw new Error("Draft not saved");
    },
    retry: () => void flush(),
    /** "Giữ nội dung của tôi": the dialog closes, the edit stays on the page unsaved */
    keep: () => setConflict(false),
    /** "Tải lại": what was typed is dropped and the draft is read again */
    reload: async () => {
      window.clearTimeout(timer.current);
      queue.current = [];
      voice.current = undefined;
      commitHeld();
      queue.current = [];
      setConflict(false);
      setState("idle");
      await queryClient.invalidateQueries({ queryKey: key });
    },
  };
}

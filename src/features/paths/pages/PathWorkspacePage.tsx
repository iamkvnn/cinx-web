import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, CalendarDays, Check, CircleCheck, Clock, LayoutGrid, Layers, List, Loader, Pencil, Search, ShoppingCart, Sparkles, Target, TriangleAlert, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentChat, AssistantFab, quickAsksFor, useAgentMark, useAssistantTurn } from "@/features/assistant";
import { previewProposal } from "@/shared/config/preview";
import { useLauncherStore } from "@/features/assistant/lib/launcher-store";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { useMyCourses, useWeekPlan } from "@/features/my-learning/lib/my-learning-data";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import type { LearningPathDraftPayload, LearningPathProposalResponse, ProposalOperation } from "@/shared/types";
import type { FeaturedPath } from "@/shared/types/featured";
import { useCourseCovers, useFeaturedPaths, useInvalidatePaths, usePath } from "../lib/paths-data";
import { applyOperation, applyPhaseOperation, phasesFromCourses, coursesNeeded, draftKeys, draftTypeOf, fillPhases, editsPath, lessonsOfFeaturedPath, placeInPhase, toProposal, useSessionDraft, type DraftAction } from "../workspace/assistant-draft";
import { QuietWriter } from "../workspace/quiet-writer";
import { PhaseList } from "../workspace/PhaseList";
import { DraftCanvas } from "../workspace/DraftCanvas";
import { BottomSheet } from "@/shared/ui/learn/BottomSheet";
import { LibraryDrawer, type LibraryTab } from "../workspace/LibraryDrawer";
import { curriculumQuery, draftPhases, draftStages, useCurricula, type CurriculumLesson } from "../workspace/workspace-data";
import { serverTime } from "@/shared/lib/server-date";
import { trackOnce } from "@/shared/analytics";
import "../components/paths.css";
import { coursePricing } from "@/shared/lib/course-pricing";
import { useWide } from "@/shared/lib/use-wide";

/** How long after the last edit the draft is written to the server. */
const WRITE_DELAY_MS = 1500;

const TINTS = ["#4338ca", "#0284c7", "#be185d", "#0d9488", "#b45309", "#7c3aed"];

/**
 * /learning-paths/workspace/:sessionId (ui-spec-paths.md WD, delta WE): the page and the assistant edit one draft,
 * an assistant pending action. `new` is a workspace whose session starts with its first AI turn or manual change.
 */
export function PathWorkspacePage() {
  const { sessionId: param = "" } = useParams();
  const routeSession = param === "new" ? null : param;
  const { t } = useTranslation("paths");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const invalidate = useInvalidatePaths();

  const draftQuery = useSessionDraft(routeSession);
  const allSessions = useQuery({
    queryKey: ["assistant", "sessions", "paths"],
    queryFn: async () => (await AssistantApi.sessions()).items.filter((s) => s.placement === "learning_path"),
    staleTime: 30_000,
  });
  const featured = useFeaturedPaths();
  const myCourses = useMyCourses();
  const plan = useWeekPlan().data;

  const [draft, setDraft] = useState<DraftAction | null>(null);
  // keeps the newest draft, the edit waiting to be written and the write running (see `save`)
  const [writer] = useState(() => new QuietWriter());
  const [undoStack, setUndoStack] = useState<LearningPathDraftPayload[]>([]);
  const [review, setReview] = useState<{ before: LearningPathDraftPayload; added: string[] } | null>(null);
  // render must stay pure: the clock is read at mount and again when a pending draft reaches its expiry
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (draftQuery.data !== undefined && !writer.busy()) setDraft(draftQuery.data);
  }, [draftQuery.data, writer]);
  useEffect(() => {
    writer.keep(draft);
  }, [draft, writer]);
  // another session (or a new one): its draft replaces this one's, and the undo history does not carry over
  useEffect(() => {
    setDraft((current) => (current && current.sessionId === routeSession ? current : null));
    setUndoStack([]);
    setReview(null);
  }, [routeSession]);
  const editedPath = usePath(draft?.payload.pathId ?? null);
  useEffect(() => {
    if (draft?.status !== "PENDING") return;
    const left = serverTime(draft.expiresAt) - Date.now();
    if (left <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), left + 1000);
    return () => window.clearTimeout(timer);
  }, [draft]);
  const pending = draft?.status === "PENDING" && serverTime(draft.expiresAt) > now ? draft : null;
  const expired = Boolean(draft && (draft.status === "EXPIRED" || (draft.status === "PENDING" && !pending)));

  const courseIds = useMemo(() => [...new Set((draft?.payload.items ?? []).map((i) => i.courseId))], [draft]);
  const curricula = useCurricula(courseIds);
  const covers = useCourseCovers(courseIds);
  const courseTitles = useMemo(() => new Map([...(covers.data ?? new Map<string, { title: string }>())].map(([id, c]) => [id, c.title])), [covers.data]);
  // a finished (executed, failed, rejected) draft still shows its lessons; a new edit starts the next draft from them
  const proposal: LearningPathProposalResponse = useMemo(() => (draft ? toProposal(draft, curricula, courseTitles) : EMPTY), [draft, curricula, courseTitles]);
  usePageTitle(draft?.payload.title || t("ws.title"));

  const [view, setView] = useState<"canvas" | "list">("canvas");
  const [drawer, setDrawer] = useState<LibraryTab | null>(() => {
    const lib = params.get("lib");
    return lib === "templates" || lib === "mine" || lib === "search" ? lib : null;
  });
  const [folded, setFolded] = useState(false);
  const [saving, setSaving] = useState(false);
  // the first write of a new draft (it opens the session); later edits are written quietly, see `save`
  const [creating, setCreating] = useState(false);
  const [unwritten, setUnwritten] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ id: number; text: string } | null>(null);
  const [renaming, setRenaming] = useState(false);
  const beforeRun = useRef<LearningPathDraftPayload | null>(null);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawer(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  // ---------------------------------------------------------------- the assistant
  const refetchDraft = draftQuery.refetch;
  const refetchSessions = allSessions.refetch;
  const onDone = useCallback(() => {
    // the turn may have proposed or changed the draft: reload it, then show what changed
    void Promise.all([refetchDraft(), refetchSessions()]).then(([fresh]) => {
      const before = beforeRun.current;
      beforeRun.current = null;
      const after = fresh.data?.payload.items ?? [];
      if (!before) return;
      const had = new Set(before.items.map((i) => i.lessonId));
      const added = after.filter((i) => !had.has(i.lessonId)).map((i) => i.lessonId);
      const changed = added.length || before.items.length !== after.length || before.items.some((i, k) => after[k]?.lessonId !== i.lessonId);
      if (changed) {
        setReview({ before, added });
        setUndoStack((stack) => [...stack, before]);
      }
    });
  }, [refetchDraft, refetchSessions]);
  const turn = useAssistantTurn({ placement: "learning_path", onDone, surface: "path_workspace", origin: "workspace" });
  // the workspace is itself the assistant surface: opening it is the exposure
  useEffect(() => {
    trackOnce("ai:path_workspace", "ai_feature_exposed", { surface: "path_workspace", placement: "learning_path" });
  }, []);
  // the session's earlier turns; skipped when this page's own first turn just opened the session
  useEffect(() => {
    if (!routeSession || turn.sessionId === routeSession) return;
    turn.openSession(routeSession).catch(() => addToast(t("copilot.historyFailed"), "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSession]);
  // a `new` workspace gets its address once the first turn opens a session
  useEffect(() => {
    if (!routeSession && turn.sessionId) void navigate(`/learning-paths/workspace/${turn.sessionId}`, { replace: true });
  }, [routeSession, turn.sessionId, navigate]);

  // the draft as the turn found it: the review compares against it, and the AI cursor sits on what is new
  const [runBase, setRunBase] = useState<Set<string> | null>(null);
  const send: typeof turn.send = async (text, mode, attachments, withPage) => {
    const shown = review;
    // the assistant reads the draft on the server: write what is queued first
    await flush();
    beforeRun.current = writer.draft?.payload ?? EMPTY_PAYLOAD;
    setRunBase(new Set(proposal.items.map((i) => i.lessonId)));
    setReview(null);
    const ended = await turn.send(text, mode, attachments, withPage);
    // refused before it started (policy, quota, stale plan): nothing ran, so the review and its base stay as they were
    if (ended && !ended.turnId) {
      beforeRun.current = null;
      setRunBase(null);
      setReview(shown);
    }
    return ended;
  };
  const chatTurn = { ...turn, send };

  // ---------------------------------------------------------------- draft edits
  const stages = useMemo(() => draftStages(proposal, curricula), [proposal, curricula]);
  // a draft with named phases is edited as its phases
  const phases = useMemo(() => draftPhases(proposal, curricula), [proposal, curricula]);
  const wide = useWide();
  const [copilotSheet, setCopilotSheet] = useState(false);
  // the commit bar lifts the assistant button above itself, as StickyActionBar does: pinned on a narrow screen, and
  // running to the right edge when the copilot column is folded
  const pinned = (!wide || folded) && proposal.items.length > 0;
  // below md the assistant is the tab bar's "Trợ lý" (as on every page); it opens this page's copilot sheet
  useEffect(() => {
    if (wide) return;
    const open = () => setCopilotSheet(true);
    useLauncherStore.getState().setOpen(open);
    return () => { if (useLauncherStore.getState().open === open) useLauncherStore.getState().setOpen(null); };
  }, [wide]);
  useEffect(() => {
    if (!pinned) return;
    document.body.dataset.fabLift = "";
    return () => { delete document.body.dataset.fabLift; };
  }, [pinned]);
  const records = useQuery({ queryKey: ["course", "records", [...courseIds].sort((a, b) => a.localeCompare(b)).join(",")], queryFn: () => fetchCoursesById(courseIds), enabled: courseIds.length > 0, staleTime: 5 * 60_000 });
  const owned = useMemo(() => new Set((myCourses.data ?? []).map((c) => c.courseId)), [myCourses.data]);
  const toBuy = courseIds.filter((id) => !owned.has(id));
  const priceOfCourse = (id: string) => {
    return coursePricing(records.data?.get(id)).effective;
  };
  const prices = new Map(toBuy.map((id) => [id, formatVnd(priceOfCourse(id))]));
  const amount = toBuy.reduce((sum, id) => sum + priceOfCourse(id), 0);
  // "building": a preview frame where the agent is half way through building the draft
  const previewBuilding = import.meta.env.DEV && previewProposal("building");
  const locked = turn.running || previewBuilding;
  const draftMark = useAgentMark("path_draft", draft?.id);
  // the agent announced the phases and is filling them: the ones still empty show as pending ("building" in a preview frame)
  const outline = draft?.status === "PENDING" ? draft.payload.outline ?? null : null;
  // a build that stopped half way leaves phases without lessons: they show empty, and the draft waits to be approved
  const emptyPhases = outline ? outline.filter((name) => !(phases ?? []).some((phase) => phase.name === name)) : [];
  const buildPending = (turn.running && outline) || previewBuilding ? { outline } : outline && emptyPhases.length ? { outline, idle: true } : null;

  // lessons of a course the draft does not hold yet come from the cache, or are fetched once
  const lessonsFor = async (ids: string[]) => {
    const lists = await Promise.all(ids.map((id) => queryClient.fetchQuery(curriculumQuery(id))));
    const fetched = new Map(ids.map((id, i) => [id, lists[i]]));
    return (courseId: string): CurriculumLesson[] | undefined => fetched.get(courseId) ?? curricula.get(courseId);
  };

  const live = (action: DraftAction | null) => action?.status === "PENDING" && serverTime(action.expiresAt) > Date.now();

  /** Writes what is queued: one PATCH for a burst of edits, never two at once; the next edit's payload is kept as typed. */
  const flush = useCallback(async (): Promise<void> => {
    writer.cancelTimer();
    while (writer.busy()) {
      if (writer.writing) {
        await writer.writing;
        continue;
      }
      const payload = writer.take();
      const target = writer.draft;
      if (!payload || !target || !live(target)) break;
      setSaving(true);
      const run = AssistantApi.revise<LearningPathDraftPayload>(target.id, { version: target.version, payload })
        .then((saved) => {
          const merged = { ...saved, payload: writer.draft?.payload ?? saved.payload };
          writer.keep(merged);
          setDraft(merged);
          if (saved.sessionId) queryClient.setQueryData(draftKeys.session(saved.sessionId), merged);
        })
        .catch(async (error: unknown) => {
          writer.take();
          const code = toApiError(error)?.code;
          if (code === "CONFLICT" || code === "ACTION_NOT_PENDING" || code === "ACTION_EXPIRED") {
            addToast(t("ws.conflictReload"), "warning");
            await refetchDraft();
          } else addToast(t("ws.editFailed"), "error");
        })
        .finally(() => {
          writer.end();
        });
      writer.begin(run);
      await run;
    }
    setSaving(false);
    setUnwritten(false);
  }, [queryClient, addToast, t, refetchDraft, writer]);
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  /**
   * The screen takes an edit at once; the draft on the server is written once, about 1.5 s after the last edit, so a burst of
   * drags is one write and the learner never sees a version. A first edit with no draft yet creates it straight away.
   */
  const save = async (raw: LearningPathDraftPayload, remember: boolean): Promise<DraftAction | undefined> => {
    const next = fillPhases(raw);
    const current = writer.draft;
    if (current && live(current)) {
      if (remember) setUndoStack((stack) => [...stack.slice(-19), current.payload]);
      const updated = { ...current, payload: next };
      writer.keep(updated);
      setDraft(updated);
      setUnwritten(true);
      writer.queue(next, WRITE_DELAY_MS, () => void flush());
      return updated;
    }
    setCreating(true);
    try {
      const saved = await AssistantApi.createDraft<LearningPathDraftPayload>({ type: draftTypeOf(next), payload: next, sessionId: routeSession ?? turn.sessionId });
      if (remember && draft) setUndoStack((stack) => [...stack.slice(-19), draft.payload]);
      writer.keep(saved);
      setDraft(saved);
      if (saved.sessionId) queryClient.setQueryData(draftKeys.session(saved.sessionId), saved);
      if (!routeSession && saved.sessionId) void navigate(`/learning-paths/workspace/${saved.sessionId}`, { replace: true });
      return saved;
    } catch {
      addToast(t("ws.editFailed"), "error");
      return undefined;
    } finally {
      setCreating(false);
    }
  };

  // closing the page with an edit not written yet: ask first, and write on the way out when the app stays open
  useEffect(() => {
    if (!unwritten) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unwritten]);
  useEffect(() => () => void flushRef.current(), []);

  const edit = async (op: ProposalOperation | ((version: number) => ProposalOperation), remember = true) => {
    if (locked || creating) return;
    const operation = typeof op === "function" ? op(draft?.version ?? 0) : op;
    const lessonsOf = await lessonsFor(coursesNeeded(operation));
    return save(applyOperation(draft?.payload ?? emptyPayload(t("ws.untitled")), operation, lessonsOf), remember);
  };

  const dropAt = async (index: number, item: { courseId: string; lessonId: string; fromDraft: boolean }, phase: string | null) => {
    const base = draft?.payload ?? emptyPayload(t("ws.untitled"));
    const lessonsOf = (courseId: string) => curricula.get(courseId);
    if (item.fromDraft) {
      const from = base.items.findIndex((i) => i.lessonId === item.lessonId);
      const moved = applyOperation(base, { operation: "MOVE_LESSON", lessonId: item.lessonId, orderIndex: from < index ? index - 1 : index, version: 0 }, lessonsOf);
      const settled = placeInPhase(moved, item.lessonId, phase);
      // dropped where it already is: nothing to save
      if (JSON.stringify(settled.items) === JSON.stringify(base.items)) return;
      await save(settled, true);
      return;
    }
    // added and placed in one save, so the draft never holds the lesson at the end first
    const added = applyOperation(base, { operation: "ADD_LESSON", courseId: item.courseId, lessonIds: [item.lessonId], version: 0 }, lessonsOf);
    const placed = applyOperation(added, { operation: "MOVE_LESSON", lessonId: item.lessonId, orderIndex: index, version: 0 }, lessonsOf);
    await save(placeInPhase(placed, item.lessonId, phase), true);
  };

  const applyTemplate = async (path: FeaturedPath) => {
    if (locked || creating) return;
    const ids = path.courses.map((c) => c.id);
    const lessonsOf = await lessonsFor(ids);
    const base = draft?.payload ?? emptyPayload(path.name);
    const have = new Set(base.items.map((i) => i.lessonId));
    const items = [...base.items, ...lessonsOfFeaturedPath(ids, path.items, lessonsOf).filter((i) => !have.has(i.lessonId))];
    await save({ ...base, title: base.items.length ? base.title : path.name, items }, true);
  };

  /** Back to the draft before the last change: this page's own stack, else the newest earlier revision on the server. */
  const undo = async () => {
    if (locked || creating || !draft) return;
    let target: LearningPathDraftPayload | undefined = review?.before ?? undoStack[undoStack.length - 1];
    if (!target) {
      const revisions = await AssistantApi.revisions<LearningPathDraftPayload>(draft.id).catch(() => null);
      const current = JSON.stringify(draft.payload.items);
      target = [...(revisions?.items ?? [])].reverse().find((r) => r.version < draft.version && JSON.stringify(r.payload.items) !== current)?.payload;
    }
    if (!target) return;
    if (await save(target, false)) {
      setUndoStack((stack) => stack.slice(0, -1));
      setReview(null);
    }
  };

  /** Edit mode only: drops the unfinished edit (the path stays as it is) and goes back to the path. */
  const discardChanges = async (): Promise<void> => {
    const target = writer.draft;
    if (!target?.payload.pathId || committing) return;
    const ok = await confirm({ title: t("ws.discard.title"), message: t("ws.discard.text"), confirmText: t("ws.discard.confirm"), cancelText: t("ws.discard.keep"), type: "danger" });
    if (!ok) return;
    writer.take();
    writer.cancelTimer();
    await writer.writing;
    try {
      const latest = writer.draft ?? target;
      if (live(latest)) await AssistantApi.reject<LearningPathDraftPayload>(latest.id, latest.version, "discarded by the learner");
      setUnwritten(false);
      await invalidate();
      void navigate(`/learning-paths?path=${target.payload.pathId}`);
    } catch {
      addToast(t("ws.discard.failed"), "error");
    }
  };

  // ---------------------------------------------------------------- commit
  const editMode = Boolean(draft?.payload.pathId);
  // the draft is kept quietly; what matters to the learner is whether the path itself has changed
  const syncLabel = !editMode ? t("ws.sync.draft") : draft && editedPath.data && !editsPath(draft, editedPath.data) ? t("ws.sync.same") : t("ws.sync.unapplied");
  /** The commit bar is the approval (decision 13); a finished or expired draft is drafted again from the canvas first. */
  const commit = async (): Promise<void> => {
    if (!draft || committing || locked) return;
    setCommitError(null);
    if (editMode && editedPath.data) {
      const kept = new Set(draft.payload.items.map((i) => i.lessonId));
      const finished = (editedPath.data.items ?? []).filter((i) => i.isCompleted && i.lessonId && !kept.has(i.lessonId)).length;
      if (finished) {
        const ok = await confirm({ title: t("ws.commit.removeFinishedTitle", { count: finished }), message: t("ws.commit.removeFinishedText"), confirmText: t("ws.commit.removeFinishedConfirm"), cancelText: t("ws.commit.cancel"), type: "warning" });
        if (!ok) return;
      }
    }
    setCommitting(true);
    try {
      await flush();
      const written = writer.draft;
      const target = (live(written) ? written : null) ?? (await AssistantApi.createDraft<LearningPathDraftPayload>({ type: draftTypeOf(draft.payload), payload: draft.payload, sessionId: draft.sessionId }));
      const done = await AssistantApi.approve<LearningPathDraftPayload>(target.id, target.version);
      setDraft(done);
      if (done.status === "EXECUTED") {
        const pathId = typeof done.result?.learningPathId === "string" ? done.result.learningPathId : null;
        const path = pathId ? await LearningPathApi.getLearningPath(pathId).then((r) => r.data).catch(() => null) : null;
        // learning puts every course the learner does not own into the cart; this only counts them for the toast
        const unpaid = new Set((path?.items ?? []).filter((i) => i.entitled === false).map((i) => i.courseId));
        const previous = new Set((editedPath.data?.items ?? []).map((i) => i.courseId));
        const cart = editMode ? [...unpaid].filter((id) => !previous.has(id)).length : unpaid.size;
        await invalidate();
        void navigate(`/learning-paths?path=${pathId ?? ""}&${editMode ? "updated" : "created"}=1${cart ? `&cart=${cart}` : ""}`);
        return;
      }
      if (done.errorCode === "LEARNING_PATH_ALREADY_ACTIVE" && !editMode) {
        const active = await LearningPathApi.getActiveLearningPath().then((r) => r.data).catch(() => null);
        const replace = await confirm({ title: t("ws.conflict.title", { title: active?.title ?? "" }), message: t("ws.conflict.text"), confirmText: t("ws.conflict.replace"), cancelText: t("ws.conflict.keep"), type: "warning" });
        if (replace) {
          try {
            await LearningPathApi.dropActiveLearningPath();
            setCommitting(false);
            return commit();
          } catch {
            setCommitError("failed");
          }
        }
        return;
      }
      setCommitError("failed");
    } catch (error) {
      const code = toApiError(error)?.code;
      if (code === "ACTION_EXPIRED" || code === "CONFLICT") await draftQuery.refetch();
      else setCommitError("failed");
    } finally {
      setCommitting(false);
    }
  };

  /** The expired draft again from the canvas, as version 1 of a new draft (prices and lessons are checked anew). */
  const refreshExpired = async () => {
    if (!draft) return;
    const fresh = await AssistantApi.createDraft<LearningPathDraftPayload>({ type: draftTypeOf(draft.payload), payload: draft.payload, sessionId: draft.sessionId }).catch(() => null);
    if (fresh) {
      setDraft(fresh);
      if (fresh.sessionId) queryClient.setQueryData(draftKeys.session(fresh.sessionId), fresh);
    } else addToast(t("ws.editFailed"), "error");
  };

  const newSession = () => {
    turn.newSession();
    void navigate("/learning-paths/workspace/new?focus=ai");
  };

  // ---------------------------------------------------------------- render
  if (routeSession && draftQuery.isPending) {
    return (
      <Shell>
        <div className="grid min-h-0 flex-1 grid-cols-[64px_minmax(0,1fr)_420px] max-lg:grid-cols-1" aria-busy="true" aria-label={t("ws.loading")}>
          <div className="bg-surface max-lg:hidden" />
          <div className="p-8"><Skeleton className="h-8 w-[380px]" /><div className="mt-6 grid grid-cols-3 gap-3.5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[300px] rounded-[20px]" />)}</div></div>
          <div className="bg-surface p-4 max-lg:hidden"><Skeleton className="h-full rounded-2xl" /></div>
        </div>
      </Shell>
    );
  }
  if (routeSession && draftQuery.isError) {
    return (
      <Shell>
        <main className="grid flex-1 place-items-center p-8">
          <StateCard
            tone="error"
            icon={<TriangleAlert />}
            title={t("ws.loadFailed")}
            actions={<Link to="/learning-paths" className="tactile inline-flex h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand">{t("ws.back")}</Link>}
          />
        </main>
      </Shell>
    );
  }

  const total = proposal.items.length;
  const minutes = stages.reduce((m, s) => m + s.items.reduce((x, i) => x + i.minutes, 0), 0);
  const weeklyMinutes = plan ? plan.minutesPerDay * Math.max(1, plan.freeDays.length) : 360;
  const weeks = weekPlan(stages, weeklyMinutes);
  const recentAi = new Set(review?.added ?? []);
  const aiFocus = turn.running && runBase ? [...proposal.items].reverse().find((i) => !runBase.has(i.lessonId))?.lessonId ?? null : null;

  return (
    <Shell>
      <div className={cn("relative grid min-h-0 flex-1 overflow-hidden transition-[grid-template-columns] duration-300 motion-reduce:transition-none max-lg:grid-cols-1 max-lg:overflow-auto", folded ? "grid-cols-[64px_minmax(0,1fr)_0px]" : "grid-cols-[64px_minmax(0,1fr)_420px]", "max-lg:content-start")}>
        <nav aria-label={t("ws.rail.templates")} className="z-[6] flex flex-col items-center gap-1 bg-surface py-3 shadow-[1px_0_0_var(--color-line)] max-lg:hidden">
          {([
            ["templates", Layers],
            ["mine", BookOpen],
            ["search", Search],
          ] as const).map(([tab, Icon]) => (
            <RailButton key={tab} label={t(`ws.rail.${tab}`)} active={drawer === tab} onClick={() => setDrawer((d) => (d === tab ? null : tab))}><Icon /></RailButton>
          ))}
          <i className="my-2 h-px w-8 bg-line" />
          <RailButton label={t("ws.rail.undo")} disabled={locked || (!review && !undoStack.length)} onClick={() => void undo()}><Undo2 /></RailButton>
        </nav>

        <LibraryDrawer
          open={drawer != null}
          tab={drawer ?? "templates"}
          locked={locked}
          inDraft={new Set(proposal.items.map((i) => i.lessonId))}
          onClose={() => setDrawer(null)}
          onTab={setDrawer}
          onAddCourse={(courseId) => void edit((version) => ({ operation: "ADD_COURSE", courseId, version }))}
          onAddLessons={(courseId, lessonIds) => void edit((version) => ({ operation: "ADD_LESSON", courseId, lessonIds, version }))}
          onUseTemplate={(path) => void applyTemplate(path)}
        />
        {drawer ? <div className="absolute inset-0 left-16 z-[4] bg-ink/10 max-lg:hidden" onClick={() => setDrawer(null)} aria-hidden /> : null}

        <main className="flex min-h-0 min-w-0 flex-col bg-canvas max-lg:min-h-full">
          <div className={cn("min-h-0 flex-1 overflow-auto bg-[radial-gradient(color-mix(in_srgb,var(--color-brand)_14%,transparent)_1.2px,transparent_1.5px)] bg-[length:26px_26px] [background-attachment:local] max-lg:flex-none max-lg:overflow-visible")}>
            <div className="px-7 pb-8 pt-6 max-sm:px-4">
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  {renaming ? (
                    <input
                      ref={focusOnMount}
                      defaultValue={proposal.title}
                      aria-label={t("ws.rename")}
                      onBlur={(e) => {
                        setRenaming(false);
                        const title = e.target.value.trim();
                        if (title && title !== proposal.title) void edit((version) => ({ operation: "UPDATE_METADATA", title, description: proposal.description ?? "", version }), false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                        if (e.key === "Escape") setRenaming(false);
                      }}
                      className="w-full rounded-xl border-line-strong bg-surface px-2 py-1 text-[26px] font-extrabold"
                    />
                  ) : (
                    <h1 className="flex items-center gap-2 text-[26px] font-extrabold leading-tight tracking-[-.02em]">
                      <span className="truncate">{proposal.title || t("ws.untitled")}</span>
                      <button type="button" onClick={() => setRenaming(true)} aria-label={t("ws.rename")} className="grid size-8 place-items-center rounded-lg text-fg-subtle hover:bg-soft [&_svg]:size-4"><Pencil /></button>
                    </h1>
                  )}
                  <p className="mt-1 text-[13px] font-semibold text-fg-muted">{total ? proposal.description : t("ws.emptyHint")}</p>
                  {total ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2 [&>span]:inline-flex [&>span]:h-8 [&>span]:items-center [&>span]:gap-1.5 [&>span]:rounded-[11px] [&>span]:bg-surface [&>span]:px-3 [&>span]:text-[12.5px] [&>span]:font-extrabold [&_svg]:size-3.5 [&_svg]:text-brand">
                      <span><Layers />{t("ws.kpis.lessons", { lessons: total, stages: phases?.length ?? stages.length })}</span>
                      <span><Clock />{t("ws.kpis.hours", { hours: Math.max(1, Math.round(minutes / 60)) })}</span>
                      <span><Target />{t("ws.kpis.weeks", { weeks: weeks.length })}</span>
                      {toBuy.length ? <span><ShoppingCart />{t("ws.kpis.buy", { count: toBuy.length })}</span> : null}
                      <em className={cn("inline-flex items-center gap-1.5 text-xs font-bold not-italic [&_svg]:size-3.5", locked ? "text-brand [&_svg]:animate-spin" : "text-[#15803d] [&_svg]:!text-[#15803d]")}>
                        {locked ? <Loader /> : saving ? <Loader /> : <CircleCheck />}
                        {locked ? t("ws.sync.ai") : saving ? t("ws.sync.saving") : syncLabel}
                      </em>
                      {editMode ? (
                        <button type="button" onClick={() => void discardChanges()} disabled={committing || locked} className="h-8 rounded-lg px-2 text-xs font-bold text-fg-muted underline-offset-2 hover:text-fg hover:underline disabled:opacity-50">{t("ws.discard.button")}</button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {total && !phases ? (
                  <span role="group" className="flex gap-1 rounded-xl bg-surface p-1 shadow-[0_0_0_1px_var(--color-line)]">
                    {(["canvas", "list"] as const).map((v) => (
                      <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-extrabold text-fg-muted [&_svg]:size-3.5", view === v && "bg-ink text-white")}>
                        {v === "canvas" ? <LayoutGrid /> : <List />}{t(`ws.view.${v}`)}
                      </button>
                    ))}
                  </span>
                ) : null}
              </div>

              {locked ? (
                <div className="sticky top-0 z-[3] mt-3.5 flex items-center gap-2.5 rounded-[14px] bg-brand-subtle px-3.5 py-2.5 text-[12.5px] font-bold text-brand [&>svg]:size-4 [&>svg]:animate-spin">
                  <Loader />{t("ws.lock")}<span className="flex-1" /><Button variant="ghost" size="sm" onClick={turn.stop} className="-my-1 text-brand">{t("ws.stopAi")}</Button>
                </div>
              ) : review ? (
                <div className="sticky top-0 z-[3] mt-3.5 flex items-center gap-2.5 rounded-[14px] bg-ink px-3.5 py-2.5 text-[12.5px] font-bold text-white [&>svg]:size-4 [&>svg]:text-pop">
                  <Sparkles />
                  {review.added.length ? t("ws.review", { count: review.added.length, minutes: stages.flatMap((s) => s.items).filter((i) => recentAi.has(i.lessonId)).reduce((m, i) => m + i.minutes, 0) }) : t("ws.reviewChanged", { version: proposal.version })}
                  <span className="flex-1" />
                  <button type="button" onClick={() => void undo()} className="h-8 rounded-[10px] px-3 font-extrabold text-white/80 hover:bg-white/10">{t("ws.undo")}</button>
                  <button type="button" onClick={() => setReview(null)} className="inline-flex h-8 items-center gap-1 rounded-[10px] bg-pop px-3 font-extrabold text-on-pop [&_svg]:size-3.5"><Check />{t("ws.keep")}</button>
                </div>
              ) : expired ? (
                <div role="status" className="sticky top-0 z-[3] mt-3.5 flex items-center gap-2.5 rounded-[14px] bg-warn-subtle px-3.5 py-2.5 text-[12.5px] font-bold shadow-[inset_0_0_0_1px_var(--color-warn)] [&>svg]:size-4 [&>svg]:text-warn-strong">
                  <Clock />
                  <span className="flex-1"><b className="block font-extrabold">{t("ws.commit.expiredTitle")}</b><span className="font-semibold text-fg-muted">{t("ws.commit.expiredText")}</span></span>
                  <button type="button" onClick={() => void refreshExpired()} className="h-8 rounded-[10px] bg-ink px-3 font-extrabold text-white">{t("ws.commit.refresh")}</button>
                </div>
              ) : null}

              <div className="mt-5">
                {(total && phases) || buildPending ? (
                  <PhaseList
                    phases={phases ?? []}
                    locked={locked || creating}
                    recentAi={recentAi}
                    marked={draftMark?.keys ?? null}
                    pending={buildPending}
                    onRemove={(lessonId) => void edit((version) => ({ operation: "REMOVE_LESSON", lessonIds: [lessonId], version }))}
                    onDropAt={(index, payload, phase) => void dropAt(index, payload, phase)}
                    onAsk={(title) => { setFolded(false); setCopilotSheet(true); setPrefill({ id: Date.now(), text: `${title}: ` }); }}
                    onRename={(start, name) => draft && void save(applyPhaseOperation(draft.payload, { operation: "RENAME_PHASE", start, name }), true)}
                    onSplit={(at) => draft && void save(applyPhaseOperation(draft.payload, { operation: "SPLIT_PHASE", at, name: t("phaseEdit.newName", { n: (phases ?? []).filter((p) => p.start < at).length + 1 }) }), true)}
                    onMergeUp={(start) => draft && void save(applyPhaseOperation(draft.payload, { operation: "MERGE_PHASE_UP", start }), true)}
                  />
                ) : total ? (
                  <>
                    <div className="mb-3 flex items-center gap-3 rounded-lg bg-surface px-4 py-3 shadow-sm">
                      <Layers aria-hidden className="size-4 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1 text-sm font-semibold text-fg-muted">{t("phaseEdit.groupHint")}</span>
                      <Button variant="soft" size="sm" disabled={locked || creating || !draft} onClick={() => draft && void save(phasesFromCourses(draft.payload, (id) => courseTitles.get(id) ?? ""), true)}>
                        {t("phaseEdit.group")}
                      </Button>
                    </div>
                  <DraftCanvas
                    stages={stages}
                    view={view}
                    locked={locked}
                    covers={covers.data ?? new Map()}
                    owned={owned}
                    prices={prices}
                    recentAi={recentAi}
                    aiFocus={aiFocus}
                    onRemove={(lessonId) => void edit((version) => ({ operation: "REMOVE_LESSON", lessonIds: [lessonId], version }))}
                    onDropAt={(index, payload, phase) => void dropAt(index, payload, phase)}
                    onAddFromCourse={() => setDrawer("mine")}
                    onAsk={(title) => { setFolded(false); setCopilotSheet(true); setPrefill({ id: Date.now(), text: `${title}: ` }); }}
                  />
                  </>
                ) : (
                  <StartScreen templates={featured.data ?? []} onAi={() => { setFolded(false); setPrefill({ id: Date.now(), text: "" }); }} onTemplates={() => setDrawer("templates")} onManual={() => setDrawer("mine")} onUseTemplate={(p) => void applyTemplate(p)} />
                )}
              </div>
            </div>
          </div>

          {total ? (
            <div data-pinned-bar className="flex flex-wrap items-center gap-x-4 gap-y-2.5 bg-surface px-7 py-3 shadow-[inset_0_1px_0_var(--color-line)] max-lg:sticky max-lg:bottom-(--bottom-offset) max-lg:z-sticky max-lg:flex-wrap max-sm:px-4">
              <span className="flex shrink-0 items-center gap-2 text-[12.5px] font-extrabold max-sm:hidden [&_svg]:size-4 [&_svg]:text-brand">
                <CalendarDays />{t("ws.weeksTitle")}<small className="font-bold text-fg-subtle">{t("ws.weeksHint", { hours: Math.round(weeklyMinutes / 60) })}</small>
              </span>
              <div className="flex min-w-64 flex-1 gap-2 overflow-hidden max-lg:basis-full max-lg:overflow-x-auto max-lg:[scrollbar-width:none] max-sm:hidden">
                {weeks.slice(0, 6).map((w, i) => (
                  <div key={i} className="min-w-0 flex-1 rounded-xl bg-canvas px-2.5 py-2 max-lg:min-w-28">
                    <b className="block text-[11.5px] font-extrabold">{t("ws.week", { n: i + 1 })}</b>
                    <span className="my-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full">{w.map((seg, k) => <i key={k} style={{ flex: seg.minutes, background: TINTS[seg.stage % TINTS.length] }} />)}</span>
                    <small className="block truncate text-[11px] font-semibold text-fg-subtle">{[...new Set(w.map((seg) => stages[seg.stage]?.courseTitle))].join(" → ")}</small>
                  </div>
                ))}
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-3.5 rounded-[20px] bg-ink py-2.5 pl-4 pr-2.5 text-white max-lg:w-full max-lg:justify-between">
                <span className="text-xs font-semibold text-white/75">
                  <b className="block text-[15px] font-extrabold text-white max-sm:hidden">{editMode ? t("ws.commit.update") : t("ws.commit.create")}</b>
                  {emptyPhases.length ? t("ws.commit.unfinished", { count: emptyPhases.length }) : editMode ? t("ws.commit.updateMeta") : toBuy.length ? t("ws.commit.createMeta", { count: toBuy.length, amount: formatVnd(amount) }) : t("ws.commit.createOwned")}
                </span>
                <button type="button" onClick={() => void commit()} disabled={committing || locked || creating || expired || emptyPhases.length > 0} className="tactile inline-flex h-11 items-center gap-2 rounded-md bg-pop px-4 text-base font-extrabold text-on-pop disabled:opacity-60 [--depth:var(--color-pop-depth)] [&_svg]:size-4">
                  {committing ? <Loader className="animate-spin" /> : <Check />}
                  {committing ? t("ws.commit.saving") : editMode ? t("ws.commit.update") : t("ws.commit.create")}
                </button>
              </div>
              {commitError ? (
                <div role="alert" className="flex w-full items-center gap-2.5 rounded-[14px] bg-bad-subtle px-3.5 py-2.5 text-[12.5px] font-semibold text-bad-strong">
                  <TriangleAlert className="size-4 shrink-0" />
                  <span className="flex-1"><b className="block font-extrabold">{t("ws.commit.failedTitle")}</b>{t("ws.commit.failedText")}</span>
                  <button type="button" onClick={() => void commit()} className="inline-flex h-8 items-center rounded-[10px] bg-bad-strong px-3 text-xs font-extrabold text-white">{t("ws.commit.retry")}</button>
                </div>
              ) : null}
            </div>
          ) : null}
        </main>

        <div className={cn("min-h-0 overflow-hidden py-2 pr-2", folded && "invisible", !wide && "hidden")}>
          <div className="h-full overflow-hidden rounded-xl shadow-md ring-1 ring-line">
            <AgentChat
              turn={chatTurn}
              placement="learning_path"
              pageName={draft?.payload.title || t("ws.title")}
              quickAsks={quickAsksFor("learning_path")}
              dismiss="collapse"
              onClose={() => setFolded(true)}
              onPickSession={(id) => navigate(`/learning-paths/workspace/${id}`)}
              onNewSession={newSession}
              prefill={prefill}
              autoFocus={params.get("focus") === "ai"}
            />
          </div>
        </div>

        {!wide ? (
          <>
            <AssistantFab open={copilotSheet} haspopup onClick={() => setCopilotSheet(true)} className="max-md:hidden" />
            <BottomSheet open={copilotSheet} onClose={() => setCopilotSheet(false)} label={t("copilot.title")}>
              <div className="flex h-full flex-col">
                <AgentChat
                  turn={chatTurn}
                  placement="learning_path"
                  pageName={draft?.payload.title || t("ws.title")}
                  quickAsks={quickAsksFor("learning_path")}
                  dismiss="close"
                  onClose={() => setCopilotSheet(false)}
                  onPickSession={(id) => navigate(`/learning-paths/workspace/${id}`)}
                  onNewSession={newSession}
                  prefill={prefill}
                  autoFocus
                />
              </div>
            </BottomSheet>
          </>
        ) : null}
        {folded && wide ? <AssistantFab open={false} onClick={() => setFolded(false)} /> : null}
      </div>
      <SearchParamsCleanup params={params} setParams={setParams} />
    </Shell>
  );
}

const focusOnMount = (el: HTMLInputElement | null) => el?.focus();

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[100dvh] flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      {children}
    </div>
  );
}

/** ?lib= and ?focus= are one-shot: they leave the URL once read, so a reload does not reopen the drawer. */
function SearchParamsCleanup({ params, setParams }: { params: URLSearchParams; setParams: ReturnType<typeof useSearchParams>[1] }) {
  useEffect(() => {
    if (params.has("lib") || params.has("focus")) {
      const timer = window.setTimeout(() => setParams({}, { replace: true }), 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [params, setParams]);
  return null;
}

function RailButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={onClick} className={cn("grid size-11 place-items-center rounded-[13px] text-fg-muted hover:bg-soft disabled:opacity-40 [&_svg]:size-[19px]", active && "bg-brand-subtle text-brand hover:bg-brand-subtle")}>
      {children}
    </button>
  );
}

/** New session, no lessons: three ways in, all on the same draft, and the templates. */
function StartScreen({ templates, onAi, onTemplates, onManual, onUseTemplate }: { templates: FeaturedPath[]; onAi: () => void; onTemplates: () => void; onManual: () => void; onUseTemplate: (p: FeaturedPath) => void }) {
  const { t } = useTranslation("paths");
  const ways = [
    { key: "ai", icon: Sparkles, hint: t("ws.start.aiHint"), onClick: onAi },
    { key: "template", icon: Layers, hint: t("ws.start.templateHint", { count: templates.length }), onClick: onTemplates },
    { key: "manual", icon: BookOpen, hint: t("ws.start.manualHint"), onClick: onManual },
  ] as const;
  return (
    <div className="mx-auto max-w-[860px] py-6 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-[18px] bg-brand-subtle text-brand [&_svg]:size-6"><Layers /></span>
      <h2 className="mt-3 text-[26px] font-extrabold">{t("ws.start.title")}</h2>
      <p className="mt-1.5 text-sm font-semibold text-fg-muted">{t("ws.start.text")}</p>
      <div className="mt-6 grid grid-cols-3 gap-3 text-left max-md:grid-cols-1">
        {ways.map(({ key, icon: Icon, hint, onClick }) => (
          <button key={key} type="button" onClick={onClick} className={cn("flex flex-col gap-1.5 rounded-[20px] bg-surface p-4 shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:shadow-[inset_0_0_0_1.5px_var(--color-brand)]", key === "ai" && "bg-brand-subtle shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--color-brand)_40%,transparent)]")}>
            <span className="grid size-9 place-items-center rounded-[11px] bg-surface text-brand shadow-[0_0_0_1px_var(--color-line)] [&_svg]:size-[17px]"><Icon /></span>
            <b className="mt-1 text-[14.5px] font-extrabold">{t(`ways.${key}.title`)}</b>
            <span className="text-[12.5px] font-semibold leading-relaxed text-fg-muted">{t(`ways.${key}.text`)}</span>
            <em className="mt-1 text-xs font-extrabold not-italic text-brand">{hint}</em>
          </button>
        ))}
      </div>
      {templates.length ? (
        <>
          <small className="mt-7 block text-left text-[11px] font-extrabold tracking-[.08em] text-fg-subtle">{t("ws.start.templates")}</small>
          <div className="mt-2.5 grid grid-cols-3 gap-2.5 text-left max-md:grid-cols-1">
            {templates.map((p) => (
              <button key={p.id} type="button" onClick={() => onUseTemplate(p)} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-2.5 rounded-[14px] bg-surface p-2.5 shadow-[inset_0_0_0_1px_var(--color-line)] hover:shadow-[inset_0_0_0_1.5px_var(--color-brand)]">
                {p.courses[0]?.thumbnailUrl ? <img src={p.courses[0].thumbnailUrl} alt="" className="aspect-video w-16 rounded-lg object-cover" /> : <span className="aspect-video w-16 rounded-lg bg-soft" />}
                <span className="min-w-0"><b className="block truncate text-[13.5px] font-extrabold">{p.name}</b><small className="text-[11.5px] font-semibold text-fg-subtle">{t("empty.templateMeta", { courses: p.courses.length, months: p.estimatedMonths, hours: p.hoursPerWeek })}</small></span>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

const EMPTY_PAYLOAD: LearningPathDraftPayload = { title: "", description: null, items: [] };

/** A first manual change in a workspace with no draft yet starts from this. */
const emptyPayload = (title: string): LearningPathDraftPayload => ({ title, description: null, items: [] });

/** No draft yet: the start screen. */
const EMPTY: LearningPathProposalResponse = {
  proposalId: "", sessionId: "", version: 0, title: "", description: "", courseIds: [], candidateCourseIds: [], status: "PROPOSED", items: [],
};

/** Lessons laid into weeks at the weekly minutes, in path order; each week's segments by stage. */
function weekPlan(stages: ReturnType<typeof draftStages>, weeklyMinutes: number) {
  const weeks: { stage: number; minutes: number }[][] = [[]];
  let left = weeklyMinutes;
  stages.forEach((stage, index) => {
    for (const item of stage.items) {
      let need = item.minutes;
      while (need > 0) {
        const take = Math.min(need, left);
        const week = weeks[weeks.length - 1];
        const last = week[week.length - 1];
        if (last && last.stage === index) last.minutes += take;
        else week.push({ stage: index, minutes: take });
        need -= take;
        left -= take;
        if (left <= 0) {
          weeks.push([]);
          left = weeklyMinutes;
        }
      }
    }
  });
  return weeks.filter((w) => w.length);
}

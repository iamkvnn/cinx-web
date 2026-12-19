import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ArrowRight, BookOpen, ChevronDown, Layers, Pencil, RefreshCw, Sparkles, TriangleAlert, Trash, Route as RouteIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentPage } from "@/features/assistant";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { useCurrentUser } from "@/features/profile/api/queries";
import { useQuery } from "@tanstack/react-query";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useCollapsedTitle } from "@/shared/ui/use-collapsing-title";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import type { AgentSessionSummary } from "@/shared/types";
import { NextCard, PathDetail, SceneHeader } from "../components/PathDetail";
import { splitTitle } from "../lib/split-title";
import { PathPanel, type CreateWay } from "../components/PathPanel";
import { PathLessons } from "../components/PathLessons";
import {
  relativeWhen,
  resolveSelection,
  phasesOf,
  stagesOf,
  useCourseCovers,
  useFeaturedPaths,
  useInvalidatePaths,
  usePath,
  usePaths,
  weekOf,
  shortDate,
  type Selection,
  type StageLesson,
} from "../lib/paths-data";
import { useWeekPlan } from "@/features/my-learning/lib/my-learning-data";
import { PathScene } from "../scene/PathScene";
import { daysLeft, editsPath, useEditDrafts, usePathDrafts, useSessionDraft, type DraftAction } from "../workspace/assistant-draft";
import { useCurricula } from "../workspace/workspace-data";

const FOLD_KEY = "cinx.paths.panelFolded";

function storedFold() {
  try {
    return localStorage.getItem(FOLD_KEY) === "1";
  } catch {
    return false;
  }
}

/** /learning-paths (ui-spec-paths.md, preview WLE, D65–D69): a flush panel of paths, the selected one as a road. */
export function LearningPathsPage() {
  const { t, i18n } = useTranslation("paths");
  usePageTitle(t("pageTitle"));
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const invalidate = useInvalidatePaths();
  const avatarUrl = useCurrentUser().data?.avatarUrl ?? null;
  // the page scrolls inside <main>, not the window, so the nav's collapsed title follows this scroller
  const scroller = useRef<HTMLElement>(null);
  const pageTitle = t("pageTitle");
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const { set } = useCollapsedTitle.getState();
    const onScroll = () => set(el.scrollTop > 120 ? pageTitle : null);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (useCollapsedTitle.getState().title === pageTitle) set(null);
    };
  }, [pageTitle]);
  const plan = useWeekPlan().data;

  const paths = usePaths();
  const drafts = usePathDrafts();
  const edits = useEditDrafts();
  const [folded, setFolded] = useState(storedFold);
  const [sheetOpen, setSheetOpen] = useState(false);
  const toggleFold = () =>
    setFolded((value) => {
      try {
        localStorage.setItem(FOLD_KEY, value ? "0" : "1");
      } catch {
        // storage blocked: the choice lasts for this page view
      }
      return !value;
    });

  const allPaths = paths.data ?? [];
  const allDrafts = drafts.data ?? [];
  const selection: Selection = paths.isSuccess ? resolveSelection(params, allPaths, allDrafts) : null;
  const covers = useCourseCovers([
    ...allPaths.flatMap((p) => (p.items ?? []).map((i) => i.courseId).filter(Boolean) as string[]),
    ...allDrafts.flatMap((d) => d.proposal.courseIds),
  ]);

  // "Đã tạo" / "Đã cập nhật" once after a commit; the flag leaves the URL so a reload does not repeat it
  const [justCreated] = useState(() => params.get("created") === "1");
  useEffect(() => {
    const created = params.get("created") === "1";
    const updated = params.get("updated") === "1";
    if (!created && !updated) return;
    const cart = Number(params.get("cart") ?? 0);
    // the toast waits for the timer, which a Strict Mode re-run clears, so it shows once
    const timer = window.setTimeout(() => {
      if (created) addToast(cart ? t("toast.createdPending", { count: cart }) : t("toast.created"), "success");
      else addToast(cart ? t("toast.updatedCart", { count: cart }) : t("toast.updated"), "success");
      const next = new URLSearchParams(params);
      next.delete("created");
      next.delete("updated");
      next.delete("cart");
      setParams(next, { replace: true, preventScrollReset: true });
    }, 0);
    return () => window.clearTimeout(timer);
    // once per commit landing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (next: Exclude<Selection, null>) => setParams(next.kind === "path" ? { path: next.id } : { draft: next.id }, { preventScrollReset: true });
  const create = (way: CreateWay) => navigate(`/learning-paths/new?start=${way}`);
  const play = (lesson: StageLesson) => navigate(`/learning/${lesson.courseId}?lessonId=${encodeURIComponent(lesson.lessonId)}`);

  const pathQuery = usePath(selection?.kind === "path" ? selection.id : null);
  const current = allPaths.find((p) => p.status === "ACTIVE");
  const week = current ? weekOf(current, plan) : null;
  const finish = plan?.source === "PATH" && plan.finishDate ? shortDate(new Date(`${plan.finishDate}T00:00:00`), i18n.language) : null;
  const currentMeta = week && finish ? t("panel.row.active", { ...week, date: finish }) : null;

  // an id that is not the caller's (or no longer exists) falls back to the default selection
  useEffect(() => {
    if (selection?.kind === "path" && pathQuery.isSuccess && pathQuery.data === null) {
      addToast(t("toast.notFound"), "warning");
      setParams({}, { replace: true, preventScrollReset: true });
    }
  }, [selection?.kind, pathQuery.isSuccess, pathQuery.data, addToast, t, setParams]);

  const drop = async () => {
    const path = pathQuery.data;
    if (!path?.id) return;
    const ok = await confirm({ title: t("drop.title", { title: path.title }), message: t("drop.message"), confirmText: t("drop.confirm"), cancelText: t("drop.keep"), type: "danger" });
    if (!ok) return;
    try {
      await LearningPathApi.dropActiveLearningPath();
      await invalidate();
      setParams({ path: path.id });
    } catch {
      addToast(t("drop.failed"), "error");
    }
  };

  const discardEdit = async (edit: DraftAction) => {
    const ok = await confirm({ title: t("leftover.discardTitle"), message: t("leftover.discardText"), confirmText: t("leftover.discardConfirm"), cancelText: t("leftover.discardKeep"), type: "danger" });
    if (!ok) return;
    try {
      await AssistantApi.reject(edit.id, edit.version);
      await invalidate();
    } catch {
      addToast(t("leftover.discardFailed"), "error");
    }
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/learning-paths?path=${pathQuery.data?.id ?? ""}`);
      addToast(t("header.linkCopied"), "success");
    } catch {
      // clipboard blocked: nothing to copy into
    }
  };

  const loading = paths.isPending || drafts.isPending;
  let main;
  if (paths.isError) {
    main = <ErrorScene onRetry={() => void paths.refetch()} />;
  } else if (loading || (selection?.kind === "path" && pathQuery.isPending)) {
    main = <LoadingScene />;
  } else if (!selection) {
    main = <EmptyView onCreate={create} />;
  } else if (selection.kind === "draft") {
    main = <DraftView key={selection.id} sessionId={selection.id} summary={allDrafts.find((d) => d.id === selection.id)} onDeleted={() => setParams({})} />;
  } else if (pathQuery.isError) {
    main = <ErrorScene onRetry={() => void pathQuery.refetch()} />;
  } else if (pathQuery.data) {
    const path = pathQuery.data;
    const edit = path.id ? edits.data?.get(path.id) : undefined;
    const unfinished = edit && editsPath(edit, path) ? edit : null;
    const resume = () => navigate(`/learning-paths/workspace/${unfinished!.sessionId}`);
    main = (
      <PathDetail
        path={path}
        justCreated={justCreated}
        avatarUrl={avatarUrl}
        onPlay={play}
        onEdit={() => navigate(`/learning-paths/new?start=edit&path=${path.id}`)}
        leftover={unfinished ? { days: daysLeft(unfinished.expiresAt), onResume: resume, onDiscard: () => void discardEdit(unfinished) } : null}
        onRebuild={() => navigate(`/learning-paths/new?start=copy&path=${path.id}`)}
        onDrop={() => void drop()}
        onShare={() => void share()}
      />
    );
  } else {
    main = <LoadingScene />;
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <AgentPage placement="learning_path" pageName={t("assistant:pages.learningPaths")} />
      <div className={cn("grid min-h-0 flex-1 transition-[grid-template-columns] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none max-md:grid-cols-1", folded ? "grid-cols-[84px_minmax(0,1fr)]" : "grid-cols-[312px_minmax(0,1fr)]")}>
        <div className="flex min-h-0 max-md:hidden">
          <PathPanel
            paths={allPaths}
            drafts={allDrafts}
            covers={covers.data ?? new Map()}
            selected={selection}
            folded={folded}
            loading={loading}
            currentMeta={currentMeta}
            onSelect={select}
            onFold={toggleFold}
            onCreate={create}
          />
        </div>
        <main ref={scroller} className="min-w-0 overflow-auto" aria-busy={loading || undefined}>
          {/* narrow screens: the panel becomes a sheet above the scene */}
          <details className="group/sheet border-b border-line bg-surface md:hidden" onToggle={(e) => setSheetOpen(e.currentTarget.open)}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-extrabold">
              {t("panel.title")}
              <ChevronDown aria-hidden className="size-4 text-fg-subtle transition-transform duration-fast group-open/sheet:rotate-180" />
            </summary>
            {/* the list exists only while open; closed, its buttons still had boxes under the scene */}
            {sheetOpen ? <div className="flex max-h-[60vh]">
              <PathPanel
                paths={allPaths}
                drafts={allDrafts}
                covers={covers.data ?? new Map()}
                selected={selection}
                folded={false}
                loading={loading}
                currentMeta={currentMeta}
                onSelect={select}
                onFold={() => undefined}
                onCreate={create}
              />
            </div> : null}
          </details>
          {main}
        </main>
      </div>
    </div>
  );
}

function LoadingScene() {
  const { t } = useTranslation("paths");
  return (
    <>
      <PathScene mode="loading" stages={[]} doneLessons={0} finishLabel="" label={t("panel.loading")}>
        <div className="absolute left-8 top-[26px] flex flex-col gap-3">
          <Skeleton className="h-3 w-[140px] opacity-20" />
          <Skeleton className="h-[34px] w-[420px] max-w-[70vw] opacity-20" />
          <Skeleton className="h-3.5 w-[300px] opacity-20" />
        </div>
      </PathScene>
      <div className="grid gap-5 px-8 pb-12 pt-6 max-sm:px-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-[420px] rounded-3xl" />
        <div className="flex flex-col gap-4"><Skeleton className="h-[170px] rounded-[22px]" /><Skeleton className="h-[160px] rounded-[22px]" /></div>
      </div>
    </>
  );
}

function ErrorScene({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("paths");
  return (
    <div className="pscene--error relative">
      <PathScene mode="empty" stages={[]} doneLessons={0} finishLabel="" label={t("error.title")}>
        <div role="alert" className="pscene-error">
          <span className="grid size-[52px] place-items-center rounded-2xl bg-bad-subtle text-bad [&_svg]:size-[22px]"><TriangleAlert /></span>
          <b className="mt-1.5 text-lg font-extrabold">{t("error.title")}</b>
          <span className="text-[13.5px] font-semibold leading-normal text-fg-muted">{t("error.text")}</span>
          <button type="button" onClick={onRetry} className="pscene-pop mt-2 px-5 text-sm"><RefreshCw />{t("error.retry")}</button>
        </div>
      </PathScene>
    </div>
  );
}

/** No path and no draft: an empty road to "Đích của bạn", the three ways in, then the templates. */
function EmptyView({ onCreate }: { onCreate: (way: CreateWay) => void }) {
  const { t } = useTranslation("paths");
  const navigate = useNavigate();
  const featured = useFeaturedPaths();
  return (
    <>
      <PathScene mode="empty" stages={[]} doneLessons={0} finishLabel={t("empty.finish")} label={t("empty.title")}>
        <SceneHeader eyebrow={t("eyebrow.empty")} icon={<RouteIcon />} title={[t("empty.title"), t("empty.titleAccent")]} goal={t("empty.text")} />
        <div className="pscene-ways">
          {([
            ["ai", Sparkles],
            ["template", Layers],
            ["manual", BookOpen],
          ] as const).map(([way, Icon], i) => (
            <button key={way} type="button" onClick={() => onCreate(way)} className={cn("pscene-way", way === "ai" && "pscene-way--ai")} style={{ animationDelay: `${i * 0.08}s` }}>
              <span className="pscene-way__icon"><Icon /></span>
              <b>{t(`ways.${way}.title`)}</b>
              <span>{t(`ways.${way}.text`)}</span>
            </button>
          ))}
        </div>
      </PathScene>
      {featured.data?.length ? (
        <div className="px-8 pb-12 pt-6 max-sm:px-4">
          <section className="rounded-3xl bg-surface px-5 pb-4 pt-2 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
            <h2 className="mb-1 mt-3 flex items-center gap-2.5 text-[17px] font-extrabold leading-normal">
              {t("empty.templates")}
              <small className="text-[12.5px] font-bold text-fg-subtle">{t("empty.templatesHint")}</small>
            </h2>
            <div className="mt-3.5 grid grid-cols-3 gap-3 max-lg:grid-cols-1">
              {featured.data.map((path) => (
                <button
                  key={path.id}
                  type="button"
                  onClick={() => navigate(`/learning-paths/new?start=template&template=${path.id}`)}
                  className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-3 rounded-[18px] p-3 text-left shadow-[inset_0_0_0_1px_var(--color-line)] hover:shadow-[inset_0_0_0_1.5px_var(--color-brand)]"
                >
                  {path.courses[0]?.thumbnailUrl ? <img src={path.courses[0].thumbnailUrl} alt="" className="aspect-[16/10] w-[88px] rounded-[11px] object-cover" /> : <span className="aspect-[16/10] w-[88px] rounded-[11px] bg-soft" />}
                  <span className="min-w-0">
                    <b className="block truncate text-[14.5px] font-extrabold">{path.name}</b>
                    <small className="text-xs font-semibold text-fg-subtle">{t("empty.templateMeta", { courses: path.courses.length, months: path.estimatedMonths, hours: path.hoursPerWeek })}</small>
                  </span>
                  <em className="col-span-2 inline-flex items-center gap-1 text-[13px] font-extrabold not-italic text-brand [&_svg]:size-3.5">{t("empty.useTemplate")}<ArrowRight /></em>
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

/** A draft not created yet: the same road as a blueprint, with "Mở workspace" and "Xoá nháp". */
function DraftView({ sessionId, summary, onDeleted }: { sessionId: string; summary: AgentSessionSummary | undefined; onDeleted: () => void }) {
  const { t, i18n } = useTranslation("paths");
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const invalidate = useInvalidatePaths();
  const draftQuery = useSessionDraft(sessionId);
  const draft = draftQuery.data ?? null;
  const turns = useQuery({
    queryKey: ["assistant", "session-turns", sessionId],
    queryFn: async ({ signal }) => (await AssistantApi.sessionTurns(sessionId, { signal })).turns,
    retry: false,
  });
  const items = draft?.payload.items ?? [];
  const covers = useCourseCovers(items.map((i) => i.courseId));
  const curricula = useCurricula(items.map((i) => i.courseId));
  const pathItems = useMemo(
    () =>
      items.map((item, index) => ({
        courseId: item.courseId,
        lessonId: item.lessonId,
        orderIndex: index,
        phase: item.phase ?? null,
        courseTitle: covers.data?.get(item.courseId)?.title,
        lessonTitle: curricula.get(item.courseId)?.find((l) => l.lessonId === item.lessonId)?.title,
        entitled: true,
      })),
    [items, covers.data, curricula],
  );
  const stages = useMemo(() => stagesOf(pathItems, t("timeline.untitled")), [pathItems, t]);
  const phases = useMemo(() => phasesOf(pathItems), [pathItems]);
  const withCovers = stages.map((s) => ({ ...s, cover: covers.data?.get(s.courseId)?.cover ?? null }));

  if (draftQuery.isPending) return <LoadingScene />;
  if (draftQuery.isError || !draft) return <ErrorScene onRetry={() => void draftQuery.refetch()} />;

  // a draft is a pending action: deleting it rejects it, and the session's chat stays in the assistant history
  const remove = async () => {
    const ok = await confirm({ title: t("deleteDraft.title"), message: t("deleteDraft.message"), confirmText: t("deleteDraft.confirm"), cancelText: t("deleteDraft.keep"), type: "danger" });
    if (!ok) return;
    try {
      await AssistantApi.reject(draft.id, draft.version, "deleted by the learner");
      await invalidate();
      onDeleted();
    } catch (error) {
      addToast(toApiError(error)?.status === 409 ? t("deleteDraft.busy") : t("deleteDraft.failed"), "error");
    }
  };

  const ai = summary?.source === "AI";
  const title = draft.payload.title || t("ws.untitled");
  const when = relativeWhen(draft.createdAt, t, i18n.language);
  const lessons = stages.reduce((n, s) => n + s.lessons.length, 0);
  const courses = new Set(stages.map((s) => s.courseId)).size;
  const lastTurn = [...(turns.data ?? [])].reverse().find((turn) => turn.answer);
  const lastAi = lastTurn?.answer ? { text: lastTurn.answer } : undefined;
  const lastUser = lastTurn ? { text: lastTurn.message } : undefined;
  const open = () => navigate(`/learning-paths/workspace/${sessionId}`);

  return (
    <>
      <PathScene
        mode="draft"
        label={title}
        stages={withCovers.map((s) => ({ name: s.courseTitle, cover: s.cover, total: s.lessons.length, done: 0 }))}
        doneLessons={0}
        finishLabel={t("scene.noDate")}
      >
        <SceneHeader
          eyebrow={t(ai ? "eyebrow.draftAi" : "eyebrow.draftManual", { when: when.toUpperCase() })}
          icon={<Pencil />}
          title={splitTitle(title)}
          goal={t("timeline.draftCount", { lessons, courses })}
          actions={<button type="button" onClick={() => void remove()} className="pscene-glass"><Trash />{t("header.deleteDraft")}</button>}
        />
        <NextCard
          k={t("next.draft")}
          hint={t("next.draftVersion", { version: draft.version })}
          covers={[withCovers[0]?.cover ?? null]}
          title={t("next.draftTitle", { courses, lessons })}
          meta={t("next.draftText")}
          action={<button type="button" onClick={open} className="pscene-pop"><ArrowRight />{t("next.openWorkspace")}</button>}
        />
      </PathScene>
      <div className="grid items-start gap-5 px-8 pb-12 pt-6 max-sm:px-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <PathLessons stages={withCovers} phases={phases} title={t("timeline.draftTitle")} count={t("timeline.draftCount", { lessons, courses })} />
        <section className="rounded-[22px] bg-surface p-[18px] shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
          <h2 className="mb-3 flex items-center gap-2 text-[14.5px] font-extrabold leading-normal [&_svg]:size-4 [&_svg]:text-brand"><Sparkles />{t("side.lastAi")}</h2>
          <p className="text-[12.5px] font-semibold leading-relaxed text-fg-muted">
            {lastAi ? <>{lastUser ? <>“{lastUser.text}” </> : null}{lastAi.text.slice(0, 220)}</> : t("side.noAi")}
          </p>
        </section>
      </div>
    </>
  );
}

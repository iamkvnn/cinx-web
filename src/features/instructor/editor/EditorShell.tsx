import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { CourseCurriculumResponse, CourseReadiness } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { studioKeys } from "../lib/studio-keys";
import { ChangesDialog } from "./ChangesDialog";
import { useEditor } from "./editor-context";
import { useVideoSeconds, type EditorDraft } from "./editor-data";
import { computeDurationMinutes, missingIds, neighbourMissing, type EditorPageKey } from "./editor-model";
import { EditorNothing } from "./EditorStates";
import { EditorTopBar, FocusBar } from "./EditorTopBar";
import { LifecycleBanners } from "./LifecycleBanners";
import { LessonEditor, type QueueState } from "./lessons/LessonEditor";
import { ConflictDialog } from "./lib/ConflictDialog";
import { filledOutcomes } from "./lib/course-form";
import { formatMoney, hoursMinutes, parseMoney } from "./lib/format";
import { useSaveSnapshot } from "./lib/save-tracker";
import { UploadTray } from "./lib/UploadTray";
import { useCourseForm } from "./lib/use-course-form";
import { useEditorKeys } from "./lib/use-editor-keys";
import { useLeaveGuard } from "./lib/use-leave-guard";
import { useLifecycleActions } from "./lib/use-lifecycle-actions";
import { useStableCallback, useStableValue } from "./lib/use-stable";
import { useUploadJobs } from "./lib/upload-store";
import { PanelInfo } from "./panels/PanelInfo";
import { PanelIntro } from "./panels/PanelIntro";
import { PanelPrice } from "./panels/PanelPrice";
import { buildRail, pageStatuses } from "./rail/rail-model";
import { ReadinessRail, type JumpTarget } from "./rail/ReadinessRail";
import { SubmitConfirmDialog } from "./rail/SubmitConfirmDialog";
import { CommandPalette } from "./tree/CommandPalette";
import { EditorTree, type EditorTreeHandle } from "./tree/EditorTree";
import { buildPaletteItems } from "./tree/palette-items";
import { ShortcutsDialog } from "./tree/ShortcutsDialog";
import { useMediaQuery } from "../course/course-context";
import { CoursePagesSheet } from "./phone/CoursePagesSheet";
import { PhonePeekBar } from "./phone/PhonePeekBar";
import { ReadinessHero } from "./rail/ReadinessHero";
import { ReadinessStrip, TreeStrip } from "./rail/RailStrips";
import { PanelLeftClose, PanelRightClose } from "lucide-react";
import { Workbench } from "./map/Workbench";
import { Send } from "lucide-react";
import { btn } from "../ui/classes";
import { AutosaveIndicator } from "./lib/AutosaveIndicator";
import { useTreeActions } from "./tree/use-tree-actions";
import "./editor-styles.css";
import { NextIsland } from "./lessons/NextIsland";
import { IconButton } from "./ui/Tip";
import { useSearchParams } from "react-router";
import { AiStatusProvider, useAiStatusMap } from "../companion/ai-status";
import { useCompanionAvailable } from "../companion/available";
import { CompanionColumn } from "../companion/CompanionColumn";
import { DraftBanner } from "../companion/DraftScript";
import { useCompanion, useCompanionWidth } from "../companion/store";

type Dialog = "palette" | "keys" | "submit" | "changes" | null;

interface EditorShellProps {
  readinessLoading: boolean;
  onRetryReadiness: () => void;
  reason: string | null;
}

/** Tree, centre and rail; below 1100px the rail goes under the centre, below 900px the tree is a drawer. */
export function EditorShell({ readinessLoading, onRetryReadiness, reason }: EditorShellProps) {
  const narrow = useMediaQuery("(max-width: 899px)");
  const { t, i18n } = useTranslation("studio");
  const ctx = useEditor();
  // CozX as the editor's right column, for an instructor whose plan has it; the readiness rail otherwise
  const column = useCompanionAvailable();
  const companionWidth = useCompanionWidth();
  // beside a 312px tree the lesson keeps ~620px only from 1440px: from 1280px the open column folds the tree to its strip,
  // under 1280px it floats over the lesson
  const roomy = useMediaQuery("(min-width: 1440px)");
  const companionOpen = useCompanion((s) => s.open);
  const { courseId, row, course, published, curriculum, lessons, locked, canSubmit, readiness, notes, tracker, uploads, toasts, selection, openPage, openLesson, clearSelection } = ctx;
  const qc = useQueryClient();
  const treeRef = useRef<EditorTreeHandle>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [focus, setFocus] = useState(false);
  const [treeOpen, setTreeOpen] = useState(false);
  const [queueOn, setQueueOn] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // both side panels fold, so the lesson can take the width; remembered per browser
  const [rails, setRails] = useState<{ tree: boolean; rail: boolean }>(() => {
    try {
      return { tree: true, rail: true, ...JSON.parse(localStorage.getItem("cinx.editor.rails") ?? "{}") };
    } catch {
      return { tree: true, rail: true };
    }
  });
  // under 1280px the centre would shrink to ~400px beside both panels: the readiness rail starts as its strip there,
  // and opening it lasts for the visit instead of becoming the remembered choice
  const wide = useMediaQuery("(min-width: 1280px)");
  const [railPeek, setRailPeek] = useState(false);
  const setRail = (which: "tree" | "rail", open: boolean) =>
    which === "rail" && !wide ? setRailPeek(open) : setRails((r) => {
      const next = { ...r, [which]: open };
      try {
        localStorage.setItem("cinx.editor.rails", JSON.stringify(next));
      } catch {
        // private mode or blocked storage: the choice lasts until reload
      }
      return next;
    });

  const aiStatus = useAiStatusMap(courseId, column);
  // "&ai=open" (the retired workspace's address) opens the lesson with CozX's draft panel open
  const [searchParams, setSearchParams] = useSearchParams();
  const wantsDraft = searchParams.get("ai") === "open";
  useEffect(() => {
    if (!wantsDraft) return;
    if (column) {
      useCompanion.getState().set({ open: true, tab: "chat" });
      useCompanion.getState().openDraft();
    }
    setSearchParams((p) => {
      const next = new URLSearchParams(p);
      next.delete("ai");
      return next;
    }, { replace: true });
  }, [wantsDraft, column, setSearchParams]);

  const videos = useVideoSeconds(courseId, lessons);
  const duration = computeDurationMinutes(lessons, videos.seconds);
  const form = useCourseForm({
    courseId,
    course,
    draftExists: !published,
    duration,
    // nothing to compute from (no video has a file yet) keeps the stored duration instead of writing 0
    durationOk: videos.ok && duration > 0,
    locked,
    tracker,
    onSaved: (saved) => {
      if (saved) qc.setQueryData<EditorDraft>(studioKeys.editorDraft(courseId), { course: saved, published: false });
      void qc.invalidateQueries({ queryKey: studioKeys.course(courseId) });
    },
  });
  const actions = useTreeActions();
  const life = useLifecycleActions(courseId, toasts);
  const jobs = useUploadJobs(uploads);
  const snapshot = useSaveSnapshot(tracker);
  const uploading = jobs.some((j) => j.status === "queued" || j.status === "uploading" || j.status === "linking");
  useLeaveGuard({ dirty: snapshot.dirty || uploading, stuck: snapshot.state === "error" || snapshot.state === "conflict" || snapshot.blocked || uploading, message: t("editor.leave") });

  const lesson = selection?.kind === "lesson" ? lessons.find((l) => l.id === selection.lessonId) : undefined;
  const missing = useMemo(() => missingIds(readiness), [readiness]);
  const order = lessons.findIndex((l) => l.id === lesson?.id);
  const statuses = pageStatuses(readiness, form.errors);
  const note = (s: { errors: number; todo: number }) => (s.errors ? t("editor.tree.errors", { count: s.errors }) : s.todo ? t("editor.tree.todo", { count: s.todo }) : undefined);
  // the rail's items are built once per render and shared by every reader below
  const railItems = buildRail(readiness, form.errors);
  const railDone = railItems.filter((i) => i.state === "ok").length;
  const issues = railItems.length - railDone;
  const ready = Boolean(readiness?.ready) && form.valid;

  // a file dropped outside a drop zone must not replace the page by opening the file
  useEffect(() => {
    const keep = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", keep);
    window.addEventListener("drop", keep);
    return () => {
      window.removeEventListener("dragover", keep);
      window.removeEventListener("drop", keep);
    };
  }, []);

  // the old wizard's step 4 with no lesson named redirects to ?lesson=first: the first lesson opens
  const wantsFirst = selection?.kind === "lesson" && selection.lessonId === "first";
  const firstId = lessons[0]?.id;
  useEffect(() => {
    if (wantsFirst && firstId) openLesson(firstId);
  }, [wantsFirst, firstId, openLesson]);

  const goPage = (page: EditorPageKey) => {
    setQueueOn(false);
    openPage(page);
  };
  const startQueue = useStableCallback(() => {
    const first = neighbourMissing(lessons, missing, null, 1);
    if (!first) return;
    setQueueOn(true);
    openLesson(first.id);
  });
  const saveNext = async () => {
    await tracker.flushAll();
    await qc.invalidateQueries({ queryKey: studioKeys.editorReadiness(courseId) });
    const fresh = qc.getQueryData<CourseReadiness | null>(studioKeys.editorReadiness(courseId));
    const target = neighbourMissing(lessons, missingIds(fresh), lesson?.id ?? null, 1);
    if (!target) return;
    setQueueOn(true);
    openLesson(target.id);
  };
  const step = (dir: -1 | 1) => {
    const target = lessons[order < 0 ? (dir > 0 ? 0 : lessons.length - 1) : order + dir];
    if (target) openLesson(target.id);
  };
  const jump = useStableCallback((target: JumpTarget) => {
    if ("page" in target) goPage(target.page);
    else if ("lessonId" in target) openLesson(target.lessonId, target.second);
    else if ("firstEmpty" in target) startQueue();
    else treeRef.current?.addChapter();
  });
  const reload = async () => {
    tracker.dismissConflict();
    await qc.refetchQueries({ queryKey: studioKeys.editor(courseId) });
    const fresh = qc.getQueryData<EditorDraft>(studioKeys.editorDraft(courseId));
    if (fresh) form.reset(fresh.course);
    setReloadKey((k) => k + 1);
  };

  useEditorKeys({
    palette: () => setDialog("palette"),
    filter: () => !focus && treeRef.current?.focusFilter(),
    save: () => void tracker.flushAll(),
    saveNext: () => void saveNext(),
    toggleFocus: () => setFocus((v) => !v),
    exitFocus: () => setFocus(false),
    keys: () => setDialog("keys"),
    add: () => !focus && treeRef.current?.openComposer(),
    rename: () => treeRef.current?.startRename(),
    remove: () => treeRef.current?.requestDelete(),
    nextEmpty: startQueue,
    nextLesson: () => step(1),
    step,
    focusMode: focus,
  });

  const queue = useMemo<QueueState | null>(
    () =>
      queueOn && missing.size > 0 && lesson
        ? { index: lessons.filter((l) => missing.has(l.id)).findIndex((l) => l.id === lesson.id) + 1, total: missing.size, next: neighbourMissing(lessons, missing, lesson.id, 1), prev: neighbourMissing(lessons, missing, lesson.id, -1) }
        : null,
    [queueOn, missing, lesson, lessons],
  );
  const lessonId = lesson?.id;
  const lessonNotes = useMemo(() => notes.filter((n) => n.target === "LESSON" && n.lessonId === lessonId), [notes, lessonId]);
  const openLessonById = useStableCallback((id: string) => openLesson(id));

  const title = selection?.kind === "page" ? t(`editor.tree.${selection.page}`) : lesson ? lesson.title : t("editor.title");
  const subtitle = lesson ? `${t(`editor.type.${lesson.type}`)} · ${lesson.sectionTitle}` : undefined;
  const price = parseMoney(form.form.discounted) ?? parseMoney(form.form.price) ?? 0;

  const hasChapters = (curriculum.sections?.length ?? 0) > 0;
  // no lesson open: the workbench; on a phone (shape D) the curriculum itself, a lesson gets the peek bar
  const bench = !selection && hasChapters && !narrow;
  const phoneList = narrow && !selection;
  const sectionIndex = lesson ? (curriculum.sections ?? []).findIndex((s) => s.id === lesson.sectionId) : -1;
  const inSection = lesson ? lessons.filter((l) => l.sectionId === lesson.sectionId) : [];
  useEffect(() => {
    if (!treeOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.code === "Escape") setTreeOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [treeOpen]);
  // the floating assistant button stands above the phone's bottom bars instead of on them (globals.css --fab-bottom)
  const phoneEditor = narrow;
  const treeShown = narrow || (rails.tree && !(column && companionOpen && wide && !roomy));
  const railShown = narrow || (wide ? rails.rail : railPeek);
  // [ and ] fold the tree and the rail, outside text fields and without modifiers
  useEffect(() => {
    const fold = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || el?.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      if (event.code === "BracketLeft") setRail("tree", !rails.tree);
      else if (event.code === "BracketRight" && !column) setRail("rail", !railShown);
    };
    window.addEventListener("keydown", fold);
    return () => window.removeEventListener("keydown", fold);
  });
  useEffect(() => {
    if (!phoneEditor) return;
    // the dock hides its floating button where a bar holds the assistant (AgentDock › useBottomNav); the menu sheet does
    document.body.dataset.bottomNav = "";
    // from 768px the dock keeps its button; it then stands above the peek bar instead (globals.css --fab-bottom)
    document.body.dataset.fabLift = "";
    const padding = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "0px";
    return () => {
      delete document.body.dataset.bottomNav;
      delete document.body.dataset.fabLift;
      document.body.style.paddingBottom = padding;
    };
  }, [phoneEditor]);
  // between 900 and 1023px the centred "next" island reaches the assistant's corner: the button stands above it there
  const tight = useMediaQuery("(max-width: 1023px)");
  const lessonOpen = Boolean(lesson);
  useEffect(() => {
    if (narrow || !tight || !lessonOpen) return;
    document.body.dataset.fabLift = "";
    return () => {
      delete document.body.dataset.fabLift;
    };
  }, [narrow, tight, lessonOpen]);
  // the tree sheet opens on the lesson being edited, not on chapter 1
  useEffect(() => {
    if (!treeOpen || !lesson) return;
    const id = window.requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(`[data-lesson-id="${lesson.id}"]`);
      const nav = row?.closest<HTMLElement>("[data-tree-scroll]") ?? row?.closest("nav");
      if (row && nav) nav.scrollTop += row.getBoundingClientRect().top - nav.getBoundingClientRect().top - nav.clientHeight / 2;
    });
    return () => window.cancelAnimationFrame(id);
  }, [treeOpen, lesson]);
  let centre;
  if (selection?.kind === "page") {
    centre =
      selection.page === "info" ? <PanelInfo key={reloadKey} form={form.form} errors={form.errors} onChange={form.set} duration={duration} videoCount={videos.withFile} />
      : selection.page === "intro" ? <PanelIntro key={reloadKey} form={form.form} errors={form.errors} onChange={form.set} />
      : <PanelPrice key={reloadKey} form={form.form} errors={form.errors} onChange={form.set} duration={duration} />;
  } else if (lesson) {
    centre = (
      <>
        {column ? <DraftBanner lessonId={lesson.id} /> : null}
        <LessonEditor key={`${lesson.id}:${reloadKey}`} lesson={lesson} second={selection?.kind === "lesson" ? selection.second : null} notes={lessonNotes} queue={queue} onOpen={openLessonById} />
      </>
    );
  } else {
    centre = bench ? (
      <Workbench courseId={courseId} row={row} curriculum={curriculum} lessons={lessons} missing={missing} locked={locked} onOpen={(id) => openLesson(id)} onQueue={startQueue} onChanges={() => setDialog("changes")} onKeys={() => setDialog("keys")} />
    ) : (
      <EditorNothing empty={(curriculum.sections?.length ?? 0) === 0} locked={locked} onAddChapter={() => treeRef.current?.addChapter()} />
    );
  }

  const pageStatus = useStableValue({
    info: { state: statuses.info.state, note: note(statuses.info) },
    intro: { state: statuses.intro.state, note: note(statuses.intro) },
    price: { state: statuses.price.state, note: note(statuses.price) },
  });
  const onTreeSelect = useStableCallback((id: string) => {
    setTreeOpen(false);
    openLesson(id);
  });
  const onTreePage = useStableCallback((page: EditorPageKey) => {
    setTreeOpen(false);
    goPage(page);
  });
  const onTreeAdd = useStableCallback(actions.addLesson);
  const onTreeAddChapter = useStableCallback(async (title: string, at?: { anchorId: string; place: "before" | "after" }) => {
    const before = new Set((curriculum.sections ?? []).map((s) => s.id));
    const ok = await actions.addChapter(title);
    if (!ok || !at) return ok;
    const list = qc.getQueryData<CourseCurriculumResponse>(studioKeys.editorCurriculum(courseId, false))?.sections ?? [];
    const created = list.find((s) => !before.has(s.id));
    if (!created?.id) return ok;
    const rest = list.filter((s) => s.id !== created.id);
    const i = rest.findIndex((s) => s.id === at.anchorId);
    const [prev, next] = at.place === "before" ? [rest[i - 1], rest[i]] : [rest[i], rest[i + 1]];
    void actions.moveSection({ sectionId: created.id, previousSectionId: prev?.id, nextSectionId: next?.id });
    return ok;
  });
  const onTreeRename = useStableCallback(actions.renameLesson);
  const onTreeRenameChapter = useStableCallback(actions.renameChapter);
  const onTreeMove = useStableCallback((args: Parameters<typeof actions.moveLesson>[0]) => void actions.moveLesson(args));
  const onTreeMoveSection = useStableCallback((args: Parameters<typeof actions.moveSection>[0]) => void actions.moveSection(args));
  const onTreeDelete = useStableCallback((l: Parameters<typeof actions.deleteLesson>[0]) => {
    if (lesson?.id === l.id) clearSelection();
    actions.deleteLesson(l);
  });
  const onTreeDeleteChapter = useStableCallback((id: string, chapterTitle: string) => {
    if (lesson?.sectionId === id) clearSelection();
    actions.deleteChapter(id, chapterTitle);
  });
  const onTreeFiles = useStableCallback((sectionId: string, files: File[]) => void actions.addFromFiles(sectionId, files));

  // every prop below keeps its identity between renders, so the memoised tree renders only when the curriculum, the
  // selection, the readiness, the notes or an upload actually changed
  const tree = (
    <EditorTree
      curriculum={curriculum}
      selection={selection}
      readiness={readiness}
      uploads={jobs}
      locked={locked}
      notes={notes}
      pageStatus={pageStatus}
      pendingAdds={actions.adding}
      hidden={actions.hidden}
      handleRef={treeRef}
      onSelect={onTreeSelect}
      onPage={onTreePage}
      onAdd={onTreeAdd}
      onAddChapter={onTreeAddChapter}
      onRename={onTreeRename}
      onRenameChapter={onTreeRenameChapter}
      onMove={onTreeMove}
      onMoveSection={onTreeMoveSection}
      onDelete={onTreeDelete}
      onDeleteChapter={onTreeDeleteChapter}
      onFilesDropped={onTreeFiles}
    />
  );

  // one rail for its three places (beside the lesson, inside CozX's column, inside CozX's sheet); only one is mounted
  const railErrors = useStableValue(form.errors);
  const goals = filledOutcomes(form.form).length;
  const hasIntroVideo = Boolean(course.promoVideoUrl);
  const railNice = useMemo(() => ({ goals, hasIntroVideo }), [goals, hasIntroVideo]);
  const retryReadiness = useStableCallback(onRetryReadiness);
  const openSubmit = useStableCallback(() => setDialog("submit"));
  const rail = (
    <ReadinessRail readiness={readiness} loading={readinessLoading} failed={ctx.readinessError} onRetry={retryReadiness} errors={railErrors} nice={railNice} role={row.myRole} lifecycle={row.lifecycle} notes={notes} reason={reason} onJump={jump} onSubmit={openSubmit} onQueue={startQueue} />
  );

  return (
    <AiStatusProvider value={aiStatus}>
    <div data-ed-style="glass" className="relative h-full min-h-0 bg-canvas">
      <div
        className={cn("grid h-full min-h-0 transition-[grid-template-columns] duration-base ease-standard motion-reduce:transition-none", focus ? "grid-cols-1" : "grid-cols-[312px_minmax(0,1fr)] max-[899px]:grid-cols-1")}
        style={!narrow && !focus ? { gridTemplateColumns: `${treeShown ? "312px" : "56px"} minmax(0,1fr)` } : undefined}
      >
        {!narrow && !focus && !treeShown ? <TreeStrip missing={missing.size} onOpen={() => setRail("tree", true)} /> : null}
        {focus ? null : (
          <>
            {treeOpen ? <button type="button" aria-label={t("common.close")} onClick={() => setTreeOpen(false)} className="fixed inset-0 z-20 hidden bg-ink/20 max-[899px]:block" /> : null}
            <div
              className={cn(
                "relative min-h-0 [&>nav]:h-full",
                !narrow && "flex flex-col [&>nav]:min-h-0 [&>nav]:flex-1",
                !treeShown && "hidden",
                phoneList
                  ? "flex scroll-pt-28 scroll-pb-40 flex-col overflow-y-auto [&>nav]:h-auto [&>nav]:flex-none [&>nav]:overflow-visible"
                  : cn("max-ed:fixed max-ed:inset-x-0 max-ed:bottom-0 max-ed:z-overlay max-ed:flex max-ed:h-3/4 max-ed:flex-col max-ed:overflow-hidden max-ed:rounded-t-2xl max-ed:bg-surface max-ed:shadow-xl max-ed:[&>nav]:min-h-0 max-ed:[&>nav]:flex-1", treeOpen ? "max-ed:animate-sheet-up" : "max-ed:hidden"),
              )}
            >
              {!phoneList ? (
                <div className="relative flex h-12 shrink-0 items-center gap-2 border-b border-line px-4 ed:hidden">
                  <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line-strong" />
                  <b className="min-w-0 flex-1 truncate text-sm font-bold">{t("editor.tree.groupCurriculum")}</b>
                  <button type="button" onClick={() => setTreeOpen(false)} className="inline-flex h-11 items-center rounded-xl px-3 text-sm font-semibold text-brand hover:bg-brand-subtle">{t("common.close")}</button>
                </div>
              ) : null}
              {phoneList ? (
                <div className="sticky top-0 z-sticky flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur-md">
                  <CoursePagesSheet courseId={courseId} title={row.title} />
                  <b className="min-w-0 flex-1 truncate text-sm font-bold">{row.title}</b>
                  <AutosaveIndicator tracker={tracker} />
                </div>
              ) : null}
              {phoneList ? (
                <LifecycleBanners row={row} tracker={tracker} onWithdraw={life.withdraw} onUnarchive={life.unarchive} onChanges={() => setDialog("changes")} />
              ) : null}
              {phoneList ? (
                <div className="px-3 pt-3">
                  <ReadinessHero readiness={readiness} done={railDone} total={railItems.length} ready={ready} onOpenLesson={(id) => openLesson(id)} onQueue={locked ? undefined : startQueue} />
                </div>
              ) : null}
              {!narrow ? (
                <div className="flex h-11 shrink-0 items-center gap-2 pl-4.5 pr-2.5">
                  <b className="min-w-0 flex-1 truncate text-sm font-bold">{t("editor.rails.treeTitle")}</b>
                  <IconButton label={t("editor.rails.hideTree")} keys="[" icon={PanelLeftClose} onClick={() => setRail("tree", false)} className="hover:bg-surface" />
                </div>
              ) : null}
              {tree}
              {phoneList && canSubmit && !locked && (ready || missing.size > 0) ? (
                <div className="sticky bottom-0 mt-auto flex items-center gap-3 border-t border-line bg-surface/95 px-4 pb-safe-inset pt-3 backdrop-blur-md">
                  <button type="button" onClick={() => (ready ? setDialog("submit") : startQueue())} className={btn(ready ? "primary" : "ghost", "md", "w-full")}><Send aria-hidden />{ready ? t("editor.phone.send") : t("editor.map.queue", { count: missing.size })}</button>
                </div>
              ) : null}
            </div>
          </>
        )}
        {/* block flow below 1100px: stacked min-h-0 grid rows let the centre spill over the rail */}
        <div
          className={cn("grid min-h-0 min-w-0", column ? "max-ed:block max-ed:overflow-y-auto scrollbar-thin" : "max-[1099px]:block max-[1099px]:overflow-y-auto", focus ? "grid-cols-1" : "grid-cols-[minmax(0,1fr)_300px] ed:gap-3 ed:pl-3", phoneList && "max-ed:hidden", lesson && "max-ed:scroll-pt-28 max-ed:scroll-pb-40", "transition-[grid-template-columns] duration-base ease-standard motion-reduce:transition-none")}
          style={!narrow && !focus ? { gridTemplateColumns: `minmax(0,1fr) ${column ? `${wide ? companionWidth : 72}px` : railShown ? "300px" : "64px"}` } : undefined}
        >
          {/* focus scrolls clear of the sticky top bar and the floating "next" island */}
          <main data-ed-centre className={cn("flex min-h-0 min-w-0 flex-col overflow-y-auto bg-surface scrollbar-thin max-[1099px]:overflow-visible ed:scroll-pb-24 ed:scroll-pt-16", !focus && "ed:my-3 ed:rounded-md ed:shadow-xs ed:ring-1 ed:ring-line")}>
            {focus ? (
              <FocusBar title={title} subtitle={subtitle} tracker={tracker} onExit={() => setFocus(false)} onPrev={lessons[order - 1] ? () => step(-1) : undefined} onNext={lessons[order + 1] ? () => step(1) : undefined} />
            ) : (
              <EditorTopBar title={title} subtitle={subtitle} tracker={tracker} onFocus={() => setFocus(true)} onKeys={() => setDialog("keys")} onDelete={lesson && !locked ? () => treeRef.current?.requestDelete() : undefined} onTree={() => setTreeOpen(true)} onMap={selection ? clearSelection : undefined} backIcon={narrow ? "arrow" : "bench"} pages={<CoursePagesSheet courseId={courseId} title={row.title} />} hideTreeButton />
            )}
            <LifecycleBanners row={row} tracker={tracker} onWithdraw={life.withdraw} onUnarchive={life.unarchive} onChanges={() => setDialog("changes")} />
            <div className={cn("mx-auto w-full flex-1 px-9 pb-[60px] pt-6 max-sm:px-4", bench ? "max-w-7xl" : !(treeShown && railShown) ? "max-w-none" : "max-w-5xl", lesson && "flex flex-col pb-0 max-ed:pb-28")}>
              <fieldset disabled={locked} className={cn("m-0 min-w-0 border-0 p-0", locked && "opacity-60", lesson && "flex flex-1 flex-col")}>
                {centre}
              </fieldset>
              {/* outside the fieldset: a locked course can still be read lesson by lesson */}
              {lesson && (queue || lessons[order + 1]) ? <NextIsland queue={locked ? null : queue} next={lessons[order + 1]} onOpen={(id) => openLesson(id)} onSaveNext={() => void saveNext()} /> : null}
              {lesson ? (
                <PhonePeekBar
                  chapter={sectionIndex + 1}
                  index={inSection.findIndex((l) => l.id === lesson.id) + 1}
                  count={inSection.length}
                  onPrev={lessons[order - 1] ? () => step(-1) : undefined}
                  onNext={lessons[order + 1] ? () => step(1) : undefined}
                  onOpen={() => setTreeOpen(true)}
                  queue={queue ? { index: queue.index, total: queue.total, hasNext: Boolean(queue.next), onSkip: () => queue.next && openLesson(queue.next.id), onSaveNext: () => void saveNext() } : null}
                />
              ) : null}
            </div>
          </main>
          {focus || !column || narrow ? null : (
            <CompanionColumn
              courseId={courseId}
              lessonId={lesson?.id}
              lessonTitle={lesson?.title}
              courseTitle={row.title}
              ready={{ done: railDone, total: railItems.length }}
              narrow={false}
              overlay={!wide}
              artLeft={84 + (treeShown ? 312 : 56) + 12}
              check={rail}
            />
          )}
          {focus || column ? null : (
            <div className="relative min-h-0 overflow-y-auto scrollbar-thin max-[1099px]:overflow-visible max-ed:hidden">
              {!narrow && !railShown ? (
                <ReadinessStrip
                  done={railDone}
                  total={railItems.length}
                  ready={ready}
                  canSend={ready && canSubmit && !locked}
                  onOpen={() => setRail("rail", true)}
                  onSend={() => (ready && canSubmit && !locked ? setDialog("submit") : setRail("rail", true))}
                />
              ) : null}
              {!narrow && railShown ? (
                <div className="flex h-11 items-center gap-2 pl-5 pr-3">
                  <b className="min-w-0 flex-1 truncate text-sm font-bold">{t("editor.rails.railTitle")}</b>
                  <IconButton label={t("editor.rails.hideRail")} keys="]" icon={PanelRightClose} onClick={() => setRail("rail", false)} />
                </div>
              ) : null}
              <div className={cn(!railShown && "hidden")}>
              {rail}
              </div>
            </div>
          )}
        </div>
      </div>

      {column && narrow ? (
        <CompanionColumn courseId={courseId} lessonId={lesson?.id} lessonTitle={lesson?.title} courseTitle={row.title} ready={{ done: railDone, total: railItems.length }} narrow check={rail} />
      ) : null}
      <UploadTray uploads={jobs} onCancel={uploads.cancel} onRetry={uploads.retry} onClear={uploads.clearDone} />

      {dialog === "palette" ? (
        <CommandPalette
          onClose={() => setDialog(null)}
          // the tree handle is read when a palette row is chosen, never during render: the rule cannot see that through the items
          // eslint-disable-next-line react-hooks/refs
          items={buildPaletteItems({
            t,
            curriculum,
            lessons,
            missing,
            currentChapter: lesson?.sectionTitle,
            locked,
            remaining: ready ? 0 : issues,
            canSubmit,
            openLesson: (id) => openLesson(id),
            openPage: goPage,
            addLesson: () => treeRef.current?.openComposer(),
            addChapter: () => treeRef.current?.addChapter(),
            startQueue,
            submit: () => (ready ? setDialog("submit") : startQueue()),
          })}
        />
      ) : null}
      {dialog === "keys" ? <ShortcutsDialog onClose={() => setDialog(null)} /> : null}
      {dialog === "changes" ? <ChangesDialog courseId={courseId} canSubmit={canSubmit && !locked} onSubmit={() => setDialog("submit")} onClose={() => setDialog(null)} /> : null}
      {dialog === "submit" ? (
        <SubmitConfirmDialog
          courseTitle={form.form.title.trim() || course.title || ""}
          update={row.lifecycle === "LIVE"}
          summary={{
            chapters: curriculum.sections?.length ?? 0,
            lessons: lessons.length,
            ...(() => {
              const { h, m } = hoursMinutes(duration);
              return { hours: h, minutes: m };
            })(),
            price: `${formatMoney(price, i18n.language)} ₫`,
            goals: filledOutcomes(form.form).length,
            images: course.images?.length ?? 0,
          }}
          onConfirm={life.submit}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {snapshot.conflictOpen ? <ConflictDialog onKeep={tracker.dismissConflict} onReload={() => void reload()} /> : null}
    </div>
    </AiStatusProvider>
  );
}

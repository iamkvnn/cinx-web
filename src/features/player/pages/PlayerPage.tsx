import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { StudyAtCampusLink } from "@/features/campus/entry";
import { Link, Navigate, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Check, ChevronLeft, ChevronRight, ChevronUp, MessagesSquare, NotebookPen, RefreshCw, RotateCcw, ScrollText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { selectUserId, useAuthStore } from "@/features/auth";
import { clock } from "@/features/catalog/components/course/course-model";
import { markItemAsCompleteAction, recordActivityAction } from "@/features/learning/api/learning";
import { useArmOwlPop, useLessonCelebration, useMyOwlOutfit } from "@/features/owl";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { StickyActionBar } from "@/shared/ui/StickyActionBar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { useToastStore } from "@/shared/stores/toast-store";
import type { CertificateRequestResponse } from "@/shared/types";
import { BottomSheet } from "@/shared/ui/learn/BottomSheet";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { emitOwlCue } from "@/shared/ui/learn/owl-bus";
import { ArticleLesson } from "../components/ArticleLesson";
import { AskSelection } from "../components/AskSelection";
import { AssignmentLesson } from "../components/AssignmentLesson";
import { CourseFinishedDialog } from "../components/CourseFinishedDialog";
import { FinishedStage } from "../components/finished/FinishedStage";
import { useFinishedMoment } from "../components/finished/store";
import { LessonHead } from "../components/LessonHead";
import { LessonNotes } from "../components/LessonNotes";
import { LessonQnA } from "../components/LessonQnA";
import { LessonTranscript } from "../components/LessonTranscript";
import { LockedLesson } from "../components/LockedLesson";
import { PlayerHeader } from "../components/PlayerHeader";
import { PlayerJourney } from "../components/PlayerJourney";
import { AgentPage, useAgentStore } from "@/features/assistant";
import { track } from "@/shared/analytics";
import { PlayerVideo, type VideoControl } from "../components/PlayerVideo";
import { QuizLesson } from "../components/quiz/QuizLesson";
import { outlineOf, playerKeys, useLessonContent, usePlayerCourse } from "../lib/player-data";
import { readableTracks } from "../lib/subtitles";

// a lab brings the code editor and the terminal; video, article and quiz lessons never load them
const LabEntry = lazy(() => import("../components/lab/LabEntry").then((m) => ({ default: m.LabEntry })));
const LabAgentPage = lazy(() => import("../components/lab/LabAgentPage").then((m) => ({ default: m.LabAgentPage })));

const NOTE_INPUT = "player-note-input";

/** Seconds as a number, with compatibility for older Q&A links that stored mm:ss in `t`. */
function secondsFromLink(value: string | null): number | null {
  if (value === null || !value.trim()) return null;
  const raw = value.trim();
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric >= 0) return Math.floor(numeric);
  const time = /^(\d+):([0-5]\d)(?::([0-5]\d))?$/.exec(raw);
  if (!time) return null;
  return time[3] === undefined
    ? Number(time[1]) * 60 + Number(time[2])
    : Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3]);
}

type Tab = "notes" | "qna" | "transcript";

const WIDE = "(min-width: 1024px)";

/** `lg` and up has the tutor column; below it the tutor is a sheet. One of the two is mounted, never both. */
/** The lab tutor ships with phase E; until its backend exists only the design board's concepts register it. */
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const onChange = () => setWide(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return wide;
}

/** Under 1600px the outline, the lesson and the open tutor column do not fit together: the outline folds while the tutor is open. */
function useTight() {
  const [tight, setTight] = useState(() => window.matchMedia("(max-width: 1599px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 1599px)");
    const onChange = () => setTight(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return tight;
}

function useStoredFlag(key: string) {
  const [value, setValue] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  const set = useCallback((next: boolean) => { setValue(next); try { localStorage.setItem(key, next ? "1" : "0"); } catch { /* no storage */ } }, [key]);
  return [value, set] as const;
}

/**
 * /learning/:courseId?lessonId= — the player (ui-spec-player.md, layout PC, D46–D51): the chapter journey left,
 * the lesson with notes and Q&A in the centre, the AI tutor right; both sides collapse and are remembered.
 */
export function PlayerPage() {
  const { courseId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const lessonParam = params.get("lessonId");
  const { t } = useTranslation("player");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const celebrateLesson = useLessonCelebration();
  useArmOwlPop();
  const outfit = useMyOwlOutfit();
  const still = useDecorativeMotionOff();
  // the course-finished moment arms on the last lesson, once per course (the dialog's own once-per-course key)
  const [finishedBefore] = useState(() => { try { return !!localStorage.getItem(`cinx:finished-shown:${courseId}`); } catch { return false; } });
  const userId = useAuthStore(selectUserId) ?? null;
  const [slimSaved, setSlim] = useStoredFlag("cinx.player.slim");
  const [tab, setTab] = useState<Tab>(() => params.get("tab") === "qna" ? "qna" : "notes");
  const [qnaCount, setQnaCount] = useState<number | null>(null);
  const wide = useWide();
  // the outline sheet on narrow screens
  const [outlineSheet, setOutlineSheet] = useState(false);
  const [videoInfo, setVideoInfo] = useState<{ total: number; nextAt: number | null }>({ total: 0, nextAt: null });
  const [finishedOpen, setFinishedOpen] = useState(false);
  const [certificateOverride, setCertificateOverride] = useState<CertificateRequestResponse | undefined>();
  const [markingRead, setMarkingRead] = useState(false);

  useEffect(() => {
    if (params.get("tab") === "qna") setTab("qna");
  }, [params]);
  const videoControl = useRef<VideoControl | null>(null);
  // the video's place in the page; once most of it has scrolled up out of view the player shrinks into a corner
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const [scrolledPast, setScrolledPast] = useState(false);
  const agentOpen = useAgentStore((s) => s.open);
  const tight = useTight();
  const slim = slimSaved || (agentOpen && tight);
  // asking for the outline while the tutor holds its room closes the tutor
  const setOutlineSlim = useCallback((next: boolean) => { setSlim(next); if (!next && useAgentStore.getState().open && tight) useAgentStore.getState().setOpen(false); }, [setSlim, tight]);
  const reducedMotion = useReducedMotion();
  const lastCompleted = useRef<Set<string> | null>(null);

  const { course, curriculum, progress, locks, certificate } = usePlayerCourse(courseId);
  const outline = useMemo(() => outlineOf(curriculum.data, progress.data?.items, locks.data), [curriculum.data, progress.data, locks.data]);
  const resume = useQuery({
    queryKey: ["learning", "last-activity", courseId],
    queryFn: async () => { try { return (await StudyPlanApi.lastActivity(courseId)).data ?? null; } catch (e) { if (toApiError(e)?.status === 404) return null; throw e; } },
    enabled: !lessonParam && course.isSuccess,
    retry: false,
  });

  // the lesson on screen: ?lessonId, else the resume point, else the first unfinished, else the first
  const byId = useMemo(() => new Map(outline.lessons.map((l) => [l.id, l])), [outline.lessons]);
  const unknownParam = Boolean(lessonParam && curriculum.isSuccess && !byId.has(lessonParam));
  const fallbackId = (resume.data?.lessonId && byId.has(resume.data.lessonId) ? resume.data.lessonId : undefined)
    ?? outline.lessons.find((l) => !outline.completed.has(l.id))?.id ?? outline.lessons[0]?.id;
  const currentId = lessonParam && byId.has(lessonParam) ? lessonParam : fallbackId;
  // a deep link's moment (?t=, from the assistant's card): the video starts there; anything not a second is ignored
  const startParam = secondsFromLink(params.get("t"));
  const startAt = lessonParam && lessonParam === currentId ? startParam : null;
  const lesson = currentId ? byId.get(currentId) : undefined;
  const index = lesson ? outline.lessons.findIndex((l) => l.id === lesson.id) : -1;
  const prev = index > 0 ? outline.lessons[index - 1] : undefined;
  const next = index >= 0 ? outline.lessons[index + 1] : undefined;
  const content = useLessonContent(courseId, lesson);

  useEffect(() => {
    if (params.get("tab") !== "qna" || !content.isSuccess) return;
    const frame = window.requestAnimationFrame(() => document.getElementById("player-qna")?.scrollIntoView({ block: "start" }));
    return () => window.cancelAnimationFrame(frame);
  }, [params, content.isSuccess, lesson?.id]);

  const open = useCallback((id: string) => setParams({ lessonId: id }), [setParams]);

  useEffect(() => {
    if (!unknownParam || !fallbackId) return;
    addToast(t("state.notFound"), "error");
    setParams({ lessonId: fallbackId }, { replace: true });
  }, [unknownParam, fallbackId, addToast, t, setParams]);

  usePageTitle(lesson && course.data?.title ? `${lesson.title} · ${course.data.title}` : course.data?.title);

  // the activity heartbeat, only while the tab is visible (the old player counted hidden tabs too)
  useEffect(() => {
    if (!lesson) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void recordActivityAction({ courseId, itemId: lesson.id, activeSeconds: 10 });
    }, 10_000);
    return () => window.clearInterval(id);
  }, [courseId, lesson]);

  const refreshProgress = useCallback(() => Promise.all([
    queryClient.invalidateQueries({ queryKey: playerKeys.progress(courseId) }),
    queryClient.invalidateQueries({ queryKey: playerKeys.locks(courseId) }),
  ]), [queryClient, courseId]);

  // "Đã hoàn thành bài" once, when the lesson on screen turns completed; the owl celebrates it
  useEffect(() => {
    if (!progress.data || !lesson) return;
    const before = lastCompleted.current;
    if (before && !before.has(lesson.id) && outline.completed.has(lesson.id)) {
      addToast(t("head.completedToast"), "success");
      // the lesson that finishes the course gets the course-finished moment instead
      if (!progress.data.summary?.isCompleted) void celebrateLesson();
      track("learning_action_completed", { action: "lesson_completed", courseId, lessonId: lesson.id });
    }
    lastCompleted.current = outline.completed;
  }, [progress.data, outline.completed, lesson, addToast, t, celebrateLesson, courseId]);

  // the course finished: the modal once per course
  const summary = progress.data?.summary;
  const left = summary ? (summary.totalItems ?? 0) - (summary.completedItems ?? 0) : null;
  const armFinished = !still && left !== null && left <= 1 && (!finishedBefore || finishedOpen);
  useEffect(() => {
    if (!summary?.isCompleted) return;
    const key = `cinx:finished-shown:${courseId}`;
    try { if (localStorage.getItem(key)) return; } catch { /* no storage */ }
    const show = () => { try { localStorage.setItem(key, "1"); } catch { /* no storage */ } setFinishedOpen(true); };
    // with the moment armed, wait for its canvases to pass the Rive splash (at most a few seconds) so it can play
    if (!armFinished || useFinishedMoment.getState().ready) { show(); return; }
    let unsubscribe = () => {};
    const cap = window.setTimeout(() => { unsubscribe(); show(); }, 3000);
    unsubscribe = useFinishedMoment.subscribe((state) => { if (state.ready) { unsubscribe(); window.clearTimeout(cap); show(); } });
    return () => { unsubscribe(); window.clearTimeout(cap); };
  }, [summary?.isCompleted, courseId, armFinished]);

  // keys: [ and ] the side panels, N the note box (never while typing)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "[") { if (wide) setOutlineSlim(!slim); else setOutlineSheet((o) => !o); }
      else if (e.key === "]") useAgentStore.getState().toggle();
      else if (e.key === "n" || e.key === "N") { e.preventDefault(); setTab("notes"); window.setTimeout(() => document.getElementById(NOTE_INPUT)?.focus(), 0); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slim, setOutlineSlim, wide]);

  useEffect(() => {
    if (!slot) return;
    const watch = new IntersectionObserver(
      ([entry]) => setScrolledPast(entry.intersectionRatio < 0.2 && entry.boundingClientRect.top < 0),
      // the sticky header covers the top 60px
      { rootMargin: "-60px 0px 0px 0px", threshold: [0.2] },
    );
    watch.observe(slot);
    return () => watch.disconnect();
  }, [slot]);

  const backToVideo = useCallback(() => {
    if (!slot) return;
    window.scrollTo({ top: slot.getBoundingClientRect().top + window.scrollY - 76, behavior: reducedMotion ? "auto" : "smooth" });
  }, [slot, reducedMotion]);

  // the assistant reads around this moment; null on lessons without a video (PlayerVideo clears the ref)
  const tutorPosition = useCallback(() => videoControl.current?.time() ?? null, []);
  const tutorSeek = useCallback((seconds: number) => videoControl.current?.seek(seconds), []);

  // ---------- page states ----------
  const courseError = toApiError(course.error);
  if (course.isError && (courseError?.status === 403 || courseError?.status === 400)) {
    return <NotEnrolled courseId={courseId} />;
  }
  // curriculum and progress wait for the course, so they stay pending when it failed
  if (course.isPending || (course.isSuccess && (curriculum.isPending || progress.isPending))) return <PlayerSkeleton />;
  if (course.isError || curriculum.isError || !course.data) {
    return (
      <Frame>
        <div role="alert" className="mx-auto my-[90px] flex max-w-[560px] flex-col items-center gap-2.5 rounded-[22px] bg-surface px-7 py-9 text-center shadow-[0_0_0_1px_var(--color-line)]">
          <span className="grid size-14 place-items-center rounded-[18px] bg-bad-subtle text-bad"><RotateCcw aria-hidden className="size-[26px]" /></span>
          <h1 className="m-0 text-[22px] font-extrabold">{t("state.errorTitle")}</h1>
          <p className="m-0 text-[14.5px] font-medium text-fg-muted">{t("state.errorText")}</p>
          <div className="mt-1.5 flex gap-2.5">
            <button type="button" onClick={() => { void course.refetch(); void curriculum.refetch(); }} className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover">
              <RefreshCw aria-hidden className="size-4" />{t("state.retry")}
            </button>
            <Link to={`/courses/${courseId}`} className="inline-flex h-12 items-center rounded-[14px] bg-surface px-5 text-[15px] font-bold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("state.back")}</Link>
          </div>
        </div>
      </Frame>
    );
  }
  const courseData = course.data;
  if (!lesson) {
    return (
      <Frame>
        <p className="mx-auto my-[90px] max-w-[560px] rounded-[22px] bg-surface p-8 text-center text-sm font-semibold text-fg-muted shadow-[0_0_0_1px_var(--color-line)]">
          {t("state.empty")} <Link to={`/courses/${courseId}`} className="font-extrabold text-brand">{t("state.back")}</Link>
        </p>
      </Frame>
    );
  }

  const total = outline.lessons.length;
  const percent = summary?.totalItems ? Math.round(((summary.completedItems ?? 0) / summary.totalItems) * 100) : total ? Math.round((outline.completed.size / total) * 100) : 0;
  const chapterSize = outline.chapters[lesson.chapter - 1]?.lessons.length ?? 0;
  const done = outline.completed.has(lesson.id);
  const data = content.data;
  const lockedMissing = data?.kind === "LOCKED" ? data.missing : outline.locks.get(lesson.id);
  const isLocked = Boolean(lockedMissing?.length) || data?.kind === "LOCKED";
  // narrow screens move previous/next to the pinned bar
  const nav = { onPrev: prev ? () => open(prev.id) : undefined, onNext: next ? () => open(next.id) : undefined, ...(!wide ? { showNav: false } : {}) };
  const media = "mx-auto w-full max-w-[calc((100vh-230px)*16/9)]";
  const canMini = data?.kind === "VIDEO" && Boolean(data.video?.videoUrl);
  const mini = canMini && scrolledPast;
  // phone: top-right under the header (the pinned bar owns the bottom); desktop: bottom-right above the tutor button,
  // or over the lesson's own corner while the tutor column is open
  const miniClass = !wide
    ? "fixed right-3 top-18 z-sticky w-48"
    : cn("fixed bottom-22 z-sticky w-72", agentOpen ? "bottom-5" : "right-5");
  const miniStyle: CSSProperties | undefined = mini && wide && agentOpen ? { left: slim ? 20 : 320 } : undefined;
  const transcriptTracks = data?.kind === "VIDEO" ? readableTracks(data.video?.subtitles) : [];
  const shownTab: Tab = tab === "transcript" && transcriptTracks.length === 0 ? "notes" : tab;
  const submittedAssignment = data?.kind === "ASSIGNMENT" && Boolean(data.submission);

  async function markRead() {
    if (!lesson) return;
    setMarkingRead(true);
    const res = await markItemAsCompleteAction(lesson.id);
    setMarkingRead(false);
    if (!res.success) { addToast(t("article.failed"), "error"); return; }
    await refreshProgress();
  }

  let body;
  const mediaSkeleton = <div className={media}><Skeleton className="aspect-video w-full rounded-[18px]" /></div>;
  if (content.isPending) {
    body = mediaSkeleton;
  } else if (isLocked) {
    const ids = lockedMissing ?? [];
    body = (
      <>
        <LessonHead lesson={lesson} chapterSize={chapterSize} showNav={false} />
        <div className="mt-4">
          <LockedLesson
            lesson={lesson}
            prerequisites={ids.map((id) => byId.get(id)).filter((l): l is NonNullable<typeof l> => Boolean(l)).map((l) => ({ lesson: l, done: outline.completed.has(l.id) }))}
            onOpen={open}
          />
        </div>
      </>
    );
  } else if (content.isError || !data) {
    body = (
      <div role="alert" className="flex flex-col items-center gap-2 rounded-[22px] bg-surface p-8 text-center shadow-[0_0_0_1px_var(--color-line)]">
        <b className="text-lg font-extrabold">{t("state.errorTitle")}</b>
        <button type="button" onClick={() => void content.refetch()} className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand"><RefreshCw aria-hidden className="size-4" />{t("state.retry")}</button>
      </div>
    );
  } else if (data?.kind === "LAB") {
    body = (
      <Suspense fallback={mediaSkeleton}>
        <LabEntry
          key={lesson.id}
          lessonId={lesson.id}
          lesson={lesson}
          chapterSize={chapterSize}
          wide={wide}
          slim={slim}
          setSlim={setOutlineSlim}
          onPrev={nav.onPrev}
          onNext={nav.onNext}
          nextTitle={next?.title}
          onPassed={() => void refreshProgress()}
          onAskTutor={(text: string) => useAgentStore.getState().ask(text)}
        />
      </Suspense>
    );
  } else if (data.kind === "VIDEO") {
    const rule = done ? t("head.rule.done") : videoInfo.total ? t("head.rule.video", { q: videoInfo.total }) : t("head.rule.videoNoQ");
    body = (
      <>
        <div ref={setSlot} className={cn(media, "aspect-video", !wide && "-mx-4 w-auto", !wide && !mini && "[&>div>div]:rounded-none")}>
          <div className={cn(mini ? cn(miniClass, "animate-fade-in motion-reduce:animate-none") : "size-full")} style={miniStyle}>
          <PlayerVideo
            key={lesson.id}
            courseId={courseId}
            lessonId={lesson.id}
            poster={courseData.images?.[0]?.imageUrl}
            video={data.video}
            resumeSeconds={data.resumeSeconds}
            startAt={startAt}
            controlRef={videoControl}
            onNearlyDone={() => window.setTimeout(() => void refreshProgress(), 1500)}
            onQuestions={setVideoInfo}
            mini={mini}
            pip={wide}
            onExpand={backToVideo}
          />
          </div>
        </div>
        <div className={cn(media, "mt-[18px]")}><LessonHead lesson={lesson} chapterSize={chapterSize} rule={rule} aiAssisted={data.video?.aiAssisted} {...nav} /></div>
        <div className={cn(media, "mt-[18px] grid grid-cols-2 gap-3 max-md:grid-cols-1")}>
          {videoInfo.total ? (
            <div className="rounded-2xl bg-amber-50 p-3.5 shadow-[0_0_0_1px_#fde68a]">
              <small className="text-[11px] font-extrabold tracking-[.04em] text-warn-strong">{t("video.cardTitle", { n: videoInfo.total })}</small>
              <b className="mt-1.5 block text-[15px] font-extrabold">{videoInfo.nextAt !== null ? t("video.cardAt", { t: clock(videoInfo.nextAt) }) : t("video.cardAllDone")}</b>
              <p className="m-0 mt-1 text-[13px] font-medium text-fg-muted">{t("video.cardText", { n: videoInfo.total })}</p>
            </div>
          ) : null}
        </div>
      </>
    );
  } else if (data.kind === "ARTICLE") {
    body = (
      <>
        <div className={media}><AskSelection title={lesson.title}><ArticleLesson article={data.article} title={lesson.title} /></AskSelection></div>
        <div className={cn(media, "mt-[18px]")}>
          <LessonHead
            lesson={lesson}
            chapterSize={chapterSize}
            rule={done ? t("head.rule.done") : t("head.rule.article")}
            aiAssisted={data.article?.aiAssisted}
            nextIsPrimary={done}
            actions={done ? (
              <span className="inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-ok-subtle px-3.5 text-sm font-extrabold text-ok-strong"><Check aria-hidden className="size-4" />{t("article.read")}</span>
            ) : (
              <button type="button" disabled={markingRead} onClick={() => void markRead()} className="inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-pop px-4 text-sm font-extrabold text-on-pop shadow-[0_4px_0_var(--color-pop-depth)] disabled:opacity-60">
                <Check aria-hidden className="size-4" />{t("article.markRead")}
              </button>
            )}
            {...nav}
          />
        </div>
      </>
    );
  } else if (data.kind === "QUIZ") {
    body = (
      <div className={media}>
        <LessonHead lesson={lesson} chapterSize={chapterSize} rule={done ? t("head.rule.done") : t("head.rule.submit")} {...nav} />
        <div className="mt-4">
          <QuizLesson
            key={lesson.id}
            courseId={courseId}
            lessonId={lesson.id}
            title={lesson.title}
            courseTitle={courseData.title ?? ""}
            quiz={data.quiz}
            onSubmitted={() => void refreshProgress()}
            onAskTutor={(text) => useAgentStore.getState().ask(text)}
            onNext={next ? () => open(next.id) : undefined}
            nextTitle={next?.title}
          />
        </div>
      </div>
    );
  } else {
    body = (
      <div className={media}>
        <LessonHead lesson={lesson} chapterSize={chapterSize} rule={done ? t("head.rule.done") : submittedAssignment ? t("head.rule.submitted") : t("head.rule.submit")} {...nav} />
        <div className="mt-4">
          <AssignmentLesson key={lesson.id} lessonId={lesson.id} assignment={data.assignment} submission={data.submission} onSubmitted={() => void Promise.all([refreshProgress(), content.refetch()])} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas font-learn text-fg">
      {data?.kind === "LAB" ? <Suspense fallback={null}><LabAgentPage courseId={courseId} lessonId={lesson.id} pageName={lesson.title} /></Suspense> : <AgentPage
        placement="lesson_player"
        pageName={lesson.title}
        context={() => {
          const seconds = tutorPosition();
          return { courseId, lessonId: lesson.id, ...(seconds !== null ? { positionMs: seconds * 1000 } : {}) };
        }}
        onSeek={tutorSeek}
        onOpenQnA={() => setTab("qna")}
      />}
      {/* the wrapper is the sticky element: a sticky header inside a header-sized box would scroll away (D48 fix) */}
      <div className="sticky top-0 z-20">
        <PlayerHeader
          courseTitle={courseData.title ?? ""}
          lesson={lesson}
          chapters={outline.chapters}
          completed={outline.completed}
          percent={percent}
          onOpenOutline={wide && slim ? () => setOutlineSlim(false) : undefined}
          action={lesson ? <StudyAtCampusLink courseId={courseId} lessonId={lesson.id} instructorId={courseData.instructor?.id} /> : null}
        />
      </div>
      <div
        className={cn(
          "grid min-h-[calc(100vh-60px)] grid-cols-[var(--pl)_minmax(0,1fr)] transition-[grid-template-columns] duration-slow ease-standard motion-reduce:transition-none max-lg:grid-cols-1",
        )}
        style={{ ["--pl" as string]: slim ? "0px" : "300px" } as CSSProperties}
      >
        {wide ? (
          // the column clips a panel of fixed width, so the outline slides instead of reflowing while it animates
          <div className="overflow-clip" inert={slim}>
            <div className={cn("h-full w-75 transition-opacity duration-slow ease-standard motion-reduce:transition-none", slim && "opacity-0")}>
              <PlayerJourney chapters={outline.chapters} currentId={lesson.id} completed={outline.completed} items={outline.items} locks={outline.locks} onClose={() => setSlim(true)} onOpen={open} progress={{ done: outline.completed.size, total, percent }} />
            </div>
          </div>
        ) : null}
        <main className={cn("min-w-0 px-7 pb-10 pt-[22px] max-lg:pb-24 max-md:px-4", !wide && "max-md:pt-0 max-lg:pb-32")}>
          {body}
          {!wide && !isLocked ? (
            <button type="button" onClick={() => setOutlineSheet(true)} aria-haspopup="dialog" className={cn(media, "mt-4 flex h-12 items-center gap-3 rounded-md bg-soft px-3.5 text-left text-sm font-semibold")}>
              <BookOpen aria-hidden className="size-4 shrink-0 text-brand" />
              <span className="min-w-0 flex-1 truncate">{outline.chapters[lesson.chapter - 1]?.title ?? t("header.outline")}</span>
              <span className="text-fg-muted">{lesson.index}/{chapterSize}</span>
              <ChevronUp aria-hidden className="size-4 text-fg-subtle" />
            </button>
          ) : null}
          {!isLocked ? (
            <section id="player-qna" className={cn("scroll-mt-20", data?.kind === "LAB" ? "mt-6 w-full" : media, data?.kind !== "LAB" && "mt-[26px]")}>
              <Tabs value={shownTab} onValueChange={(next) => { if (next !== shownTab) emitOwlCue("peek"); setTab(next as Tab); }}>
                <TabsList look="segmented">
                  <TabsTrigger value="notes"><NotebookPen aria-hidden />{t("notes.title")}</TabsTrigger>
                  <TabsTrigger value="qna"><MessagesSquare aria-hidden />{qnaCount === null ? t("qna.title") : t("qna.tab", { n: qnaCount })}</TabsTrigger>
                  {transcriptTracks.length > 0 ? <TabsTrigger value="transcript"><ScrollText aria-hidden />{t("transcript.title")}</TabsTrigger> : null}
                </TabsList>
                <TabsContent value="notes">
                  <LessonNotes
                    courseId={courseId}
                    lessonId={lesson.id}
                    lessonTitle={lesson.title}
                    isVideo={data?.kind === "VIDEO" && Boolean(data.video?.videoUrl)}
                    position={() => (data?.kind === "VIDEO" ? videoControl.current?.time() ?? null : null)}
                    onSeek={(s) => videoControl.current?.seek(s)}
                    textareaId={NOTE_INPUT}
                  />
                </TabsContent>
                <TabsContent value="qna">
                  <LessonQnA courseId={courseId} lessonId={lesson.id} currentUserId={userId} onCount={setQnaCount}
                    linkedQuestionId={params.get("question") ?? undefined}
                    onCloseLinked={() => { if (params.has("question")) setParams((p) => { p.delete("question"); return p; }, { replace: true }); }} />
                </TabsContent>
                {transcriptTracks.length > 0 ? (
                  <TabsContent value="transcript">
                    <LessonTranscript tracks={transcriptTracks} time={tutorPosition} onSeek={canMini ? tutorSeek : undefined} lessonTitle={lesson.title} />
                  </TabsContent>
                ) : null}
              </Tabs>
            </section>
          ) : null}
        </main>
      </div>

      {!wide ? (
        <>
          <BottomSheet open={outlineSheet} onClose={() => setOutlineSheet(false)} label={t("header.outline")} detents={["half", "full"]}>
            <PlayerJourney chapters={outline.chapters} currentId={lesson.id} completed={outline.completed} items={outline.items} locks={outline.locks} onClose={() => setOutlineSheet(false)} onOpen={(id) => { setOutlineSheet(false); open(id); }} progress={{ done: outline.completed.size, total, percent }} inSheet />
          </BottomSheet>
          <StickyActionBar className="md:hidden">
            <Button variant="secondary" size="icon" aria-label={t("head.prev")} disabled={!prev} onClick={() => prev && open(prev.id)}><ChevronLeft /></Button>
            <Button variant="tactile" className="min-w-0 flex-1 justify-between" disabled={!next} onClick={() => next && open(next.id)}>
              <span className="truncate">{next ? `${t("head.next")}: ${next.title}` : t("head.next")}</span><ChevronRight />
            </Button>
          </StickyActionBar>
        </>
      ) : null}

      {armFinished && courseData ? <FinishedStage outfit={outfit} withCertificate={Boolean(courseData.hasCertificate)} /> : null}
      {finishedOpen ? (
        <CourseFinishedDialog
          courseId={courseId}
          courseTitle={courseData.title ?? ""}
          total={total}
          hasCertificate={Boolean(courseData.hasCertificate)}
          passed={Boolean(summary?.isPassed)}
          certificate={certificateOverride ?? certificate.data ?? null}
          onCertificate={(request) => { setCertificateOverride(request); void certificate.refetch(); }}
          onClose={() => setFinishedOpen(false)}
        />
      ) : null}
    </div>
  );
}

/** Not enrolled: back to the course page with a toast (as the old player did, now said in words). */
function NotEnrolled({ courseId }: { courseId: string }) {
  const { t } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  useEffect(() => { addToast(t("state.notEnrolled"), "error"); }, [addToast, t]);
  return <Navigate to={`/courses/${courseId}`} replace />;
}

function Frame({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-canvas px-4 font-learn text-fg">{children}</div>;
}

/** The journey rows, the 16:9 video with title lines, and the tutor. */
function PlayerSkeleton() {
  return (
    <div aria-busy className="min-h-screen bg-canvas font-learn">
      <div className="h-[60px] bg-surface shadow-[0_1px_0_var(--color-line)]" />
      <div className="grid grid-cols-[300px_minmax(0,1fr)] max-lg:grid-cols-[minmax(0,1fr)]">
        <div className="flex flex-col gap-4 bg-surface p-4 max-lg:hidden">
          <Skeleton className="h-3 w-40" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-2.5"><Skeleton className="size-9 rounded-full" /><span className="flex flex-1 flex-col gap-1.5"><Skeleton className="h-3 w-full" /><Skeleton className="h-2.5 w-3/5" /></span></div>
          ))}
        </div>
        <div className="px-7 pt-[22px]">
          <Skeleton className="mx-auto aspect-video w-full max-w-[calc((100vh-230px)*16/9)] rounded-[18px]" />
          <Skeleton className="mt-5 h-3 w-36" />
          <Skeleton className="mt-2.5 h-7 w-[420px] max-w-full" />
        </div>
      </div>
    </div>
  );
}

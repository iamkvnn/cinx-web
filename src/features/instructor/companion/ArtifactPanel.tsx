import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Clapperboard, FileText, History, LoaderCircle, Pause, Play, RefreshCw, Sparkles, TriangleAlert, Video, VolumeX, X } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { useAgentMark } from "@/features/assistant";
import type { AssistantArtifact } from "@/shared/types";
import type { LessonDraft } from "@/shared/api/endpoints/lesson-draft-api";
import { toApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { btn } from "../ui/classes";
import { IconButton, InfoTip } from "../editor/ui/Tip";
import { BuildFailure } from "./BuildFailure";
import { useCompanionCourse } from "./use-course";
import { LESSON_DRAFT_ENTITY } from "../lesson-ai/agent";
import { DraftConflict } from "../lesson-ai/Conflict";
import { blankContent, clock, DEFAULT_VOICE, knownVoice, planOf, totalSeconds, videoBuildView, type Scene } from "../lesson-ai/model";
import { OverflowMark } from "../lesson-ai/OverflowMark";
import { ExportMenu, Provenance } from "../lesson-ai/parts";
import { SceneView } from "../lesson-ai/SceneView";
import type { LayoutSet, LessonStyle } from "../lesson-ai/style/spec";
import { useAiBuilds, useDraftEditor, useDraftRevision, useDraftRevisions, useLessonDraft, useRestoreRevision, useRetryDraft } from "../lesson-ai/queries";
import { VoiceFact } from "../lesson-ai/VoiceFact";
import { DraftScript, Narration } from "./DraftScript";
import { hhmm } from "./time";
import { useCompanion } from "./store";
import { ReattachMark } from "./style/ReattachMark";
import { useCourseStyle } from "./style/queries";
import { useAttachBuild } from "./use-build";
import { useFileExport } from "./use-file-export";


/** The scenes CozX has just changed: the draft's own list and the agent's mark of its last turn. */
function useChanged(draft: LessonDraft) {
  const mark = useAgentMark(LESSON_DRAFT_ENTITY, draft.id);
  return useMemo(() => new Set([...(mark ? mark.keys : []), ...draft.changed]), [mark, draft.changed]);
}

const KindIcon = ({ draft }: { draft: Pick<LessonDraft, "lessonType"> }) => (draft.lessonType === "ARTICLE" ? <FileText /> : <Video />);

/** The artifact as a card in the chat: what it is, how far it got, and the way to open it. */
export function ArtifactCard({ courseId, data }: { courseId: string; data: AssistantArtifact }) {
  const { t } = useTranslation("studio");
  const { selection, openLesson } = useCompanionCourse(courseId);
  const art = useCompanion((s) => s.art);
  const writingNow = useCompanion((s) => s.writing);
  const draft = useLessonDraft(courseId, data.lessonId).data;
  const courseStyle = useCourseStyle(courseId).data;
  const here = selection?.kind === "lesson" && selection.lessonId === data.lessonId;
  const open = art !== "closed" && here;
  const scenes = draft?.scenes ?? [];
  const writing = (draft?.status ?? data.status) === "DRAFTING";
  const total = writingNow?.total ?? data.sceneCount;
  const isArticle = (draft?.lessonType ?? "VIDEO") === "ARTICLE";
  const toggle = () => {
    if (open) return useCompanion.getState().set({ art: "closed" });
    if (!here) openLesson(data.lessonId);
    useCompanion.getState().openDraft();
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      className={cn(
        "group flex w-full items-center gap-3 rounded-xl bg-surface p-2.5 text-left shadow-xs ring-1 ring-line transition-[box-shadow,background-color] duration-fast hover:bg-canvas hover:ring-brand/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 animate-fade-up motion-reduce:animate-none",
        open && "bg-brand-subtle/40 ring-brand/40",
      )}
    >
      <span className="relative w-24 shrink-0 overflow-hidden rounded-md ring-1 ring-line">
        {scenes[0] ? <SceneView scene={scenes[0]} style={courseStyle?.style} lessonSet={draft?.layoutSet} assets={courseStyle?.assets} still /> : <span className="block aspect-video animate-pulse bg-soft motion-reduce:animate-none" />}
        <span aria-hidden className="absolute bottom-1 left-1 grid size-5 place-items-center rounded-sm bg-ink/80 text-white [&_svg]:size-3">{isArticle ? <FileText /> : <Video />}</span>
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-sm font-bold text-fg">{data.title}</b>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-muted tabular-nums">
          {writing ? <LoaderCircle aria-hidden className="size-3 shrink-0 animate-spin text-ai motion-reduce:animate-none" /> : <Sparkles aria-hidden className="size-3 shrink-0 text-ai" />}
          <span className="truncate">
            {writing
              ? t("companion.status.writing", { n: Math.max(1, writingNow?.done ?? scenes.length), total })
              : t("companion.art.cardMeta", { scenes: draft?.scenes.length ?? data.sceneCount, length: clock(draft ? totalSeconds(draft.scenes) : data.seconds), version: draft?.version ?? data.version, context: isArticle ? "article" : undefined })}
          </span>
        </span>
      </span>
      <span className="shrink-0 rounded-ctl px-2 py-1 text-xs font-bold text-brand group-hover:bg-brand-subtle">{open ? t("companion.art.opened") : t("companion.art.open")}</span>
    </button>
  );
}

function VersionMenu({ draft, shown }: { draft: LessonDraft; shown: number }) {
  const { t, i18n } = useTranslation("studio");
  const revisions = useDraftRevisions(draft.id, draft.version);
  const set = useCompanion((s) => s.set);
  const list = useMemo(() => {
    const items = revisions.data ?? [];
    const current = items.some((item) => item.version === draft.version)
      ? []
      : [{ version: draft.version, actor: draft.changed.length ? ("agent" as const) : ("instructor" as const), summary: null, sceneCount: draft.scenes.length, seconds: draft.seconds, createdAt: draft.updatedAt }];
    return [...current, ...items].sort((a, b) => b.version - a.version);
  }, [revisions.data, draft]);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="inline-flex h-6 items-center gap-1 rounded-sm px-1.5 text-xs font-semibold text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3">
          <History aria-hidden />{t("companion.art.version", { n: shown })}<ChevronDown aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-72 p-1">
        {revisions.isError ? <p className="m-0 px-2 py-2 text-xs text-fg-subtle">{t("companion.art.versionsFailed")}</p> : null}
        {list.map((v) => (
          <DropdownMenuItem key={v.version} onSelect={() => set({ version: v.version === draft.version ? null : v.version })} className="flex items-start gap-2.5 px-2 py-2">
            <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums", v.actor === "agent" ? "bg-ai-subtle text-ai" : "bg-soft text-fg-muted")}>{v.version}</span>
            <span className="min-w-0 flex-1">
              <b className="block text-xs font-bold text-fg">{v.summary ?? t(`companion.art.v.${v.actor === "agent" ? (v.version === 1 ? "drafted" : "agent") : "instructor"}`)}</b>
              <span className="block text-xs text-fg-subtle">{t(v.actor === "agent" ? "companion.art.byCozx" : "companion.art.byYou", { at: hhmm(v.createdAt, i18n.language) })}</span>
            </span>
            {v.version === shown ? <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-brand" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface ViewProps {
  draft: LessonDraft;
  /** the lesson's title, for the page frame */
  title: string;
  /** what the panel shows: the draft's scenes, or an older version's */
  scenes: Scene[];
  readOnly: boolean;
  changed: Set<string>;
  onNarration: (id: string, text: string) => void;
}

function useWritingTotal(draft: LessonDraft, shown: number) {
  const writing = useCompanion((s) => s.writing);
  return draft.status === "DRAFTING" ? Math.max(writing?.total ?? shown, shown) : shown;
}

/** One scene of the strip under the stage: its frame, its number and length, and the marks CozX's edit and "chữ tràn" put on it. */
function StripScene({ scene, index, active, changed, style, lessonSet, assets, timed, onPick }: { timed: boolean; scene: Scene; index: number; active: boolean; changed: boolean; style?: LessonStyle; lessonSet?: LayoutSet | null; assets?: Record<string, string>; onPick: () => void }) {
  const { t } = useTranslation("studio");
  const [overflowing, setOverflowing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // the strip scrolls sideways: bring the scene on the stage into view, as the player moves on
  useEffect(() => {
    if (active) button.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return (
    <button ref={button} type="button" onClick={onPick} aria-current={active || undefined} className={cn("relative block w-28 overflow-hidden rounded-md ring-1 ring-line transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50", active && "ring-2 ring-brand")}>
      <SceneView scene={scene} style={style} lessonSet={lessonSet} assets={assets} still onOverflowChange={setOverflowing} />
      <span className="flex items-center justify-between bg-surface px-1.5 py-0.5 text-xs font-semibold tabular-nums text-fg-muted">
        <span>{index + 1}</span>
        {overflowing ? <OverflowMark compact /> : null}
        {changed ? <Sparkles aria-label={t("companion.draft.justEdited")} className="size-3 text-ai" /> : null}
        {timed ? <span className="whitespace-nowrap">{t("companion.sceneSeconds", { seconds: scene.seconds })}</span> : null}
      </span>
    </button>
  );
}

/** Plays a video draft without sound: each scene stays up for its own length, since the voice is only made at export. */
function ScenePlayer({ scenes, active, voice, disabled }: { scenes: Scene[]; active: number; voice: string; disabled: boolean }) {
  const { t } = useTranslation("studio");
  const set = useCompanion((s) => s.set);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState({ id: "", seconds: 0 });
  const scene = scenes[active];
  const elapsed = scene && played.id === scene.id ? played.seconds : 0;
  const length = totalSeconds(scenes);
  const at = scenes.slice(0, active).reduce((sum, s) => sum + s.seconds, 0) + elapsed;
  const last = active === scenes.length - 1;
  const Icon = playing ? Pause : Play;

  useEffect(() => {
    if (!playing || disabled || !scene) return;
    const timer = setTimeout(() => {
      const next = elapsed + 1;
      if (next < scene.seconds) return setPlayed({ id: scene.id, seconds: next });
      if (last) {
        setPlayed({ id: scene.id, seconds: scene.seconds });
        return setPlaying(false);
      }
      setPlayed({ id: "", seconds: 0 });
      set({ scene: active + 1 });
    }, 1000);
    return () => clearTimeout(timer);
  }, [playing, disabled, scene, elapsed, last, active, set]);

  const toggle = () => {
    if (!playing && last && scene && elapsed >= scene.seconds) {
      setPlayed({ id: "", seconds: 0 });
      set({ scene: 0 });
    }
    setPlaying(!playing);
  };
  return (
    <div className="flex items-center gap-3">
      <button type="button" disabled={disabled} onClick={toggle} aria-label={playing ? t("lessonAi.pause") : t("lessonAi.play")} className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50 [&_svg]:size-4"><Icon aria-hidden /></button>
      <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-soft"><span className="block h-full rounded-full bg-brand" style={{ width: `${length ? (at / length) * 100 : 0}%` }} /></span>
      <span className="shrink-0 text-xs font-medium tabular-nums text-fg-muted">{clock(at)} / {clock(length)}</span>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-fg-muted [&>svg]:size-3.5">
        <VolumeX aria-hidden />
        <span className="max-sm:hidden">{t("companion.art.silent")}</span>
        <InfoTip label={t("companion.art.silent")} text={t("companion.art.silentHint", { voice: t(`lessonAi.voice.names.${voice}`) })} />
      </span>
    </div>
  );
}

/** "Xem thử": the scene large, its transport, the strip of scenes, and the words of the scene shown. */
function Preview({ draft, title, scenes, readOnly, changed, onNarration, wide }: ViewProps & { wide: boolean }) {
  const { t } = useTranslation("studio");
  const courseStyle = useCourseStyle(draft.courseId).data;
  const picked = useCompanion((s) => s.scene);
  const set = useCompanion((s) => s.set);
  const writing = draft.status === "DRAFTING";
  const total = useWritingTotal(draft, scenes.length);
  const active = writing ? Math.max(0, scenes.length - 1) : Math.min(picked, scenes.length - 1);
  const scene = scenes[active];
  const [overflowing, setOverflowing] = useState(false);
  const voice = knownVoice(draft.voice) ? draft.voice : DEFAULT_VOICE;
  return (
    <div className={cn("mx-auto flex w-full flex-col gap-4", wide ? "max-w-5xl" : "max-w-3xl")}>
      {/* the stage stops at the height that still leaves the strip and the narration in view (16:9 of that height) */}
      <div className="mx-auto w-full overflow-hidden rounded-xl bg-ink shadow-md ring-1 ring-line" style={{ maxWidth: "max(360px, calc((100dvh - 440px) * 16 / 9))" }}>
        {scene ? <SceneView key={scene.id} scene={scene} style={courseStyle?.style} lessonSet={draft.layoutSet} assets={courseStyle?.assets} page={{ index: active, total: Math.max(total, scenes.length), lessonTitle: title }} onOverflowChange={setOverflowing} /> : <div className="aspect-video animate-pulse bg-soft motion-reduce:animate-none" />}
      </div>
      {draft.lessonType === "ARTICLE" ? null : <ScenePlayer key={draft.id} scenes={scenes} active={active} voice={voice} disabled={writing} />}
      <ol aria-label={t("companion.art.scenes")} className="m-0 flex list-none gap-2 overflow-x-auto p-0 pb-1 scrollbar-thin">
        {scenes.map((s, index) => (
          <li key={s.id} className="shrink-0">
            <StripScene timed={draft.lessonType !== "ARTICLE"} scene={s} index={index} active={index === active} changed={changed.has(s.id) && !writing} style={courseStyle?.style} lessonSet={draft.layoutSet} assets={courseStyle?.assets} onPick={() => set({ scene: index })} />
          </li>
        ))}
        {writing ? Array.from({ length: Math.max(0, total - scenes.length) }, (_, i) => <li key={`s-${i}`} className="aspect-video w-28 shrink-0 animate-pulse rounded-md bg-soft motion-reduce:animate-none" />) : null}
      </ol>
      {scene ? (
        <section className="rounded-xl bg-canvas px-4 py-3.5">
          <div className="flex items-center gap-2 text-xs text-fg-subtle">
            <b className="font-bold text-fg-muted tabular-nums">{t("companion.art.sceneN", { n: active + 1 })}</b>
            <b className="min-w-0 flex-1 truncate font-bold text-fg">{scene.heading}</b>
            {changed.has(scene.id) && !writing ? <span className="inline-flex shrink-0 items-center gap-1 font-bold text-ai"><Sparkles aria-hidden className="size-3" />{t("companion.draft.justEdited")}</span> : null}
            <ReattachMark scene={scene} />
            {overflowing ? <OverflowMark /> : null}
          </div>
          <Narration scene={scene} readOnly={readOnly || writing} onChange={onNarration} className="mt-1.5" />
          <div className="mt-2 flex flex-wrap gap-1.5"><Provenance scene={scene} /></div>
        </section>
      ) : null}
    </div>
  );
}

interface HeadProps {
  draft: LessonDraft;
  title: string;
  shown: number;
  saveState: "idle" | "saving" | "saved" | "error";
  onRetry: () => void;
}

/** The panel's head: what the artifact is, its version, its two views, expand (over the chat) and close. */
function Head({ draft, title, shown, saveState, onRetry }: HeadProps) {
  const { t } = useTranslation("studio");
  const artTab = useCompanion((s) => s.artTab);
  const writingNow = useCompanion((s) => s.writing);
  const set = useCompanion((s) => s.set);
  const writing = draft.status === "DRAFTING";
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-3">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-subtle text-brand [&_svg]:size-4"><KindIcon draft={draft} /></span>
      <div className="min-w-0 flex-1">
        <b className="block truncate text-sm font-bold leading-tight text-fg">{title}</b>
        <span className="flex items-center gap-1 text-xs text-fg-subtle">
          {writing ? (
            <span className="inline-flex items-center gap-1 font-semibold text-ai"><LoaderCircle aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />{t("companion.status.writing", { n: Math.max(1, writingNow?.done ?? draft.scenes.length), total: writingNow?.total ?? draft.scenes.length })}</span>
          ) : (
            <>
              <span className="max-sm:hidden">{t("companion.art.kind", { context: draft.lessonType === "ARTICLE" ? "article" : undefined })}</span>
              <VersionMenu draft={draft} shown={shown} />
              {saveState === "saving" ? <span className="text-fg-subtle">{t("lessonAi.saving")}</span> : null}
              {saveState === "error" ? <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-semibold text-bad-strong underline underline-offset-2"><RefreshCw aria-hidden className="size-3" />{t("lessonAi.saveFailed")} · {t("lessonAi.retry")}</button> : null}
            </>
          )}
        </span>
      </div>
      <div role="tablist" aria-label={t("companion.art.views")} className="flex shrink-0 gap-0.5 rounded-lg bg-canvas p-0.5">
        {(["preview", "script"] as const).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={artTab === key} onClick={() => set({ artTab: key })} className={cn("h-7 rounded-md px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", artTab === key ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}>
            {t(`companion.art.tab.${key}`)}
          </button>
        ))}
      </div>
      <IconButton label={t("companion.art.close")} keys="Esc" icon={X} onClick={() => set({ art: "closed" })} />
    </header>
  );
}

type FootProps = { courseId: string; draft: LessonDraft; title: string; scenes: Scene[]; flush: (requireSaved?: boolean) => Promise<void>; onVoice: (id: string) => void };

/** The foot: what a build costs and the one action this lesson type has; progress while it builds. */
function Foot(props: FootProps) {
  if (props.draft.status !== "OPEN") return null;
  return props.draft.lessonType === "ARTICLE" ? <ArticleFoot {...props} /> : <VideoFoot {...props} />;
}

function ArticleFoot({ courseId, draft, title, scenes, flush }: FootProps) {
  const { t } = useTranslation("studio");
  const builds = useAiBuilds(courseId, draft.lessonId);
  const exporter = useFileExport({ courseId, lessonId: draft.lessonId, lessonTitle: title, draft, scenes: draft.scenes, flush });
  const plan = planOf(builds.data?.allowance);
  const seconds = totalSeconds(scenes);
  return (
    <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-line bg-surface px-4 py-3">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-canvas text-fg-muted [&_svg]:size-4"><FileText /></span>
      <span className="min-w-0 flex-1 truncate text-xs text-fg-muted tabular-nums">{t("companion.draft.factsArticle", { scenes: scenes.length })}</span>
      {exporter.running ? (
        <button type="button" className={btn("ghost", "sm")} onClick={() => exporter.open(exporter.running!.format)}>
          <LoaderCircle aria-hidden className="animate-spin text-brand motion-reduce:animate-none" />{t("companion.draft.building", { percent: exporter.running.percent, context: "article" })}
        </button>
      ) : (
        <>
          {exporter.made ? (
            <button type="button" className={btn("ghost", "sm")} onClick={() => exporter.open(exporter.made!.format, exporter.made!.id)}>{t("lessonAi.madeFile")}</button>
          ) : null}
          <ExportMenu plan={plan} seconds={seconds} lessonType="ARTICLE" allowanceError={builds.isError}
            retryAllowance={() => void builds.refetch()} onPick={(format) => exporter.open(format)} />
        </>
      )}
      {exporter.dialog}
    </footer>
  );
}

function VideoFoot({ courseId, draft, scenes, flush, onVoice }: FootProps) {
  const { t } = useTranslation("studio");
  const builds = useAiBuilds(courseId, draft.lessonId);
  const { attach, state: attaching } = useAttachBuild(courseId, draft.lessonId);
  const plan = planOf(builds.data?.allowance);
  const seconds = totalSeconds(scenes);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const voice = knownVoice(draft.voice) ? draft.voice : DEFAULT_VOICE;

  const review = async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await flush(true);
      useCompanion.getState().requestBuild({ courseId, draftId: draft.id, lessonId: draft.lessonId, seconds, voice });
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };
  const videos = builds.data?.builds.filter((b) => b.kind === "VIDEO" && b.draftId === draft.id) ?? [];
  const view = videoBuildView(videos, draft);
  return (
    <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-line bg-surface px-4 py-3">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-canvas text-fg-muted [&_svg]:size-4"><Clapperboard /></span>
      <span className="min-w-0 flex-1 truncate text-xs text-fg-muted tabular-nums">
        <Trans t={t} i18nKey={plan.known && plan.video ? "companion.draft.facts" : "companion.draft.factsShort"}
          values={{ scenes: scenes.length, length: clock(seconds), left: plan.minutesLeft, total: plan.minutesTotal }}
          components={{ voice: <VoiceFact value={voice} onChange={onVoice} /> }} />
      </span>
      {saveFailed ? <span role="alert" className="text-sm text-bad-strong">{t("lessonAi.buildSaveError")}</span> : null}
      {view?.state === "failed" ? <BuildFailure build={view.build} /> : null}
      <BuildAction builds={builds} view={view} draft={draft} saving={saving} attaching={attaching} onAttach={attach} onReview={() => void review()} />
    </footer>
  );
}

/** The one action of a video lesson, by where its build stands. */
function BuildAction({ builds, view, draft, saving, attaching, onAttach, onReview }: {
  builds: ReturnType<typeof useAiBuilds>; view: ReturnType<typeof videoBuildView>; draft: LessonDraft; saving: boolean;
  attaching: ReturnType<typeof useAttachBuild>["state"]; onAttach: ReturnType<typeof useAttachBuild>["attach"]; onReview: () => void;
}) {
  const { t } = useTranslation("studio");
  if (builds.isError) return <button type="button" className={btn("ghost", "sm")} onClick={() => void builds.refetch()}>{t("lessonAi.buildLoadError")}</button>;
  if (builds.isPending) return <span role="status">{t("lessonAi.buildSync")}</span>;
  if (view?.state === "running") {
    return <span className="inline-flex h-8 items-center gap-2 text-xs font-bold text-brand"><LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />{t("companion.draft.building", { percent: view.build.percent })}</span>;
  }
  const newest = builds.data?.builds.find((b) => b.kind === "VIDEO" && b.draftId === draft.id);
  if (newest?.status === "ATTACHED" && draft.version <= newest.draftVersion) {
    return <span className="inline-flex h-8 items-center gap-1.5 text-xs font-bold text-ok-strong"><Check aria-hidden className="size-4" />{t("companion.resultTitle")}</span>;
  }
  if (view?.state === "ready") {
    return <button type="button" className={btn("primary", "sm")} disabled={attaching === "running"} onClick={() => void onAttach(view.build)}><Video aria-hidden />{t("lessonAi.attach")}</button>;
  }
  return (
    <button type="button" className={btn("primary", "sm")} disabled={saving} onClick={onReview}>
      <Video aria-hidden />{t(view?.state === "failed" ? "lessonAi.buildAgain" : "lessonAi.buildReview")}
    </button>
  );
}

/** The panel's body once the draft is read: the old-version strip, the two views, the foot. */
function Loaded({ courseId, draft, title, width }: { courseId: string; draft: LessonDraft; title: string; width: number }) {
  const { t, i18n } = useTranslation("studio");
  const artTab = useCompanion((s) => s.artTab);
  const version = useCompanion((s) => s.version);
  const focus = useCompanion((s) => s.focus);
  const set = useCompanion((s) => s.set);
  const editor = useDraftEditor(draft, () => blankContent(t("lessonAi.newScene"), t("lessonAi.newLine")));
  const restore = useRestoreRevision(draft);
  // a failed draft is written again from its approved outline, not asked for from scratch
  const retry = useRetryDraft(courseId, draft.lessonId);
  const changed = useChanged(draft);
  const viewing = version !== null && version !== draft.version ? version : null;
  const older = useDraftRevision(draft.id, viewing);
  const scenes = viewing === null ? draft.scenes : older.data?.scenes ?? [];
  const revisions = useDraftRevisions(draft.id, draft.version);
  const what = (revisions.data ?? []).find((item) => item.version === viewing);

  // "Xem" on a change card names a scene: the panel moves to it once the draft has it
  useEffect(() => {
    if (!focus) return;
    const at = draft.scenes.findIndex((scene) => scene.id === focus);
    set(at >= 0 ? { scene: at, focus: null } : { focus: null });
  }, [focus, draft.scenes, set]);

  const doRestore = () => {
    if (viewing === null) return;
    restore.mutate({ revision: viewing }, { onSuccess: () => set({ version: null }) });
  };
  function failureText() {
    switch (draft.error) {
      case "VALIDATION_FAILED": {
        const match = /^Scene (\d+):\s*(.+)/i.exec(draft.reason ?? "");
        if (!match) return t("lessonAi.draftOutline");
        // the server's reason is the model's feedback, in English: only its source rule means something to the instructor
        const noSource = /requires (supporting course passages|course materials)/i.test(match[2]);
        return t(noSource ? "lessonAi.draftNoSource" : "lessonAi.draftValidation", { scene: match[1] });
      }
      case "QUOTA_EXCEEDED": return t("lessonAi.retryNoCredits");
      case "MODEL_KEY_INVALID": return t("lessonAi.draftKeyInvalid");
      case "MODEL_KEY_LIMIT": return t("lessonAi.draftKeyLimit");
      case "CAPABILITY_DISABLED": return t("lessonAi.draftDisabled");
      case "TIMEOUT": return t("lessonAi.draftTimeoutText");
      default: return t(draft.error?.startsWith("MODEL_KEY_") ? "lessonAi.draftKeyError" : "lessonAi.draftFailedText");
    }
  }
  const retryProblem = toApiError(retry.error);
  const reset = retryProblem?.body.resetsAt;
  const resetDate = reset && Number.isFinite(Date.parse(reset))
    ? new Date(reset).toLocaleDateString(i18n.language, { timeZone: "Asia/Ho_Chi_Minh" }) : null;
  const conflictOnRestore = restore.isError && toApiError(restore.error)?.status === 409;

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <Head draft={draft} title={title} shown={viewing ?? draft.version} saveState={editor.state} onRetry={editor.retry} />
      {viewing !== null ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 bg-warn-subtle px-4 py-2 text-xs text-warn-strong">
          <History aria-hidden className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 font-semibold max-sm:basis-[calc(100%-24px)]">{t("companion.art.oldBanner", { n: viewing, what: what?.summary ?? t(`companion.art.v.${what?.actor === "agent" ? "agent" : "instructor"}`) })}</span>
          <button type="button" onClick={() => set({ version: null })} className="inline-flex h-7 items-center rounded-ctl px-2 font-bold hover:bg-warn/15">{t("companion.art.latest")}</button>
          <button type="button" disabled={restore.isPending || older.isPending} onClick={doRestore} className="inline-flex h-7 items-center rounded-ctl bg-surface px-2.5 font-bold text-fg ring-1 ring-line hover:bg-soft disabled:opacity-60">{t("companion.art.restore")}</button>
          {restore.isError ? <span role="alert" className="basis-full font-semibold text-bad-strong">{t(conflictOnRestore ? "companion.restoreConflict" : "companion.restoreFailed")}</span> : null}
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 scrollbar-thin max-sm:px-3">
        {draft.status === "FAILED" ? (
          <div className="mx-auto mb-4 max-w-xl">
            <p role="alert" className="m-0 mx-auto flex max-w-xl items-start gap-2 text-sm leading-relaxed text-fg-muted [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-bad-strong"><TriangleAlert aria-hidden />{failureText()}</p>
            {scenes.length > 0 ? <p className="m-0 mt-1 text-sm text-fg-muted">{t("lessonAi.draftKept")}</p> : null}
            <button type="button" disabled={retry.isPending || draft.error === "CAPABILITY_DISABLED"} onClick={() => retry.mutate(draft.id)} className={cn(btn("ghost", "sm"), "mt-3")}><RefreshCw aria-hidden />{t("lessonAi.retry")}</button>
            {retry.isError ? <p role="alert" className="m-0 mt-2 text-sm font-semibold text-bad-strong">{retryProblem?.code === "QUOTA_EXCEEDED"
              ? resetDate ? t("lessonAi.creditsReset", { date: resetDate }) : t("lessonAi.retryNoCredits")
              : t("lessonAi.startFailed")}</p> : null}
          </div>
        ) : null}
        {draft.status === "FAILED" && scenes.length === 0 ? null : artTab === "preview" ? (
          <Preview draft={draft} title={title} scenes={scenes} readOnly={viewing !== null || draft.status === "FAILED"} changed={changed} onNarration={editor.ops.narration} wide={width > 900} />
        ) : (
          <div className={cn("mx-auto w-full", width > 900 ? "max-w-4xl" : "max-w-3xl")}>
            <DraftScript draft={draft} scenes={scenes} readOnly={viewing !== null || draft.status !== "OPEN"} changed={changed} onNarration={editor.ops.narration} />
          </div>
        )}
      </div>
      {viewing === null ? <Foot courseId={courseId} draft={draft} title={title} scenes={scenes} flush={editor.flush} onVoice={editor.ops.voice} /> : null}
      {editor.conflict ? <DraftConflict onKeep={editor.keep} onReload={() => void editor.reload()} /> : null}
    </div>
  );
}

function PanelBody({ courseId, lessonId, width }: { courseId: string; lessonId: string; width: number }) {
  const { t } = useTranslation("studio");
  const { lessons } = useCompanionCourse(courseId);
  const query = useLessonDraft(courseId, lessonId);
  const draft = query.data;
  const title = lessons.find((lesson) => lesson.id === lessonId)?.title ?? draft?.brief ?? "";
  if (draft) return <Loaded key={draft.id} courseId={courseId} draft={draft} title={title} width={width} />;
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-3">
        <b className="min-w-0 flex-1 truncate text-sm font-bold text-fg">{title}</b>
        <IconButton label={t("companion.art.close")} keys="Esc" icon={X} onClick={() => useCompanion.getState().set({ art: "closed" })} />
      </header>
      {query.isError ? (
        <div role="alert" className="grid flex-1 place-content-center justify-items-center gap-3 p-6 text-center">
          <b className="text-sm font-bold text-fg">{t("lessonAi.loadFailed")}</b>
          <p className="m-0 max-w-72 text-xs leading-relaxed text-fg-muted">{t("lessonAi.loadFailedText")}</p>
          <button type="button" className={btn("ghost", "sm")} onClick={() => void query.refetch()}><RefreshCw aria-hidden />{t("lessonAi.retry")}</button>
        </div>
      ) : (
        <div aria-busy className="flex-1 p-5"><span className="skeleton block h-72 w-full rounded-lg" /></div>
      )}
    </div>
  );
}

const MIN_DOCKED_W = 400;

/**
 * The artifact beside CozX's chat: a column between the lesson tree and the chat that covers the lesson while open.
 * A phone gets the whole screen. It shows the open lesson's draft; a lesson with none has no panel.
 */
export function ArtifactLayer({ courseId, lessonId, title, columnRight, left, phone }: { courseId: string; lessonId: string | undefined; title: string; columnRight: number; left: number; phone: boolean }) {
  const art = useCompanion((s) => s.art);
  const set = useCompanion((s) => s.set);
  const [viewport, setViewport] = useState(() => window.innerWidth);
  const exists = useLessonDraft(courseId, lessonId ?? "", Boolean(lessonId) && art !== "closed");
  useEffect(() => {
    const resize = () => setViewport(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  // Escape closes the panel, outside text fields and menus
  useEffect(() => {
    if (art === "closed") return;
    const key = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (el?.closest("input, textarea, [contenteditable=true], [role=menu], [role=dialog]")) return;
      if (event.key === "Escape") set({ art: "closed" });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [art, set]);
  if (art === "closed" || !lessonId || (exists.isSuccess && exists.data === null)) return null;
  // fills the space between the tree and CozX's column, on the same top, bottom and gap as both
  const width = Math.max(viewport - left - columnRight, 0);
  // too little room between them (a 1024px screen) reads as a phone: the draft takes the whole screen
  if (phone || width < MIN_DOCKED_W) {
    return (
      <div role="dialog" aria-modal="true" aria-label={title} data-audit-overlay className="fixed inset-0 z-overlay flex bg-canvas animate-fade-in motion-reduce:animate-none">
        <div className="min-w-0 flex-1"><PanelBody courseId={courseId} lessonId={lessonId} width={viewport} /></div>
      </div>
    );
  }
  return (
    <div data-audit-overlay className="fixed bottom-3 top-17 z-overlay rounded-xl bg-surface shadow-xs ring-1 ring-line animate-drawer-in motion-reduce:animate-none" style={{ left, right: columnRight }}>
      <div className="h-full overflow-hidden rounded-xl"><PanelBody courseId={courseId} lessonId={lessonId} width={width} /></div>
    </div>
  );
}

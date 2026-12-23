import { useCallback, useEffect, useRef, useState, type ComponentProps, type RefObject } from "react";
import type { TFunction } from "i18next";
import { CircleCheck, Download, FileText, Hourglass, LoaderCircle, Presentation, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ArticleLessonApi } from "@/shared/api/endpoints/course-api";
import { cn } from "@/shared/lib/utils";
import { orNull404 } from "../editor/editor-data";
import { StudioDialog } from "../ui/StudioDialog";
import { btn, label } from "../ui/classes";
import { Select } from "../editor/ui/settings";
import { clock, DEFAULT_VOICE, isUnsourced, knownVoice, OWN_VOICE, shortDay, totalSeconds, type PlanAllowance, type Scene } from "./model";
import type { ExportFormat } from "./parts";
import { previewView } from "./preview-view";
import { SceneView } from "./SceneView";
import type { LayoutSet, LessonStyle } from "./style/spec";
import { VoiceDialog } from "./VoiceDialog";
import { VoicePicker } from "./VoicePicker";
import { useInstructorVoice } from "./voice-queries";

/** Where the made file goes; `replace` once the instructor has been told the lesson already has one. */
export type Destination = { mode: "this"; replace: boolean } | { mode: "new" } | { mode: "existing"; lessonId: string; replace: boolean } | { mode: "download" };

/** What an export is doing once confirmed: waiting on the build, finished, or failed at one of its three requests. */
export type ExportPhase = { kind: "idle" } | { kind: "working"; percent: number } | { kind: "done"; attached: boolean; pdfUrl?: string; pptxUrl?: string } | { kind: "failed"; reason: "start" | "build" | "attach" };

interface ExportDialogProps {
  format: ExportFormat;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  lessonType: "VIDEO" | "ARTICLE";
  scenes: Scene[];
  /** the course's style and the images it names; the default look while unread */
  style?: LessonStyle | null;
  /** the lesson's own layout set, over the course's */
  lessonSet?: LayoutSet | null;
  assets?: Record<string, string>;
  plan: PlanAllowance;
  voice: string;
  /** the course's other ARTICLE lessons, where slides or a reading can go */
  readingLessons: { id: string; title: string }[];
  phase: ExportPhase;
  /** the file is already made: confirming only attaches it */
  made?: boolean;
  /** the confirm request is on its way */
  busy: boolean;
  onShowScene: (id: string) => void;
  onConfirm: (options: { voice: string; destination: Destination }) => void;
  onClose: () => void;
  /** closes the dialog and the workspace once a file is attached */
  onDone: () => void;
}

const TITLE = { video: "lessonAi.exportVideoTitle", slides: "lessonAi.exportSlidesTitle", pdf: "lessonAi.exportPdfTitle" } as const;
const FAILURE = { start: "lessonAi.startBuildFailed", attach: "lessonAi.attachFailed", build: "lessonAi.exportFailedText" } as const;

function actionLabel(t: TFunction<"studio">, { format, made, download, minutes }: { format: ExportFormat; made: boolean; download: boolean; minutes: number }) {
  if (made) return t(download ? "lessonAi.getFile" : "lessonAi.attach");
  if (format === "video") return t("lessonAi.exportVideoAction", { minutes });
  return t(format === "slides" ? "lessonAi.exportSlidesAction" : "lessonAi.exportPdfAction");
}

const numbered = (scenes: Scene[]) => scenes.map((scene, index) => ({ scene, index }));

/** "chữ tràn": every scene is drawn once off screen, and the ones whose text still overflows are listed (BR-AIS-32). */
function useOverflow(scenes: Scene[]) {
  const [overflowing, setOverflowing] = useState<ReadonlySet<string>>(new Set());
  const markOverflow = useCallback((id: string, over: boolean) => setOverflowing((now) => {
    if (now.has(id) === over) return now;
    const next = new Set(now);
    if (over) next.add(id);
    else next.delete(id);
    return next;
  }), []);
  return { overflowed: numbered(scenes).filter(({ scene }) => overflowing.has(scene.id)), markOverflow };
}

/** Where slides or a reading go, and whether the lesson picked already has a file. */
function useDestination({ format, courseId, lessonId, lessonType, readingLessons, done }: Pick<ExportDialogProps, "format" | "courseId" | "lessonId" | "lessonType" | "readingLessons"> & { done: boolean }) {
  // slides are a handout: they replace a lesson's file only when the instructor asks
  const [mode, setMode] = useState<Destination["mode"]>(format === "slides" ? "download" : lessonType === "ARTICLE" ? "this" : "new");
  const [existing, setExisting] = useState(readingLessons[0]?.id ?? "");
  const picked = { this: lessonId, existing, new: "", download: "" }[mode];
  const target = format === "video" || done ? "" : picked;
  const targetFile = useQuery({
    queryKey: ["studio", "export-target", courseId, target],
    queryFn: ({ signal }) => orNull404(() => ArticleLessonApi.getArticleByLessonId(courseId, target, { signal })),
    enabled: !!target,
    gcTime: 0,
  });
  const replaces = !!targetFile.data?.articleUrl;
  const value: Destination = mode === "existing" ? { mode, lessonId: existing, replace: replaces } : mode === "this" ? { mode, replace: replaces } : { mode };
  const incomplete = (mode === "existing" && !existing) || (!!target && targetFile.isPending);
  return { mode, setMode, existing, setExisting, replaces, value, incomplete };
}

type DestinationState = ReturnType<typeof useDestination>;

function LimitAlert({ overCap, seconds, need, plan }: { overCap: boolean; seconds: number; need: number; plan: PlanAllowance }) {
  const { t, i18n } = useTranslation("studio");
  return (
    <div role="alert" className="flex items-start gap-3 rounded-md border border-warn/50 bg-warn-subtle p-3">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-ctl bg-surface text-warn-strong [&_svg]:size-4"><Hourglass /></span>
      <div className="grid gap-0.5">
        <p className="m-0 text-sm font-semibold text-fg">{overCap ? t("lessonAi.overCapTitle") : t("lessonAi.shortTitle")}</p>
        <p className="m-0 text-sm leading-relaxed text-fg-muted">{overCap ? t("lessonAi.overCapText", { length: clock(seconds), cap: plan.maxVideoMinutes }) : t("lessonAi.shortText", { left: plan.minutesLeft, need, date: shortDay(plan.resetsAt, i18n.language) })}</p>
      </div>
    </div>
  );
}

function Progress({ percent }: { percent: number }) {
  const { t } = useTranslation("studio");
  return (
    <div role="status" className="grid gap-2 rounded-md bg-canvas p-3">
      <span className="flex items-center gap-2 text-sm font-semibold text-fg"><LoaderCircle aria-hidden className="size-4 animate-spin text-brand motion-reduce:animate-none" />{t("lessonAi.working")}</span>
      <span className="h-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label={t("lessonAi.working")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span className="block h-full rounded-full bg-brand transition-[width] duration-slow" style={{ width: `${percent}%` }} /></span>
    </div>
  );
}

function Finished({ phase, slides }: { phase: Extract<ExportPhase, { kind: "done" }>; slides: boolean }) {
  const { t } = useTranslation("studio");
  const attached = slides ? "lessonAi.attachedSlides" : "lessonAi.attachedPdf";
  return (
    <div role="status" className="grid gap-2 rounded-md bg-ok-subtle p-3">
      <span className="flex items-center gap-2 text-sm font-semibold text-fg [&_svg]:size-4 [&_svg]:text-ok-strong"><CircleCheck aria-hidden />{t(phase.attached ? attached : "lessonAi.fileReady")}</span>
      <span className="flex flex-wrap items-center gap-2">
        {phase.pdfUrl ? <a href={phase.pdfUrl} download target="_blank" rel="noreferrer" className={btn("ghost", "sm")}><Download aria-hidden />{t("lessonAi.downloadPdf")}</a> : null}
        {phase.pptxUrl ? <a href={phase.pptxUrl} download className={btn("ghost", "sm")}><Download aria-hidden />{t("lessonAi.downloadPptx")}</a> : null}
      </span>
    </div>
  );
}

function VideoOptions({ voice, onVoice, own, loading, onManage, seconds, need, plan }: {
  voice: string; onVoice: (voice: string) => void; own: ComponentProps<typeof VoicePicker>["own"]; loading: boolean; onManage: () => void;
  seconds: number; need: number; plan: PlanAllowance;
}) {
  const { t } = useTranslation("studio");
  return (
    <>
      <VoicePicker value={voice} onChange={onVoice} own={own} loading={loading} onManage={onManage} />
      <dl className="m-0 grid grid-cols-3 gap-3 rounded-md bg-canvas p-3">
        {[[t("lessonAi.estimated"), clock(seconds)], [t("lessonAi.willHold"), t("lessonAi.minutesShort", { n: need })], ...(plan.known ? [[t("lessonAi.leftAfter"), t("lessonAi.minutesLeft", { left: Math.max(0, plan.minutesLeft - need), total: plan.minutesTotal })]] : [])].map(([name, value]) => (
          <div key={name} className="grid gap-0.5">
            <dt className="text-xs text-fg-subtle">{name}</dt>
            <dd className="m-0 text-sm font-semibold tabular-nums text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 text-xs text-fg-subtle">{t("lessonAi.rerenderNote")}</p>
    </>
  );
}

function DocumentOptions({ format, scenes, style, lessonSet, assets, destination, lessonType, readingLessons }:
  Pick<ExportDialogProps, "format" | "scenes" | "style" | "lessonSet" | "assets" | "lessonType" | "readingLessons"> & { destination: DestinationState }) {
  const { t } = useTranslation("studio");
  const choosesDestination = format !== "video";
  return (
    <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <div className="relative self-start">
        <div className="overflow-hidden rounded-md shadow-sm ring-1 ring-line"><SceneView scene={scenes[0]} style={style} lessonSet={lessonSet} assets={assets} still /></div>
        <span className="mt-2 flex items-center gap-1.5 text-xs font-medium text-fg-muted [&_svg]:size-3.5">{format === "slides" ? <Presentation aria-hidden /> : <FileText aria-hidden />}{t("lessonAi.pages", { count: scenes.length })}</span>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3">
        <p className="m-0 text-sm leading-relaxed text-fg-muted">{format === "slides" ? t("lessonAi.slidesFormat") : t("lessonAi.pdfBody")}</p>
        {choosesDestination ? <DestinationPicker destination={destination} lessonType={lessonType} readingLessons={readingLessons} /> : null}
      </div>
    </div>
  );
}

function DestinationPicker({ destination, lessonType, readingLessons }: { destination: DestinationState } & Pick<ExportDialogProps, "lessonType" | "readingLessons">) {
  const { t } = useTranslation("studio");
  const options = [
    ...(lessonType === "ARTICLE" ? [["this", t("lessonAi.targetThis")] as const] : []),
    ["new", t("lessonAi.targetNew")] as const,
    ["existing", t("lessonAi.targetExisting")] as const,
    ["download", t("lessonAi.targetDownload")] as const,
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <span className={label}>{t("lessonAi.target")}</span>
      <div role="radiogroup" aria-label={t("lessonAi.target")} className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {options.map(([value, text]) => (
          <button key={value} type="button" role="radio" aria-checked={destination.mode === value} onClick={() => destination.setMode(value)} className={cn("flex h-10 items-center gap-2.5 rounded-md bg-surface px-3 text-left text-sm font-medium text-fg ring-1 transition-shadow duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand", destination.mode === value ? "ring-2 ring-brand" : "ring-line hover:ring-line-strong")}>
            <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-inset", destination.mode === value ? "bg-brand ring-brand" : "ring-line-strong")}>{destination.mode === value ? <span className="size-1.5 rounded-full bg-surface" /> : null}</span>
            <span className="min-w-0 truncate">{text}</span>
          </button>
        ))}
      </div>
      {destination.mode === "existing" ? (
        readingLessons.length ? <Select aria-label={t("lessonAi.targetPick")} value={destination.existing} onChange={destination.setExisting} options={readingLessons.map((lesson) => ({ value: lesson.id, label: lesson.title }))} /> : <p className="m-0 text-xs text-fg-muted">{t("lessonAi.noReadingLesson")}</p>
      ) : null}
      {destination.replaces ? <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-warn-strong [&_svg]:size-3.5 [&_svg]:shrink-0"><TriangleAlert aria-hidden />{t("lessonAi.replacesFile")}</p> : null}
    </div>
  );
}

/** The scenes a check flags, with a way to each of the first three. */
function SceneWarning({ found, text, hint, onShowScene }: { found: { scene: Scene; index: number }[]; text: string; hint?: string; onShowScene: (id: string) => void }) {
  const { t } = useTranslation("studio");
  if (!found.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-warn-subtle px-3 py-2 text-sm text-warn-strong [&_svg]:size-4 [&_svg]:shrink-0">
      <TriangleAlert aria-hidden />
      <span className="min-w-0 flex-1 font-medium" title={hint}>{text}</span>
      {found.slice(0, 3).map(({ scene, index }) => <button key={scene.id} type="button" onClick={() => onShowScene(scene.id)} className="inline-flex h-6 items-center rounded-sm px-1 font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{t("lessonAi.showScene", { n: index + 1 })}</button>)}
    </div>
  );
}

/** The voice of a video: the draft's, else the default; the own voice only while it is ready. */
function useExportVoice(format: ExportFormat, initial: string) {
  const [voice, setVoice] = useState<string>(knownVoice(initial) ? initial : DEFAULT_VOICE);
  const [recording, setRecording] = useState(() => previewView("voice"));
  const ownVoice = useInstructorVoice(format === "video");
  const gone = voice === OWN_VOICE && !(ownVoice.data?.allowed && ownVoice.data.status === "READY");
  return { voice: gone ? DEFAULT_VOICE : voice, setVoice, recording, setRecording, ownVoice };
}

/** Why the plan refuses this video: over its per-video cap, or more minutes than are left. */
function videoLimits(format: ExportFormat, plan: PlanAllowance, seconds: number) {
  if (format !== "video" || !plan.known) return { overCap: false, blocked: false };
  const overCap = plan.maxVideoMinutes > 0 && seconds > plan.maxVideoMinutes * 60;
  return { overCap, blocked: overCap || Math.ceil(seconds / 60) > plan.minutesLeft };
}

function ExportFooter({ done, blocked, working, waiting, disabled, keepRunning, action, hide, onDone, onClose, onConfirm }: {
  done: boolean; blocked: boolean; working: boolean; waiting: boolean; disabled: boolean; keepRunning: boolean; action: string;
  hide: RefObject<HTMLButtonElement | null>; onDone: () => void; onClose: () => void; onConfirm: () => void;
}) {
  const { t } = useTranslation("studio");
  if (done) return <button type="button" data-export-first onClick={onDone} className={btn("primary", "md")}>{t("lessonAi.done")}</button>;
  return (
    <>
      <button ref={hide} type="button" data-export-first={blocked || undefined} onClick={onClose} className={btn("ghost", "md")}>{t(keepRunning ? "lessonAi.keepInBackground" : "lessonAi.cancel")}</button>
      <button type="button" data-export-first={blocked ? undefined : true} disabled={disabled || working} onClick={onConfirm} className={btn("primary", "md")}>{waiting ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}{action}</button>
    </>
  );
}

/** What an export will make and cost, before it starts: the voice and the minutes for a video, where the file goes for slides and a reading. */
export function ExportDialog({ format, courseId, lessonId, lessonTitle, lessonType, scenes, style, lessonSet, assets, plan, voice: initialVoice, readingLessons, phase, made = false, busy, onShowScene, onConfirm, onClose, onDone }: ExportDialogProps) {
  const { t } = useTranslation("studio");
  const { voice: chosenVoice, setVoice, recording, setRecording, ownVoice } = useExportVoice(format, initialVoice);
  const seconds = totalSeconds(scenes);
  const need = Math.ceil(seconds / 60);
  const { overflowed, markOverflow } = useOverflow(scenes);
  const unsourced = numbered(scenes).filter(({ scene }) => isUnsourced(scene));
  const { overCap, blocked } = videoLimits(format, plan, seconds);
  const working = phase.kind === "working";
  const done = phase.kind === "done";
  // the confirm button locks while working: focus left on the page would let Esc close the draft panel too
  const hide = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (working) hide.current?.focus();
  }, [working]);
  const destination = useDestination({ format, courseId, lessonId, lessonType, readingLessons, done });
  const action = actionLabel(t, { format, made, download: destination.mode === "download", minutes: need });
  const failure = phase.kind === "failed" ? t(FAILURE[phase.reason]) : null;
  const waiting = busy || working;

  return (
    <StudioDialog
      title={t(TITLE[format])}
      subtitle={lessonTitle}
      closeLabel={t("lessonAi.cancel")}
      onClose={done ? onDone : onClose}
      initialFocus="[data-export-first]"
      footer={
        <ExportFooter done={done} blocked={blocked} working={working} waiting={waiting} disabled={blocked || waiting || destination.incomplete}
          keepRunning={working && format !== "video"} action={action} hide={hide} onDone={onDone} onClose={onClose}
          onConfirm={() => onConfirm({ voice: chosenVoice, destination: destination.value })} />
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 p-5">
        {blocked ? <LimitAlert overCap={overCap} seconds={seconds} need={need} plan={plan} /> : null}
        {phase.kind === "working" ? <Progress percent={phase.percent} /> : null}
        {phase.kind === "done" ? <Finished phase={phase} slides={format === "slides"} /> : null}
        {failure ? <p role="alert" className="m-0 flex items-start gap-2 text-sm leading-relaxed text-bad-strong [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"><TriangleAlert aria-hidden />{failure}</p> : null}

        {done ? null : format === "video" ? (
          <VideoOptions voice={chosenVoice} onVoice={setVoice} own={ownVoice.data ?? null} loading={ownVoice.isPending} onManage={() => setRecording(true)} seconds={seconds} need={need} plan={plan} />
        ) : (
          <DocumentOptions format={format} scenes={scenes} style={style} lessonSet={lessonSet} assets={assets} destination={destination} lessonType={lessonType} readingLessons={readingLessons} />
        )}

        {done ? null : (
          <>
            <SceneWarning found={overflowed} text={t("lessonAi.overflowCount", { count: overflowed.length })} hint={t("lessonAi.overflowHint")} onShowScene={onShowScene} />
            <SceneWarning found={unsourced} text={t("lessonAi.unsourcedCount", { count: unsourced.length })} onShowScene={onShowScene} />
          </>
        )}
      </div>
      {done ? null : (
        <div aria-hidden style={{ position: "fixed", top: 0, left: "-9999px", width: "960px", pointerEvents: "none" }}>
          {scenes.map((scene) => <SceneView key={scene.id} scene={scene} style={style} lessonSet={lessonSet} assets={assets} still onOverflowChange={(over) => markOverflow(scene.id, over)} />)}
        </div>
      )}
      {recording && ownVoice.data ? <VoiceDialog voice={ownVoice.data} onUse={() => { setVoice(OWN_VOICE); setRecording(false); }} onClose={() => setRecording(false)} /> : null}
    </StudioDialog>
  );
}

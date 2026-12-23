import { useCallback, useEffect, useRef, useState } from "react";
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

/** What an export will make and cost, before it starts: the voice and the minutes for a video, where the file goes for slides and a reading. */
export function ExportDialog({ format, courseId, lessonId, lessonTitle, lessonType, scenes, style, lessonSet, assets, plan, voice: initialVoice, readingLessons, phase, made = false, busy, onShowScene, onConfirm, onClose, onDone }: ExportDialogProps) {
  const { t, i18n } = useTranslation("studio");
  const [voice, setVoice] = useState<string>(knownVoice(initialVoice) ? initialVoice : DEFAULT_VOICE);
  const [recording, setRecording] = useState(() => previewView("voice"));
  const ownVoice = useInstructorVoice(format === "video");
  // the own voice is only offered while it is ready; a deleted one falls back to the default
  const chosenVoice = voice === OWN_VOICE && !(ownVoice.data?.allowed && ownVoice.data.status === "READY") ? DEFAULT_VOICE : voice;
  const choosesDestination = format !== "video";
  // slides are a handout: they replace a lesson's file only when the instructor asks
  const [mode, setMode] = useState<Destination["mode"]>(format === "slides" ? "download" : lessonType === "ARTICLE" ? "this" : "new");
  const [existing, setExisting] = useState(readingLessons[0]?.id ?? "");
  const seconds = totalSeconds(scenes);
  const need = Math.ceil(seconds / 60);
  // "chữ tràn": every scene is drawn once off screen at a readable width, and the ones whose text still overflows are listed (BR-AIS-32)
  const [overflowing, setOverflowing] = useState<ReadonlySet<string>>(new Set());
  const markOverflow = useCallback((id: string, over: boolean) => setOverflowing((now) => {
    if (now.has(id) === over) return now;
    const next = new Set(now);
    if (over) next.add(id);
    else next.delete(id);
    return next;
  }), []);
  const overflowed = scenes.map((scene, index) => ({ scene, index })).filter(({ scene }) => overflowing.has(scene.id));
  const unsourced = scenes.map((scene, index) => ({ scene, index })).filter(({ scene }) => isUnsourced(scene));
  const overCap = format === "video" && plan.known && plan.maxVideoMinutes > 0 && seconds > plan.maxVideoMinutes * 60;
  const short = format === "video" && plan.known && !overCap && need > plan.minutesLeft;
  const blocked = overCap || short;
  const working = phase.kind === "working";
  const done = phase.kind === "done";
  // the confirm button locks while working: focus left on the page would let Esc close the draft panel too
  const hide = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (working) hide.current?.focus();
  }, [working]);
  const title = format === "video" ? t("lessonAi.exportVideoTitle") : format === "slides" ? t("lessonAi.exportSlidesTitle") : t("lessonAi.exportPdfTitle");
  const action = made ? t(mode === "download" ? "lessonAi.getFile" : "lessonAi.attach") : format === "video" ? t("lessonAi.exportVideoAction", { minutes: need }) : format === "slides" ? t("lessonAi.exportSlidesAction") : t("lessonAi.exportPdfAction");
  const target = !choosesDestination || done ? "" : mode === "this" ? lessonId : mode === "existing" ? existing : "";
  const targetFile = useQuery({
    queryKey: ["studio", "export-target", courseId, target],
    queryFn: ({ signal }) => orNull404(() => ArticleLessonApi.getArticleByLessonId(courseId, target, { signal })),
    enabled: !!target,
    gcTime: 0,
  });
  const replaces = !!targetFile.data?.articleUrl;
  const checking = !!target && targetFile.isPending;
  const destination: Destination = mode === "existing" ? { mode, lessonId: existing, replace: replaces } : mode === "this" ? { mode, replace: replaces } : { mode };
  const noExisting = mode === "existing" && !existing;
  const options = [
    ...(lessonType === "ARTICLE" ? [["this", t("lessonAi.targetThis")] as const] : []),
    ["new", t("lessonAi.targetNew")] as const,
    ["existing", t("lessonAi.targetExisting")] as const,
    ["download", t("lessonAi.targetDownload")] as const,
  ];
  const failure = phase.kind === "failed" ? (phase.reason === "start" ? t("lessonAi.startBuildFailed") : phase.reason === "attach" ? t("lessonAi.attachFailed") : t("lessonAi.exportFailedText")) : null;

  return (
    <StudioDialog
      title={title}
      subtitle={lessonTitle}
      closeLabel={t("lessonAi.cancel")}
      onClose={done ? onDone : onClose}
      initialFocus="[data-export-first]"
      footer={
        done ? (
          <button type="button" data-export-first onClick={onDone} className={btn("primary", "md")}>{t("lessonAi.done")}</button>
        ) : (
          <>
            <button ref={hide} type="button" data-export-first={blocked || undefined} onClick={onClose} className={btn("ghost", "md")}>{t(working && format !== "video" ? "lessonAi.keepInBackground" : "lessonAi.cancel")}</button>
            <button type="button" data-export-first={blocked ? undefined : true} disabled={blocked || working || busy || noExisting || checking} onClick={() => onConfirm({ voice: chosenVoice, destination })} className={btn("primary", "md")}>{busy || working ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}{action}</button>
          </>
        )
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 p-5">
        {blocked ? (
          <div role="alert" className="flex items-start gap-3 rounded-md border border-warn/50 bg-warn-subtle p-3">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-ctl bg-surface text-warn-strong [&_svg]:size-4"><Hourglass /></span>
            <div className="grid gap-0.5">
              <p className="m-0 text-sm font-semibold text-fg">{overCap ? t("lessonAi.overCapTitle") : t("lessonAi.shortTitle")}</p>
              <p className="m-0 text-sm leading-relaxed text-fg-muted">{overCap ? t("lessonAi.overCapText", { length: clock(seconds), cap: plan.maxVideoMinutes }) : t("lessonAi.shortText", { left: plan.minutesLeft, need, date: shortDay(plan.resetsAt, i18n.language) })}</p>
            </div>
          </div>
        ) : null}

        {working ? (
          <div role="status" className="grid gap-2 rounded-md bg-canvas p-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-fg"><LoaderCircle aria-hidden className="size-4 animate-spin text-brand motion-reduce:animate-none" />{t("lessonAi.working")}</span>
            <span className="h-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label={t("lessonAi.working")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase.percent}><span className="block h-full rounded-full bg-brand transition-[width] duration-slow" style={{ width: `${phase.percent}%` }} /></span>
          </div>
        ) : null}

        {phase.kind === "done" ? (
          <div role="status" className="grid gap-2 rounded-md bg-ok-subtle p-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-fg [&_svg]:size-4 [&_svg]:text-ok-strong"><CircleCheck aria-hidden />{t(!phase.attached ? "lessonAi.fileReady" : format === "slides" ? "lessonAi.attachedSlides" : "lessonAi.attachedPdf")}</span>
            <span className="flex flex-wrap items-center gap-2">
              {phase.pdfUrl ? <a href={phase.pdfUrl} download target="_blank" rel="noreferrer" className={btn("ghost", "sm")}><Download aria-hidden />{t("lessonAi.downloadPdf")}</a> : null}
              {phase.pptxUrl ? <a href={phase.pptxUrl} download className={btn("ghost", "sm")}><Download aria-hidden />{t("lessonAi.downloadPptx")}</a> : null}
            </span>
          </div>
        ) : null}

        {failure ? <p role="alert" className="m-0 flex items-start gap-2 text-sm leading-relaxed text-bad-strong [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"><TriangleAlert aria-hidden />{failure}</p> : null}

        {done ? null : format === "video" ? (
          <>
            <VoicePicker value={chosenVoice} onChange={setVoice} own={ownVoice.data ?? null} loading={ownVoice.isPending} onManage={() => setRecording(true)} />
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
        ) : (
          <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="relative self-start">
              <div className="overflow-hidden rounded-md shadow-sm ring-1 ring-line"><SceneView scene={scenes[0]} style={style} lessonSet={lessonSet} assets={assets} still /></div>
              <span className="mt-2 flex items-center gap-1.5 text-xs font-medium text-fg-muted [&_svg]:size-3.5">{format === "slides" ? <Presentation aria-hidden /> : <FileText aria-hidden />}{t("lessonAi.pages", { count: scenes.length })}</span>
            </div>
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3">
              <p className="m-0 text-sm leading-relaxed text-fg-muted">{format === "slides" ? t("lessonAi.slidesFormat") : t("lessonAi.pdfBody")}</p>
              {choosesDestination ? (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
                  <span className={label}>{t("lessonAi.target")}</span>
                  <div role="radiogroup" aria-label={t("lessonAi.target")} className="grid grid-cols-[minmax(0,1fr)] gap-2">
                    {options.map(([value, text]) => (
                      <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)} className={cn("flex h-10 items-center gap-2.5 rounded-md bg-surface px-3 text-left text-sm font-medium text-fg ring-1 transition-shadow duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand", mode === value ? "ring-2 ring-brand" : "ring-line hover:ring-line-strong")}>
                        <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-inset", mode === value ? "bg-brand ring-brand" : "ring-line-strong")}>{mode === value ? <span className="size-1.5 rounded-full bg-surface" /> : null}</span>
                        <span className="min-w-0 truncate">{text}</span>
                      </button>
                    ))}
                  </div>
                  {mode === "existing" ? (
                    readingLessons.length ? <Select aria-label={t("lessonAi.targetPick")} value={existing} onChange={setExisting} options={readingLessons.map((lesson) => ({ value: lesson.id, label: lesson.title }))} /> : <p className="m-0 text-xs text-fg-muted">{t("lessonAi.noReadingLesson")}</p>
                  ) : null}
                  {replaces ? <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-warn-strong [&_svg]:size-3.5 [&_svg]:shrink-0"><TriangleAlert aria-hidden />{t("lessonAi.replacesFile")}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        )}

        {overflowed.length && !done ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-warn-subtle px-3 py-2 text-sm text-warn-strong [&_svg]:size-4 [&_svg]:shrink-0">
            <TriangleAlert aria-hidden />
            <span className="min-w-0 flex-1 font-medium" title={t("lessonAi.overflowHint")}>{t("lessonAi.overflowCount", { count: overflowed.length })}</span>
            {overflowed.slice(0, 3).map(({ scene, index }) => <button key={scene.id} type="button" onClick={() => onShowScene(scene.id)} className="inline-flex h-6 items-center rounded-sm px-1 font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{t("lessonAi.showScene", { n: index + 1 })}</button>)}
          </div>
        ) : null}

        {unsourced.length && !done ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-warn-subtle px-3 py-2 text-sm text-warn-strong [&_svg]:size-4 [&_svg]:shrink-0">
            <TriangleAlert aria-hidden />
            <span className="min-w-0 flex-1 font-medium">{t("lessonAi.unsourcedCount", { count: unsourced.length })}</span>
            {unsourced.slice(0, 3).map(({ scene, index }) => <button key={scene.id} type="button" onClick={() => onShowScene(scene.id)} className="inline-flex h-6 items-center rounded-sm px-1 font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{t("lessonAi.showScene", { n: index + 1 })}</button>)}
          </div>
        ) : null}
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

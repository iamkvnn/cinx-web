import { useState } from "react";
import { CircleCheck, LoaderCircle, Mic, MicOff, RefreshCw, Square, Trash2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorVoice } from "@/shared/api/endpoints/instructor-voice-api";
import { cn } from "@/shared/lib/utils";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { StudioDialog } from "../ui/StudioDialog";
import { btn, label } from "../ui/classes";
import { clock } from "./model";
import { previewView } from "./preview-view";
import { MAX_VOICE_SECONDS, MIN_VOICE_SECONDS, useVoiceRecorder, type RecorderPreview } from "./use-voice-recorder";
import { useVoiceActions } from "./voice-queries";
import { encodeWav, recordingToWav } from "./voice-wav";

interface VoiceDialogProps {
  voice: InstructorVoice;
  /** "Dùng giọng này": pick the voice in the export dialog and close */
  onUse: () => void;
  onClose: () => void;
}

/** The recorder frames the dev preview can freeze, picked by flag; false in the app. */
function previewFrame(): RecorderPreview | null {
  if (previewView("rec-recording")) return { state: "recording", seconds: 23.4 };
  if (previewView("rec-recorded")) return { state: "recorded", seconds: 23.4, url: URL.createObjectURL(new Blob([encodeWav(new Float32Array(8000 * 23), 8000)], { type: "audio/wav" })) };
  if (previewView("rec-denied")) return { state: "denied", seconds: 0 };
  return null;
}

/** The audio of a recording or of the cloned voice's sample. */
const Player = ({ src, name }: { src: string; name: string }) => <audio controls preload="metadata" src={src} aria-label={name} className="h-10 w-full"><track kind="captions" /></audio>;

/** UC-AIC-07: record the consent sentence and a short text in the browser, hear it, send it, and hear the cloned voice. No file can be chosen (BR-AIC-11). */
export function VoiceDialog({ voice, onUse, onClose }: VoiceDialogProps) {
  const { t } = useTranslation("studio");
  const [frame] = useState(previewFrame);
  const recorder = useVoiceRecorder(frame);
  const actions = useVoiceActions();
  const [again, setAgain] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const view = again ? "record" : voice.status === "PROCESSING" ? "processing" : voice.status === "READY" ? "ready" : voice.status === "FAILED" ? "failed" : "record";
  const { state, seconds } = recorder;
  const recording = state === "recording";
  const waited = seconds >= MIN_VOICE_SECONDS;

  const record = () => {
    setSendFailed(false);
    recorder.reset();
    setAgain(true);
  };

  const send = async () => {
    setSendFailed(false);
    setSending(true);
    try {
      const converted = recorder.blob ? await recordingToWav(recorder.blob) : { wav: new Blob([], { type: "audio/wav" }), seconds };
      await actions.save.mutateAsync(converted);
      recorder.reset();
      setAgain(false);
    } catch {
      setSendFailed(true);
    } finally {
      setSending(false);
    }
  };

  const footer = (
    <>
      {view === "ready" ? <button type="button" onClick={() => setDeleting(true)} className={cn(btn("bad", "md"), "mr-auto")}><Trash2 aria-hidden />{t("lessonAi.voice.delete")}</button> : null}
      {view === "record" && state === "recorded" ? (
        <>
          <button type="button" disabled={sending} onClick={() => { setSendFailed(false); recorder.reset(); }} className={btn("ghost", "md")}>{t("lessonAi.voice.again")}</button>
          <button type="button" data-voice-first disabled={sending} onClick={() => void send()} className={btn("primary", "md")}>{sending ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}{sending ? t("lessonAi.voice.sending") : t("lessonAi.voice.save")}</button>
        </>
      ) : view === "record" && recording ? (
        <button type="button" data-voice-first disabled={!waited} onClick={recorder.stop} className={btn("primary", "md")}><Square aria-hidden className="fill-current" />{t("lessonAi.voice.stop")}</button>
      ) : view === "record" && (state === "denied" || state === "unavailable") ? (
        <>
          <button type="button" onClick={onClose} className={btn("ghost", "md")}>{t("lessonAi.cancel")}</button>
          <button type="button" data-voice-first onClick={() => void recorder.start()} className={btn("primary", "md")}><RefreshCw aria-hidden />{t("lessonAi.retry")}</button>
        </>
      ) : view === "record" ? (
        <>
          <button type="button" onClick={onClose} className={btn("ghost", "md")}>{t("lessonAi.cancel")}</button>
          <button type="button" data-voice-first disabled={state === "starting"} onClick={() => void recorder.start()} className={btn("primary", "md")}>{state === "starting" ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Mic aria-hidden />}{t("lessonAi.voice.start")}</button>
        </>
      ) : view === "ready" ? (
        <>
          <button type="button" onClick={record} className={btn("ghost", "md")}>{t("lessonAi.voice.again")}</button>
          <button type="button" data-voice-first onClick={onUse} className={btn("primary", "md")}>{t("lessonAi.voice.use")}</button>
        </>
      ) : view === "failed" ? (
        <>
          <button type="button" onClick={onClose} className={btn("ghost", "md")}>{t("lessonAi.voice.close")}</button>
          <button type="button" data-voice-first onClick={record} className={btn("primary", "md")}><Mic aria-hidden />{t("lessonAi.voice.again")}</button>
        </>
      ) : (
        <button type="button" data-voice-first onClick={onClose} className={btn("ghost", "md")}>{t("lessonAi.voice.close")}</button>
      )}
    </>
  );

  return (
    <>
      <StudioDialog title={t("lessonAi.voice.names.own")} closeLabel={t("lessonAi.voice.close")} onClose={onClose} initialFocus="[data-voice-first]" className="w-135" footer={footer}>
        <div className="grid gap-4 p-5">
          {view === "record" ? (
            <>
              {state === "denied" || state === "unavailable" ? (
                <div role="alert" className="flex items-start gap-3 rounded-md border border-warn/50 bg-warn-subtle p-3">
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-ctl bg-surface text-warn-strong [&_svg]:size-4"><MicOff /></span>
                  <div className="grid gap-0.5">
                    <p className="m-0 text-sm font-semibold text-fg">{t(state === "denied" ? "lessonAi.voice.deniedTitle" : "lessonAi.voice.noMicTitle")}</p>
                    <p className="m-0 text-sm leading-relaxed text-fg-muted">{t(state === "denied" ? "lessonAi.voice.deniedText" : "lessonAi.voice.noMicText")}</p>
                  </div>
                </div>
              ) : null}

              <div className="grid gap-2">
                <span className={label}>{t("lessonAi.voice.readAloud")}</span>
                <div className="grid gap-3 rounded-md bg-canvas p-3.5 text-sm leading-relaxed text-fg">
                  <p className="m-0 font-semibold">{voice.consentText}</p>
                  <p className="m-0 text-fg-muted">{t("lessonAi.voice.passage")}</p>
                </div>
              </div>

              {recording || state === "recorded" ? (
                <div className="grid gap-2.5 rounded-md bg-canvas p-3">
                  {recording ? (
                    <>
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-bad motion-reduce:animate-none" />
                        <span role="timer" aria-live="off" className="shrink-0 text-sm font-semibold tabular-nums text-fg">{clock(Math.floor(seconds))} <span className="font-medium text-fg-subtle">/ {clock(MAX_VOICE_SECONDS)}</span></span>
                        <span aria-hidden className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-soft"><span className="block h-full origin-left rounded-full bg-brand transition-transform duration-fast motion-reduce:transition-none" style={{ transform: `scaleX(${recorder.level})` }} /></span>
                      </div>
                      <span aria-hidden className="relative h-0.5 rounded-full bg-soft"><span className="absolute inset-y-0 left-0 rounded-full bg-fg-subtle" style={{ width: `${Math.min(100, (seconds / MAX_VOICE_SECONDS) * 100)}%` }} /><span className="absolute -inset-y-1 w-px bg-fg-subtle" style={{ left: `${(MIN_VOICE_SECONDS / MAX_VOICE_SECONDS) * 100}%` }} /></span>
                      {waited ? null : <p className="m-0 text-xs text-fg-muted">{t("lessonAi.voice.minimum", { n: MIN_VOICE_SECONDS })}</p>}
                    </>
                  ) : recorder.url ? (
                    <>
                      <div className="flex items-center gap-2 text-sm font-semibold text-fg [&_svg]:size-4 [&_svg]:text-ok-strong"><CircleCheck aria-hidden />{t("lessonAi.voice.recorded", { length: clock(Math.round(seconds)) })}</div>
                      <Player src={recorder.url} name={t("lessonAi.voice.listen")} />
                    </>
                  ) : null}
                </div>
              ) : null}

              {sendFailed ? <p role="alert" className="m-0 flex items-start gap-2 text-sm leading-relaxed text-bad-strong [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"><TriangleAlert aria-hidden />{t("lessonAi.voice.sendFailed")}</p> : null}
            </>
          ) : view === "processing" ? (
            <div role="status" className="flex items-start gap-3 rounded-md bg-canvas p-3.5">
              <LoaderCircle aria-hidden className="mt-0.5 size-4 shrink-0 animate-spin text-brand motion-reduce:animate-none" />
              <div className="grid gap-0.5">
                <p className="m-0 text-sm font-semibold text-fg">{t("lessonAi.voice.processingTitle")}</p>
                <p className="m-0 text-sm leading-relaxed text-fg-muted">{t("lessonAi.voice.processingText")}</p>
              </div>
            </div>
          ) : view === "ready" ? (
            <div className="grid gap-2.5 rounded-md bg-ok-subtle p-3.5">
              <p className="m-0 flex items-center gap-2 text-sm font-semibold text-fg [&_svg]:size-4 [&_svg]:text-ok-strong"><CircleCheck aria-hidden />{t("lessonAi.voice.readyTitle")}</p>
              {voice.previewUrl ? <Player src={voice.previewUrl} name={t("lessonAi.voice.listen")} /> : null}
            </div>
          ) : (
            <div role="alert" className="flex items-start gap-3 rounded-md border border-bad/40 bg-bad-subtle p-3">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-bad-strong" />
              <div className="grid gap-0.5">
                <p className="m-0 text-sm font-semibold text-fg">{t("lessonAi.voice.failedTitle")}</p>
                <p className="m-0 text-sm leading-relaxed text-fg-muted">{voice.error || t("lessonAi.voice.failedText")}</p>
              </div>
            </div>
          )}
        </div>
      </StudioDialog>
      {deleting ? (
        <ConfirmDialog title={t("lessonAi.voice.deleteTitle")} confirmLabel={t("lessonAi.voice.delete")} tone="badSolid" onConfirm={async () => void (await actions.remove.mutateAsync())} onClose={() => setDeleting(false)}>
          <p className="m-0 leading-relaxed">{t("lessonAi.voice.deleteText")}</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Mic, MicOff, Volume2, X as Close } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/Popover";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { previewProposal } from "@/shared/config/preview";
import { useVoice, type MicError } from "../net/voice";

const INTRO_KEY = "cinx.campus.voice.intro";
const introSeen = () => {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * The microphone in the chat dock, with V as its key. The first use explains who will hear the viewer before the
 * browser asks for the microphone. Hidden when the room has no voice.
 */
export function VoiceControl({ preview }: { preview?: Partial<ReturnType<typeof useVoice.getState>> }) {
  const { t } = useTranslation("campus");
  const live = useVoice();
  const v = preview ? { ...live, ...preview } : live;
  const [intro, setIntro] = useState(() => !!preview && previewProposal("cmp-voiceintro"));
  // the failure note the viewer closed; a new try clears `micError`, so the next failure shows again
  const [closed, setClosed] = useState<MicError | null>(null);
  if (!v.micError && closed) setClosed(null);
  const error = v.micError && v.micError !== closed ? v.micError : null;

  const press = () => {
    if (v.hostMuted || v.pending) return;
    if (!v.mic && !introSeen()) return setIntro(true);
    v.toggleMic();
  };
  const start = () => {
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      // storage blocked: the card shows again next time
    }
    setIntro(false);
    v.toggleMic();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA";
      if ((e.key === "v" || e.key === "V") && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) press();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!v.available) return null;
  const speaking = v.mic && v.selfSpeaking;
  const label = v.hostMuted ? t("voice.hostMuted") : v.mic ? t("voice.micOff") : t("voice.micOn");

  return (
    <div className="relative flex items-center gap-1">
      <Popover open={intro} onOpenChange={setIntro} modal={false}>
        <PopoverAnchor asChild>
          <span className="relative">
            <Tooltip content={<span className="flex items-center gap-1.5">{label}{!v.hostMuted && <Kbd>V</Kbd>}</span>}>
              <button
                type="button" onClick={press} aria-pressed={v.mic} aria-label={label} aria-disabled={v.hostMuted || undefined}
                className={cn(
                  "relative grid size-11 place-items-center rounded-full transition-colors duration-fast [&_svg]:size-5",
                  v.hostMuted ? "cursor-not-allowed bg-bad-subtle text-bad-strong"
                    : v.mic ? "bg-ok-strong text-white hover:bg-ok-strong/90"
                    : "bg-soft text-fg hover:bg-brand-subtle hover:text-brand",
                )}
              >
                {v.pending ? <Loader2 aria-hidden className="animate-spin" /> : v.mic ? <Mic aria-hidden /> : <MicOff aria-hidden />}
                {speaking && <span aria-hidden className="campus-voice-ring pointer-events-none absolute inset-0 rounded-full" />}
              </button>
            </Tooltip>
          </span>
        </PopoverAnchor>
        <PopoverContent side="top" align="start" className="grid w-80 max-w-[calc(100vw-2rem)] gap-3">
          <b className="text-base">{t("voice.intro.title")}</b>
          <p className="m-0 text-sm text-fg-muted">{t("voice.intro.body")}</p>
          <p className="m-0 text-sm text-fg-muted">{t("voice.intro.permission")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setIntro(false)}>{t("voice.intro.later")}</Button>
            <Button size="sm" onClick={start}><Mic aria-hidden />{t("voice.intro.start")}</Button>
          </div>
        </PopoverContent>
      </Popover>
      {v.audioBlocked && (
        <Button variant="soft" size="sm" onClick={v.startAudio} className="rounded-full"><Volume2 aria-hidden />{t("voice.audio")}</Button>
      )}
      {error && (
        <div role="status" className="campus-chunk-ink absolute bottom-full left-0 mb-2 flex w-80 max-w-[calc(100vw-2rem)] items-start gap-2 p-3 text-sm">
          <span className="min-w-0 flex-1">{t(`voice.error.${error}`)}</span>
          <button type="button" onClick={() => setClosed(error)} aria-label={t("voice.dismiss")} className="grid size-6 shrink-0 place-items-center rounded-sm hover:bg-white/10 [&_svg]:size-4"><Close aria-hidden /></button>
        </div>
      )}
    </div>
  );
}

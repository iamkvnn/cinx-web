import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Mic, Pause, Play, Settings2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorVoice } from "@/shared/api/endpoints/instructor-voice-api";
import { cn } from "@/shared/lib/utils";
import { IconButton } from "../editor/ui/Tip";
import { label } from "../ui/classes";
import { OWN_VOICE, VOICE_PRESETS } from "./model";

interface VoicePickerProps {
  value: string;
  onChange: (id: string) => void;
  /** null while the instructor's own voice is still being read, or when it could not be */
  own: InstructorVoice | null;
  /** the own voice is being read: hold its place */
  loading: boolean;
  /** opens the recording dialog */
  onManage: () => void;
}

const ring = "ring-1 transition-shadow duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";
const dot = (on: boolean) => (
  <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-inset", on ? "bg-brand ring-brand" : "ring-line-strong")}>{on ? <span className="size-1.5 rounded-full bg-surface" /> : null}</span>
);

/** The voices an export can use: the instructor's own when ready, a row to record it when allowed, and the six VieNeu presets. */
export function VoicePicker({ value, onChange, own, loading, onManage }: VoicePickerProps) {
  const { t } = useTranslation("studio");
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const ready = own?.allowed && own.status === "READY";
  const previewUrl = own?.previewUrl ?? null;

  useEffect(() => () => audio.current?.pause(), []);

  const listen = () => {
    if (!previewUrl) return;
    if (!audio.current) {
      audio.current = new Audio(previewUrl);
      audio.current.onended = () => setPlaying(false);
    }
    if (playing) audio.current.pause();
    else void audio.current.play().catch(() => setPlaying(false));
    setPlaying(!playing);
  };

  const record = own?.allowed && own.status !== "READY" ? (
    <button type="button" onClick={onManage} className={cn(ring, "flex h-10 items-center gap-2.5 rounded-md bg-surface px-3 text-left text-sm font-medium text-fg ring-line hover:ring-line-strong [&_svg]:size-4 [&_svg]:shrink-0")}>
      {own.status === "PROCESSING" ? <LoaderCircle aria-hidden className="animate-spin text-brand motion-reduce:animate-none" /> : own.status === "FAILED" ? <TriangleAlert aria-hidden className="text-bad-strong" /> : <Mic aria-hidden className="text-brand" />}
      <span className="min-w-0 flex-1 truncate">{t(own.status === "PROCESSING" ? "lessonAi.voice.ownProcessing" : own.status === "FAILED" ? "lessonAi.voice.ownFailed" : "lessonAi.voice.ownRecord")}</span>
    </button>
  ) : loading ? <span aria-hidden className="skeleton block h-10 rounded-md" /> : null;

  return (
    <div className="grid gap-2">
      <span className={label}>{t("lessonAi.voice.label")}</span>
      {record}
      <div role="radiogroup" aria-label={t("lessonAi.voice.label")} className="grid gap-2 sm:grid-cols-2">
        {ready ? (
          <div className="flex items-center gap-1 sm:col-span-2">
            <button type="button" role="radio" aria-checked={value === OWN_VOICE} onClick={() => onChange(OWN_VOICE)} className={cn(ring, "flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-md bg-surface px-3 text-left text-sm font-medium text-fg", value === OWN_VOICE ? "ring-2 ring-brand" : "ring-line hover:ring-line-strong")}>
              {dot(value === OWN_VOICE)}
              <span className="min-w-0 truncate">{t("lessonAi.voice.names.own")}</span>
              <Mic aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
            </button>
            {previewUrl ? <IconButton label={t(playing ? "lessonAi.pause" : "lessonAi.voice.listen")} icon={playing ? Pause : Play} onClick={listen} /> : null}
            <IconButton label={t("lessonAi.voice.manage")} icon={Settings2} onClick={onManage} />
          </div>
        ) : null}
        {VOICE_PRESETS.map(({ id, region, gender }) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={cn(ring, "flex h-10 min-w-0 items-center gap-2.5 rounded-md bg-surface px-3 text-left text-sm font-medium text-fg", value === id ? "ring-2 ring-brand" : "ring-line hover:ring-line-strong")}>
            {dot(value === id)}
            <span className="min-w-0 flex-1 truncate">{t(`lessonAi.voice.names.${id}`)}</span>
            <span className="shrink-0 text-xs font-normal text-fg-subtle">{t(`lessonAi.voice.region.${region}`)} · {t(`lessonAi.voice.gender.${gender}`)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

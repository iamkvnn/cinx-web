import { useEffect, useRef, useState, type RefObject, type SyntheticEvent } from "react";
import { Captions, CircleHelp, Maximize, Pause, Pencil, Play, Plus, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SubtitleTrackResponse, VideoQuestionResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { mmss } from "../../lib/studio-format";
import { Tip } from "../ui/Tip";

interface VideoPlayerProps {
  src: string;
  title: string;
  /** the stored length, until the media reports its own */
  seconds: number;
  tracks: SubtitleTrackResponse[];
  questions: VideoQuestionResponse[];
  playerRef: RefObject<HTMLVideoElement | null>;
  locked: boolean;
  onLoadedMetadata: (e: SyntheticEvent<HTMLVideoElement>) => void;
  /** a new question at this second, or an existing one to edit */
  onQuestion: (question: VideoQuestionResponse | null, second: number) => void;
  /** the subtitle studio draws the line being edited instead of the track's own */
  overlayText?: string;
  onTime?: (seconds: number) => void;
  /** the editor's "Tiếp theo" island steps aside while these controls sit in its band at the bottom */
  islandAware?: boolean;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const bar = "grid size-9 shrink-0 place-items-center rounded-sm text-white/80 transition-colors duration-fast hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 [&_svg]:size-4.5";

/**
 * The lesson's player: the video and its controls in one piece. The scrubber carries the in-video
 * questions as pins (hover for the question, click to jump, edit from the card), "+ Câu hỏi tại …" adds one where the
 * video stands, and captions draw in the app's type. The controls stay put: nothing appears or shifts on hover.
 */
export function VideoPlayer({ src, title, seconds, tracks, questions, playerRef, locked, onLoadedMetadata, onQuestion, overlayText, onTime, islandAware }: VideoPlayerProps) {
  const { t } = useTranslation("studio");
  const frameRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [length, setLength] = useState(seconds);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [caption, setCaption] = useState<string | null>(tracks.find((tr) => tr.isDefault)?.languageCode ?? null);
  const [cue, setCue] = useState("");
  const [hover, setHover] = useState<number | null>(null);
  const total = length || seconds || 1;
  const at = (s: number) => `${Math.min(100, Math.max(0, (s / total) * 100))}%`;
  // a pin near either end opens its card inward, so the player's frame never clips it
  const side = (s: number) => (s / total < 0.25 ? "-left-2" : s / total > 0.75 ? "-right-2" : "left-1/2 -translate-x-1/2");

  // the root is the bottom band the island floats in; while the controls are in it, the island fades out
  useEffect(() => {
    const el = controlsRef.current;
    if (!islandAware || !el) return;
    let io: IntersectionObserver | null = null;
    const watch = () => {
      io?.disconnect();
      io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) document.body.dataset.edControlsLow = "";
        else delete document.body.dataset.edControlsLow;
      }, { rootMargin: `-${Math.max(0, window.innerHeight - 96)}px 0px 0px 0px` });
      io.observe(el);
    };
    watch();
    window.addEventListener("resize", watch);
    return () => {
      window.removeEventListener("resize", watch);
      io?.disconnect();
      delete document.body.dataset.edControlsLow;
    };
  }, [islandAware]);

  // captions are drawn by the player, so the browser's own rendering is turned off and the active cue is read
  useEffect(() => {
    const video = playerRef.current;
    if (!video) return;
    const sync = () => {
      let text = "";
      for (const track of Array.from(video.textTracks)) {
        track.mode = track.language === caption ? "hidden" : "disabled";
        if (track.language === caption && track.activeCues?.length) text = Array.from(track.activeCues).map((c) => (c as VTTCue).text).join("\n");
      }
      setCue(text);
    };
    sync();
    video.addEventListener("timeupdate", sync);
    return () => video.removeEventListener("timeupdate", sync);
  }, [playerRef, caption]);

  const video = () => playerRef.current;
  const seek = (s: number) => {
    const to = Math.max(0, Math.min(total, s));
    const v = video();
    if (v) v.currentTime = to;
    setNow(to);
    onTime?.(to);
  };
  const toggle = () => {
    const v = video();
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };
  const fromPointer = (e: { clientX: number; currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * total;
  };

  return (
    <div
      ref={frameRef}
      role="presentation"
      tabIndex={-1}
      onKeyDown={(e) => {
        // the player's keys stay in the player; the editor's own keys (J, F, N) keep working elsewhere
        if (e.target !== e.currentTarget && (e.target as HTMLElement).closest("button, input")) return;
        if (e.code === "Space") toggle();
        else if (e.code === "ArrowLeft") seek(now - 5);
        else if (e.code === "ArrowRight") seek(now + 5);
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
      className="@container overflow-hidden rounded-md bg-ink shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <div className="relative aspect-video">
        <video
          ref={playerRef}
          src={src}
          playsInline
          crossOrigin="anonymous"
          aria-label={title}
          onClick={toggle}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => {
            setNow(e.currentTarget.currentTime);
            onTime?.(e.currentTarget.currentTime);
          }}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration);
            onLoadedMetadata(e);
          }}
          className="size-full cursor-pointer"
        >
          {tracks.filter((tr) => tr.fileUrl).map((tr) => (
            <track key={tr.id ?? tr.languageCode} kind="captions" src={tr.fileUrl} srcLang={tr.languageCode} label={tr.displayName ?? tr.languageCode} />
          ))}
        </video>
        {playing ? null : (
          <button type="button" onClick={toggle} aria-label={t("editor.player.play")} className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-lg transition-colors duration-fast hover:bg-white [&_svg]:size-7">
            <Play aria-hidden className="translate-x-0.5" />
          </button>
        )}
        {(overlayText ?? cue) ? <p className="pointer-events-none absolute inset-x-0 bottom-4 m-0 px-6 text-center"><span className="whitespace-pre-line rounded-sm bg-ink/80 px-3 py-1.5 text-base font-semibold leading-snug text-white">{overlayText ?? cue}</span></p> : null}
      </div>

      <div ref={controlsRef} className="px-3 pb-2 pt-3">
        <div
          className="group relative h-6 cursor-pointer"
          onMouseMove={(e) => setHover(fromPointer(e))}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => seek(fromPointer(e))}
          role="slider"
          tabIndex={0}
          aria-label={t("editor.player.seek")}
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(now)}
          aria-valuetext={`${mmss(now)} / ${mmss(total)}`}
          onKeyDown={(e) => {
            if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
              e.preventDefault();
              e.stopPropagation();
              seek(now + (e.code === "ArrowLeft" ? -5 : 5));
            }
          }}
        >
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/20" />
          <span aria-hidden className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white" style={{ width: at(now) }} />
          <span aria-hidden className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-sm" style={{ left: at(now) }} />
          {hover !== null ? (
            <span aria-hidden className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-white px-1.5 py-0.5 text-xs font-bold tabular-nums text-ink shadow-sm" style={{ left: at(hover) }}>{mmss(hover)}</span>
          ) : null}
          {questions.map((q) => (
            <span key={q.id} className="group/pin absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: at(q.timestampSeconds ?? 0) }}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  seek(q.timestampSeconds ?? 0);
                }}
                aria-label={`${mmss(q.timestampSeconds ?? 0)} · ${q.questionText}`}
                className="grid size-7 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span aria-hidden className="block size-3.5 rotate-45 rounded-sm bg-pop ring-2 ring-ink" />
              </button>
              <span className={cn("invisible absolute bottom-6 z-sticky w-64 rounded-md bg-surface p-3 text-left opacity-0 shadow-lg transition-[opacity,visibility] duration-fast group-hover/pin:visible group-hover/pin:opacity-100 group-focus-within/pin:visible group-focus-within/pin:opacity-100", side(q.timestampSeconds ?? 0))}>
                <span className="mb-1 flex items-center gap-1.5 text-xs font-bold text-fg-muted"><CircleHelp aria-hidden className="size-3.5 text-pop-depth" />{mmss(q.timestampSeconds ?? 0)}</span>
                <span className="line-clamp-3 block text-sm text-fg">{q.questionText}</span>
                {locked ? null : (
                  <button type="button" onClick={(e) => { e.stopPropagation(); onQuestion(q, q.timestampSeconds ?? 0); }} className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-brand hover:bg-brand-subtle [&_svg]:size-3.5">
                    <Pencil aria-hidden />
                    {t("editor.player.editQuestion")}
                  </button>
                )}
              </span>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1 text-white">
          <Tip label={playing ? t("editor.player.pause") : t("editor.player.play")} keys="Space"><button type="button" onClick={toggle} aria-label={playing ? t("editor.player.pause") : t("editor.player.play")} className={bar}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</button></Tip>
          <Tip label={t("editor.player.back")}><button type="button" onClick={() => seek(now - 10)} aria-label={t("editor.player.back")} className={cn(bar, "@max-xl:hidden")}><RotateCcw aria-hidden /></button></Tip>
          <Tip label={t("editor.player.forward")}><button type="button" onClick={() => seek(now + 10)} aria-label={t("editor.player.forward")} className={cn(bar, "@max-xl:hidden")}><RotateCw aria-hidden /></button></Tip>
          <span className="ml-1 whitespace-nowrap text-sm font-semibold tabular-nums text-white/90">{mmss(now)} <span className="text-white/50">/ {mmss(total)}</span></span>
          <span className="flex-1" />
          {locked ? null : (
            <Tip label={t("editor.player.addQuestionTip")}>
            <button type="button" onClick={() => onQuestion(null, Math.floor(now))} aria-label={t("editor.player.addQuestion", { time: mmss(now) })} className="mr-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm bg-white/10 px-3 text-sm font-bold text-white transition-colors duration-fast hover:bg-white/20 @max-sm:px-2.5 [&_svg]:size-4 [&_svg]:text-pop">
              <Plus aria-hidden />
              <span className="@max-2xl:hidden">{t("editor.player.addQuestion", { time: mmss(now) })}</span>
              <span className="@max-sm:sr-only @2xl:hidden">{t("editor.player.addQuestionShort")}</span>
            </button>
            </Tip>
          )}
          <DropdownMenu modal={false}>
            <Tip label={t("editor.player.captions")}>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label={t("editor.player.captions")} className={cn(bar, caption && "text-white after:absolute")}><Captions aria-hidden className={caption ? "text-pop" : undefined} /></button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setCaption(null)} className={cn(!caption && "font-bold text-brand")}>{t("editor.player.captionsOff")}</DropdownMenuItem>
              {tracks.map((tr) => (
                <DropdownMenuItem key={tr.id ?? tr.languageCode} onSelect={() => setCaption(tr.languageCode ?? null)} className={cn(caption === tr.languageCode && "font-bold text-brand")}>
                  {tr.displayName ?? tr.languageCode}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu modal={false}>
            <Tip label={t("editor.player.speed")}>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label={t("editor.player.speed")} className={cn(bar, "w-auto px-2 text-sm font-bold tabular-nums @max-sm:hidden")}>{speed}×</button>
            </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end">
              {SPEEDS.map((s) => (
                <DropdownMenuItem
                  key={s}
                  onSelect={() => {
                    setSpeed(s);
                    const v = video();
                    if (v) v.playbackRate = s;
                  }}
                  className={cn("tabular-nums", s === speed && "font-bold text-brand")}
                >
                  {s}×
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Tip label={muted ? t("editor.player.unmute") : t("editor.player.mute")}>
          <button
            type="button"
            onClick={() => {
              const v = video();
              if (v) v.muted = !v.muted;
              setMuted((m) => !m);
            }}
            aria-label={muted ? t("editor.player.unmute") : t("editor.player.mute")}
            className={cn(bar, "@max-sm:hidden")}
          >
            {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </button>
          </Tip>
          <Tip label={t("editor.player.fullscreen")}><button type="button" onClick={() => void frameRef.current?.requestFullscreen?.()} aria-label={t("editor.player.fullscreen")} className={bar}><Maximize aria-hidden /></button></Tip>
        </div>
      </div>
    </div>
  );
}

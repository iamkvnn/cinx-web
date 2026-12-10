import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader, Maximize2, Minimize2, Pause, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { playbackTime, setLectureDuration } from "../lib/lecture-media";

/** How far the video may drift from the room before it is moved back; the room's position moves in whole seconds. */
const DRIFT = 2;

interface Props {
  src: string;
  title: string;
  /** The room's playback: the host plays, pauses and seeks; everyone else follows. */
  playing: boolean;
  position: number;
  /** Shown while the video loads, and in its place in previews. */
  poster?: string;
  /** Previews: nothing is loaded; the poster stands in, with sound blocked as on a first visit. */
  demo?: boolean;
  className?: string;
}

/**
 * The lecture video floating over the world, the same in 2D and 3D. It follows the room (play, pause, position) and
 * offers only sound and size: muted when the browser refuses sound, with "Bật tiếng" to bring it back.
 */
export function LectureVideo(props: Props) {
  // another lesson is another element: nothing of the last one carries over
  return <Player key={props.src} {...props} />;
}

function Player({ src, title, playing, position, poster, demo, className }: Props) {
  const { t } = useTranslation("campus");
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(!!demo);
  const [buffering, setBuffering] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(!!demo);
  const [blocked, setBlocked] = useState(!!demo);
  const [volume, setVolume] = useState(1);
  const [duration, setDuration] = useState<number | null>(demo ? 45 * 60 : null);
  const [expanded, setExpanded] = useState(false);
  const over = duration !== null && position >= duration;

  // sound needs a gesture in some browsers: play muted then, and say how to turn it on
  const start = useEffectEvent(() => {
    const v = video.current;
    v?.play().catch((e: unknown) => {
      if (!(e instanceof DOMException) || e.name !== "NotAllowedError" || v.muted) return;
      v.muted = true;
      setMuted(true);
      setBlocked(true);
      void v.play().catch(() => undefined);
    });
  });

  useEffect(() => {
    const v = video.current;
    if (!v || !ready || demo) return;
    if (Math.abs(v.currentTime - position) > DRIFT) v.currentTime = position;
    // play() on an ended video starts it over; the room's position reaches the end a second later
    if (playing && !over && v.paused && !v.ended) start();
    else if ((!playing || over) && !v.paused) v.pause();
  }, [playing, position, ready, demo, over]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = muted;
    v.volume = volume;
  }, [muted, volume]);

  // expanded, the panel is a modal: focus moves in, Tab stays inside, and returns to the expand button on close
  useEffect(() => {
    if (!expanded) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () => [...(box.current?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])") ?? [])];
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setExpanded(false);
      if (e.key !== "Tab") return;
      const all = focusables();
      if (!all.length) return;
      const first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [expanded]);

  const sound = (on: boolean) => {
    // inside the gesture itself: a browser may pause a video unmuted outside one
    if (video.current) video.current.muted = !on;
    setMuted(!on);
    if (on) setBlocked(false);
    if (on && volume === 0) setVolume(1);
  };
  const retry = () => {
    setFailed(false);
    setReady(false);
    video.current?.load();
  };
  const SizeIcon = expanded ? Minimize2 : Maximize2;
  const sizeLabel = expanded ? t("lecture.collapse") : t("lecture.expand");
  const quiet = muted || volume === 0;

  return (
    <div
      ref={box}
      role={expanded ? "dialog" : "region"}
      aria-modal={expanded || undefined}
      aria-label={expanded ? title : t("lecture.video")}
      onClick={expanded ? (e) => e.target === e.currentTarget && setExpanded(false) : undefined}
      onKeyDown={expanded ? (e) => e.key === "Escape" && setExpanded(false) : undefined}
      className={cn("pointer-events-auto", expanded ? "fixed inset-0 z-modal grid grid-cols-1 place-items-center bg-scrim p-4 animate-fade-in md:p-10" : className)}
    >
      <section className={cn("campus-chunk p-1.5", expanded && "w-full max-w-[min(64rem,calc((100dvh_-_9rem)*16/9))] animate-pop-in p-2")}>
        {expanded && (
          <header className="flex items-center gap-3 px-2 pb-2 pt-1">
            <span className="min-w-0 flex-1">
              <b className="block truncate text-base">{title}</b>
              <span className="block truncate text-xs text-fg-muted">{t("lecture.synced")}</span>
            </span>
            <Tooltip content={t("lecture.collapse")}>
              <Button variant="ghost" size="iconSm" aria-label={t("lecture.collapse")} onClick={() => setExpanded(false)}><Minimize2 aria-hidden /></Button>
            </Tooltip>
          </header>
        )}
        <div className="relative aspect-video overflow-hidden rounded-lg bg-ink">
          <video
            ref={video}
            src={demo ? undefined : src}
            poster={poster}
            playsInline
            preload="auto"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) {
                setDuration(d);
                setLectureDuration(src, d);
              }
              setReady(true);
            }}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => setBuffering(false)}
            onCanPlay={() => setBuffering(false)}
            onError={() => setFailed(true)}
            className="size-full object-contain"
          >
            <track kind="captions" />
          </video>
          {failed ? (
            <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-ink/80 p-4 text-center">
              <p className="m-0 max-w-xs text-sm font-semibold text-white">{t("lecture.error")}</p>
              <Button variant="secondary" size="sm" onClick={retry}><RotateCcw aria-hidden />{t("lecture.retry")}</Button>
            </div>
          ) : !ready || (buffering && playing) ? (
            <div role="status" className="absolute inset-0 grid place-items-center">
              <Loader aria-hidden className="size-7 text-white/80 motion-safe:animate-spin" />
              <span className="sr-only">{t("lecture.loading")}</span>
            </div>
          ) : !playing || over ? (
            <div className="absolute inset-0 grid place-items-center bg-ink/30">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1.5 text-sm font-semibold text-white">
                <Pause aria-hidden className="size-4" />{over ? t("lecture.ended") : t("lecture.paused")}
              </span>
            </div>
          ) : null}
          {blocked && muted && !failed && (
            <Button variant="secondary" size="sm" onClick={() => sound(true)} className="campus-pop absolute bottom-2 left-2 shadow-md">
              <VolumeX aria-hidden />{t("lecture.unmute")}
            </Button>
          )}
        </div>
        <div className="flex items-center gap-1 px-1 pt-1.5">
          <span className="flex min-w-0 flex-1 items-center gap-2 pl-1 text-xs font-semibold text-fg-muted">
            {playing && !over
              ? <span className="campus-live-dot size-2 shrink-0 rounded-full bg-bad text-bad" />
              : <Pause aria-hidden className="size-3.5 shrink-0" />}
            <span className="truncate">{playing && !over ? t("lecture.playing") : over ? t("lecture.ended") : t("lecture.paused")}</span>
            <span className="shrink-0 tabular-nums text-fg">{playbackTime(position)}{duration ? <span className="text-fg-muted"> / {playbackTime(duration)}</span> : null}</span>
          </span>
          <Tooltip content={quiet ? t("lecture.unmute") : t("lecture.mute")}>
            <Button variant="ghost" size="iconSm" aria-label={quiet ? t("lecture.unmute") : t("lecture.mute")} aria-pressed={quiet} onClick={() => sound(quiet)}>
              {quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
            </Button>
          </Tooltip>
          <input
            type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label={t("lecture.volume")}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVolume(v);
              setMuted(v === 0);
              if (v > 0) setBlocked(false);
            }}
            className="h-6 w-20 cursor-pointer accent-brand max-sm:hidden"
          />
          <Tooltip content={sizeLabel}>
            <Button variant="ghost" size="iconSm" aria-label={sizeLabel} onClick={() => setExpanded((x) => !x)}><SizeIcon aria-hidden /></Button>
          </Tooltip>
        </div>
      </section>
    </div>
  );
}

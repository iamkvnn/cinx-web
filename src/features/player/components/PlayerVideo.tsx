import Hls from "hls.js";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MutableRefObject, type PointerEvent, type ReactNode } from "react";
import { AlertCircle, Clock, Gauge, Maximize2, Minimize2, PictureInPicture2, Pause, Play, RotateCcw, Settings, Subtitles, Volume2, VolumeX } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  getVideoQuestionsAction,
  getVideoQuestionSubmissionsAction,
  submitVideoQuestionAnswerAction,
  trackVideoProgressAction,
} from "@/features/learning/api/learning";
import { clock } from "@/features/catalog/components/course/course-model";
import { cn } from "@/shared/lib/utils";
import type { VideoLessonResponse, VideoQuestionResponse } from "@/shared/types/course";
import { emitOwlCue } from "@/shared/ui/learn/owl-bus";
import { InVideoQuestion, type AnswerResult } from "./InVideoQuestion";

export interface VideoControl {
  seek: (seconds: number) => void;
  time: () => number;
}

interface PlayerVideoProps {
  courseId: string;
  lessonId: string;
  poster?: string;
  video: VideoLessonResponse | null;
  resumeSeconds: number | null;
  /** A deep link's moment (`?t=`): it wins over both resume positions. */
  startAt?: number | null;
  /** The parent reads the time for notes and seeks from note chips. */
  controlRef: MutableRefObject<VideoControl | null>;
  /** About once a second while playing. */
  onPosition?: (seconds: number) => void;
  /** After a tracking POST past 80%, so progress can be refetched (the backend completes the lesson). */
  onNearlyDone?: () => void;
  onQuestions?: (info: { total: number; nextAt: number | null }) => void;
  /** The page shrank the player into a corner while its lesson is scrolled away: compact controls, no checkpoint card. */
  mini?: boolean;
  /** Offer the browser's picture-in-picture on the mini player (desktop; a phone's corner is too small for the button). */
  pip?: boolean;
  /** Back to the full player; the mini player's own button, and what an in-video question asks for. */
  onExpand?: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SPEED_KEY = "cinx.player.speed";
const SUBTITLE_KEY = "cinx:preferred-subtitle-language";
type Level = { index: number; label: string; height: number };

function storedSpeed() {
  try {
    const value = Number(localStorage.getItem(SPEED_KEY));
    return SPEEDS.includes(value) ? value : 1;
  } catch {
    return 1;
  }
}

/** HLS player with speed, subtitles, quality, in-video checkpoints (VA) and watch tracking (ported from LearningVideoLesson). */
export function PlayerVideo({ courseId, lessonId, poster, video, resumeSeconds, startAt = null, controlRef, onPosition, onNearlyDone, onQuestions, mini = false, pip = false, onExpand }: PlayerVideoProps) {
  const { t } = useTranslation("player");
  const shellRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastTracked = useRef(0);
  const lastReported = useRef(-1);
  const passedThisRun = useRef<Set<string>>(new Set());
  const nearlyDoneSent = useRef(false);
  const [error, setError] = useState<string>();
  const [questions, setQuestions] = useState<VideoQuestionResponse[]>([]);
  const [answered, setAnswered] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<VideoQuestionResponse>();
  const [levels, setLevels] = useState<Level[]>([]);
  const [quality, setQuality] = useState("-1");
  const [duration, setDuration] = useState(0);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [speed, setSpeed] = useState(storedSpeed);
  const [menu, setMenu] = useState<"speed" | "subtitles" | "quality" | null>(null);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const tracks = (video?.subtitles ?? []).filter((track) => track.fileUrl && track.status === "READY");
  const canPip = typeof document !== "undefined" && document.pictureInPictureEnabled === true;

  // a checkpoint question needs the full player
  useEffect(() => {
    if (mini && active) onExpand?.();
  }, [mini, active, onExpand]);

  // subtitles: stored preference, else the default track
  useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem(SUBTITLE_KEY); } catch { /* no storage */ }
    if (stored && tracks.some((s) => s.languageCode === stored)) setSubtitle(stored);
    else setSubtitle(tracks.find((s) => s.isDefault)?.languageCode ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, tracks.length]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;
    const sync = () => {
      for (const track of Array.from(player.textTracks)) track.mode = subtitle && track.language === subtitle ? "showing" : "disabled";
    };
    sync();
    player.textTracks.addEventListener("addtrack", sync);
    return () => player.textTracks.removeEventListener("addtrack", sync);
  }, [subtitle, tracks.length]);

  // stream
  useEffect(() => {
    const player = videoRef.current;
    const source = video?.videoUrl;
    hlsRef.current?.destroy();
    hlsRef.current = null;
    setError(undefined);
    if (!player || !source) return;
    if (player.canPlayType("application/vnd.apple.mpegurl")) { player.src = source; return; }
    if (!Hls.isSupported()) return;
    const hls = new Hls({ enableWorker: true, backBufferLength: 30, maxBufferLength: 30, maxMaxBufferLength: 90, startLevel: -1, capLevelToPlayerSize: true });
    hlsRef.current = hls;
    hls.loadSource(source);
    hls.attachMedia(player);
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      setQuality("-1");
      setLevels(hls.levels
        .map((level, index) => ({ index, height: level.height || 0, label: level.height ? `${level.height}p` : `${Math.round((level.bitrate || 0) / 1000)} kbps` }))
        .filter((level, i, list) => list.findIndex((l) => l.label === level.label) === i)
        .sort((a, b) => b.height - a.height));
    });
    hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => setQuality(hls.autoLevelEnabled ? "-1" : String(data.level)));
    hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) setError(t("video.streamError")); });
    return () => { hls.destroy(); if (hlsRef.current === hls) hlsRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video?.videoUrl]);

  useEffect(() => { if (videoRef.current) videoRef.current.playbackRate = speed; }, [speed, video?.videoUrl]);

  // checkpoints and what is already answered
  useEffect(() => {
    let cancelled = false;
    passedThisRun.current = new Set();
    nearlyDoneSent.current = false;
    lastTracked.current = 0;
    Promise.all([getVideoQuestionsAction(courseId, lessonId), getVideoQuestionSubmissionsAction(courseId, lessonId)]).then(([qs, subs]) => {
      if (cancelled) return;
      if (qs?.success) setQuestions([...(qs.data ?? [])].sort((a: VideoQuestionResponse, b: VideoQuestionResponse) => (a.timestampSeconds ?? 0) - (b.timestampSeconds ?? 0)));
      if (subs?.success) setAnswered(new Set((subs.data ?? []).map((s) => s.videoAssessmentId).filter((id): id is string => Boolean(id))));
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [courseId, lessonId]);

  useEffect(() => {
    const next = questions.find((q) => q.id && !answered.has(q.id));
    onQuestions?.({ total: questions.length, nextAt: next?.timestampSeconds ?? null });
  }, [questions, answered, onQuestions]);

  // resume: the local position wins over the server's, as before
  useEffect(() => {
    const player = videoRef.current;
    let start = resumeSeconds ?? 0;
    try {
      const stored = Number.parseInt(localStorage.getItem(`cinx:video-progress:${courseId}:${lessonId}`) ?? "", 10);
      if (stored > 0) start = stored;
    } catch { /* no storage */ }
    if (startAt !== null) start = startAt;
    if (!player || (start <= 0 && startAt === null)) return;
    const apply = () => { player.currentTime = start; setNow(start); lastTracked.current = start; };
    if (player.readyState >= 1) { apply(); return; }
    player.addEventListener("loadedmetadata", apply, { once: true });
    return () => player.removeEventListener("loadedmetadata", apply);
  }, [courseId, lessonId, resumeSeconds, startAt]);

  const track = useCallback(async (force = false) => {
    const player = videoRef.current;
    if (!player) return;
    const position = Math.floor(player.currentTime);
    if (position < 1) return;
    if (!force && (player.paused || position - lastTracked.current < 10)) return;
    lastTracked.current = position;
    try { localStorage.setItem(`cinx:video-progress:${courseId}:${lessonId}`, String(position)); } catch { /* no storage */ }
    await trackVideoProgressAction(courseId, lessonId, { currentPosition: position });
    if (!nearlyDoneSent.current && player.duration > 0 && position >= player.duration * 0.8) {
      nearlyDoneSent.current = true;
      onNearlyDone?.();
    }
  }, [courseId, lessonId, onNearlyDone]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") void track(true); };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => { window.removeEventListener("pagehide", onHide); document.removeEventListener("visibilitychange", onHide); };
  }, [track]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === shellRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    controlRef.current = {
      seek: (seconds) => { const p = videoRef.current; if (p) { p.currentTime = Math.max(0, seconds); setNow(p.currentTime); } },
      time: () => Math.floor(videoRef.current?.currentTime ?? 0),
    };
    return () => { controlRef.current = null; };
  }, [controlRef]);

  function onTime() {
    const player = videoRef.current;
    if (!player) return;
    setNow(player.currentTime);
    const second = Math.floor(player.currentTime);
    if (second !== lastReported.current) { lastReported.current = second; onPosition?.(second); }
    void track();
    if (active) return;
    // seeking back before a checkpoint re-arms it
    for (const q of questions) {
      if (q.id && typeof q.timestampSeconds === "number" && second <= q.timestampSeconds - 1) passedThisRun.current.delete(q.id);
    }
    const due = questions.find((q) => q.id && (q.timestampSeconds ?? -1) >= 0 && second >= (q.timestampSeconds ?? 0) && !passedThisRun.current.has(q.id));
    if (!due) return;
    player.pause();
    setActive(due);
  }

  async function answer(optionIds: string[]): Promise<AnswerResult> {
    if (!active?.id) return "failed";
    const res = await submitVideoQuestionAnswerAction(courseId, lessonId, { videoAssessmentId: active.id, userAnswer: `[${[...optionIds].sort((a, b) => a.localeCompare(b)).join(", ")}]` });
    if (!res.success) {
      if (res.code !== "VIDEO_QUESTION_ANSWER_INCORRECT") return "failed";
      emitOwlCue("cheer", "answer");
      return "wrong";
    }
    emitOwlCue("praise", "answer");
    setAnswered((current) => new Set(current).add(active.id!));
    passedThisRun.current.add(active.id);
    setActive(undefined);
    void videoRef.current?.play().catch(() => undefined);
    return "right";
  }

  function rewindFromQuestion() {
    const player = videoRef.current;
    if (!player || !active) return;
    player.currentTime = Math.max(0, (active.timestampSeconds ?? 0) - 30);
    setActive(undefined);
    void player.play().catch(() => undefined);
  }

  const toggle = () => { const p = videoRef.current; if (!p || active) return; if (p.paused) void p.play().catch(() => undefined); else p.pause(); };
  const seekBy = (delta: number) => { const p = videoRef.current; if (!p || active) return; p.currentTime = Math.min(duration || Number.MAX_SAFE_INTEGER, Math.max(0, p.currentTime + delta)); setNow(p.currentTime); };
  const toggleMute = () => { const p = videoRef.current; if (!p) return; p.muted = !p.muted; setMuted(p.muted); };
  const changeSpeed = (value: number) => { setSpeed(value); setMenu(null); try { localStorage.setItem(SPEED_KEY, String(value)); } catch { /* no storage */ } };
  const stepSpeed = (dir: 1 | -1) => changeSpeed(SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, SPEEDS.indexOf(speed) + dir))]);
  function pickQuality(index: number) {
    setQuality(String(index));
    if (hlsRef.current) hlsRef.current.currentLevel = index;
    setMenu(null);
  }
  const togglePip = () => {
    if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => undefined);
    else void videoRef.current?.requestPictureInPicture?.().catch(() => undefined);
  };
  const toggleFullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined); else void shellRef.current?.requestFullscreen?.().catch(() => undefined); };

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || active) return;
    const key = event.key;
    if (event.code === "Space" || key === "k" || key === "K") { event.preventDefault(); toggle(); }
    else if (key === "ArrowLeft") { event.preventDefault(); seekBy(-10); }
    else if (key === "ArrowRight") { event.preventDefault(); seekBy(10); }
    else if (key === "m" || key === "M") { event.preventDefault(); toggleMute(); }
    else if (key === "f" || key === "F") { event.preventDefault(); toggleFullscreen(); }
    else if (key === "<") { event.preventDefault(); stepSpeed(-1); }
    else if (key === ">") { event.preventDefault(); stepSpeed(1); }
  }

  function seekFromPointer(event: PointerEvent<HTMLDivElement>) {
    const p = videoRef.current;
    if (!p || duration <= 0 || active) return;
    const rect = event.currentTarget.getBoundingClientRect();
    p.currentTime = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) * duration;
    setNow(p.currentTime);
  }

  if (!video?.videoUrl) {
    return (
      <div className="relative grid aspect-video place-items-center overflow-hidden rounded-[18px] bg-ink p-5 text-center font-learn text-white">
        <div className="flex max-w-[460px] flex-col items-center gap-2.5">
          <span className="grid size-14 place-items-center rounded-[18px] bg-white/10 text-pop"><Clock aria-hidden className="size-[26px]" /></span>
          <b className="text-lg font-extrabold">{t("video.processingTitle")}</b>
          <p className="m-0 text-sm font-medium leading-relaxed text-white/70">{t("video.processingText")}</p>
        </div>
      </div>
    );
  }

  const pct = duration > 0 ? Math.min(100, (now / duration) * 100) : 0;
  const index = active ? questions.findIndex((q) => q.id === active.id) : -1;
  const control = "grid size-9 place-items-center rounded-full text-white hover:bg-white/15";

  return (
    <div
      ref={shellRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={t("video.player")}
      className={cn("group relative aspect-video overflow-hidden bg-black font-learn outline-none focus-visible:ring-2 focus-visible:ring-pop", mini ? "rounded-xl shadow-xl" : "rounded-[18px]")}
    >
      <video
        ref={videoRef}
        className={cn("size-full bg-black object-contain transition", active && "scale-[1.04] brightness-[.35] saturate-[.7] blur-[3px] motion-reduce:blur-0")}
        playsInline
        preload="metadata"
        crossOrigin="anonymous"
        poster={poster}
        onLoadedMetadata={() => { const p = videoRef.current; if (p && Number.isFinite(p.duration)) { setDuration(p.duration); p.playbackRate = speed; } }}
        onDurationChange={() => { const p = videoRef.current; if (p && Number.isFinite(p.duration)) setDuration(p.duration); }}
        onTimeUpdate={onTime}
        onSeeked={() => { void track(true); onTime(); }}
        onPlay={() => setPlaying(true)}
        onPause={() => { setPlaying(false); void track(true); }}
        onEnded={() => void track(true)}
        onClick={toggle}
      >
        {tracks.map((track) => (
          <track key={`${track.languageCode}-${track.fileUrl}`} kind="subtitles" src={track.fileUrl} srcLang={track.languageCode || "vi"} label={track.displayName || track.languageCode || "Subtitle"} default={track.isDefault} />
        ))}
      </video>

      {questions.length > 0 && !active && !mini ? (
        <span className="absolute right-3.5 top-3.5 inline-flex h-[30px] items-center gap-[7px] rounded-[10px] bg-black/55 px-[11px] text-xs font-bold text-white">
          <i className="size-[9px] rotate-45 rounded-[2px] bg-amber-400" />{t("video.questionsChip", { n: questions.length })}
        </span>
      ) : null}

      {active ? (
        <InVideoQuestion question={active} index={Math.max(0, index)} total={questions.length} atSeconds={active.timestampSeconds ?? 0} onAnswer={answer} onRewind={rewindFromQuestion} />
      ) : null}

      {mini ? (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pb-1 pt-6 text-white">
          <div className="flex items-center gap-0.5 px-1.5">
            <button type="button" onClick={toggle} className="grid size-8 place-items-center rounded-full hover:bg-white/15" aria-label={playing ? t("video.pause") : t("video.play")}>
              {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
            </button>
            <span className="text-xs font-bold tabular-nums">{clock(now)}</span>
            <span className="flex-1" />
            {canPip && pip ? (
              <button type="button" onClick={togglePip} className="grid size-8 place-items-center rounded-full hover:bg-white/15" aria-label={t("mini.pip")}>
                <PictureInPicture2 aria-hidden className="size-4" />
              </button>
            ) : null}
            <button type="button" onClick={onExpand} className="grid size-8 place-items-center rounded-full hover:bg-white/15" aria-label={t("mini.expand")}>
              <Maximize2 aria-hidden className="size-4" />
            </button>
          </div>
          <div aria-hidden className="mx-1.5 mt-0.5 h-0.5 rounded-full bg-white/25"><div className="h-full rounded-full bg-pop" style={{ width: `${pct}%` }} /></div>
        </div>
      ) : (
      <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-8 text-white">
        <div
          role="slider"
          tabIndex={0}
          aria-label={t("video.progress")}
          aria-valuemin={0}
          aria-valuemax={Math.floor(duration)}
          aria-valuenow={Math.floor(now)}
          aria-valuetext={`${clock(now)} / ${clock(duration)}`}
          onPointerDown={seekFromPointer}
          className="relative mb-2.5 h-4 cursor-pointer touch-none"
        >
          <div className="absolute inset-x-0 top-1/2 h-[5px] -translate-y-1/2 rounded-md bg-white/25">
            <div className="h-full rounded-md bg-pop" style={{ width: `${pct}%` }} />
          </div>
          {duration > 0 ? questions.filter((q) => typeof q.timestampSeconds === "number").map((q) => {
            const left = Math.min(100, ((q.timestampSeconds ?? 0) / duration) * 100);
            return (
              <button
                key={q.id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => { const p = videoRef.current; if (p) { p.currentTime = Math.max(0, (q.timestampSeconds ?? 0) - 1); void p.play().catch(() => undefined); } }}
                aria-label={t("video.jump", { t: clock(q.timestampSeconds ?? 0) })}
                className={cn("absolute top-1/2 size-[11px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] shadow-[0_0_0_2px_rgba(0,0,0,.5)]", q.id && answered.has(q.id) ? "bg-ok" : "bg-amber-400")}
                style={{ left: `${left}%` }}
              />
            );
          }) : null}
          <span className="pointer-events-none absolute top-1/2 size-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${pct}%` }} />
        </div>
        <div className="flex items-center gap-1.5 text-[13px] font-bold">
          <button type="button" onClick={toggle} className={control} aria-label={playing ? t("video.pause") : t("video.play")}>
            {playing ? <Pause aria-hidden className="size-[19px]" /> : <Play aria-hidden className="size-[19px]" />}
          </button>
          <button type="button" onClick={() => seekBy(-10)} className={control} aria-label={t("video.rewind")}><RotateCcw aria-hidden className="size-[18px]" /></button>
          <button type="button" onClick={toggleMute} className={control} aria-label={muted ? t("video.unmute") : t("video.mute")}>
            {muted ? <VolumeX aria-hidden className="size-[19px]" /> : <Volume2 aria-hidden className="size-[19px]" />}
          </button>
          <input
            type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume} aria-label={t("video.volume")}
            onChange={(e) => { const p = videoRef.current; const v = Number(e.target.value); if (p) { p.volume = v; p.muted = v === 0; } setVolume(v); setMuted(v === 0); }}
            className="hidden h-1 w-20 accent-[var(--color-pop)] sm:block"
          />
          <span className="ml-1 tabular-nums">{clock(now)} / {clock(duration)}</span>
          <span className="flex-1" />
          <Menu
            open={menu === "speed"}
            onToggle={() => setMenu(menu === "speed" ? null : "speed")}
            label={t("video.speed")}
            trigger={<span className="inline-flex h-[26px] items-center gap-[5px] rounded-lg bg-white/15 px-[9px] text-xs font-extrabold"><Gauge aria-hidden className="size-3.5" />{speed}x</span>}
            items={SPEEDS.map((s) => ({ key: String(s), label: `${s}x`, on: s === speed, pick: () => changeSpeed(s) }))}
          />
          {tracks.length > 0 ? (
            <Menu
              open={menu === "subtitles"}
              onToggle={() => setMenu(menu === "subtitles" ? null : "subtitles")}
              label={t("video.subtitles")}
              trigger={<Subtitles aria-hidden className={cn("size-[19px]", subtitle && "text-pop")} />}
              items={[
                { key: "off", label: t("video.subtitlesOff"), on: !subtitle, pick: () => { setSubtitle(null); setMenu(null); try { localStorage.removeItem(SUBTITLE_KEY); } catch { /* */ } } },
                ...tracks.map((track) => ({
                  key: track.languageCode || track.fileUrl || "",
                  label: track.displayName || track.languageCode || "",
                  on: subtitle === track.languageCode,
                  pick: () => { setSubtitle(track.languageCode ?? null); setMenu(null); try { if (track.languageCode) localStorage.setItem(SUBTITLE_KEY, track.languageCode); } catch { /* */ } },
                })),
              ]}
            />
          ) : null}
          {levels.length > 1 ? (
            <Menu
              open={menu === "quality"}
              onToggle={() => setMenu(menu === "quality" ? null : "quality")}
              label={t("video.quality")}
              trigger={<Settings aria-hidden className="size-[19px]" />}
              items={[{ index: -1, label: t("video.auto") }, ...levels].map((level) => ({
                key: String(level.index),
                label: level.label,
                on: quality === String(level.index),
                // runs on a click, never during render: the rule cannot see that through the items array
                // eslint-disable-next-line react-hooks/refs
                pick: () => pickQuality(level.index),
              }))}
            />
          ) : null}
          <button type="button" onClick={toggleFullscreen} className={control} aria-label={fullscreen ? t("video.exitFullscreen") : t("video.fullscreen")}>
            {fullscreen ? <Minimize2 aria-hidden className="size-[18px]" /> : <Maximize2 aria-hidden className="size-[18px]" />}
          </button>
        </div>
      </div>
      )}

      {error ? (
        <div role="alert" className="absolute inset-x-0 top-0 z-40 flex items-center gap-2 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-warn-strong">
          <AlertCircle aria-hidden className="size-4" />{error}
        </div>
      ) : null}
    </div>
  );
}

interface MenuProps {
  open: boolean;
  onToggle: () => void;
  label: string;
  trigger: ReactNode;
  items: { key: string; label: string; on: boolean; pick: () => void }[];
}

function Menu({ open, onToggle, label, trigger, items }: MenuProps) {
  return (
    <div className="relative">
      <button type="button" onClick={onToggle} aria-haspopup="menu" aria-expanded={open} aria-label={label} className="grid h-9 min-w-9 place-items-center rounded-full px-1 text-white hover:bg-white/15">
        {trigger}
      </button>
      {open ? (
        <div role="menu" className="absolute bottom-11 right-0 z-50 min-w-[120px] rounded-xl bg-ink/95 p-1.5 shadow-xl backdrop-blur">
          {items.map((item) => (
            <button key={item.key} type="button" role="menuitemradio" aria-checked={item.on} onClick={item.pick}
              className={cn("block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-bold hover:bg-white/10", item.on ? "text-pop" : "text-white/80")}>
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

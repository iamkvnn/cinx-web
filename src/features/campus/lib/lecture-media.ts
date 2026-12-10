import { useSyncExternalStore } from "react";

/**
 * What the lecture panel's video element learnt about the lecture video, for the host panel: its length is known only
 * once the element has loaded the metadata, and the room does not send it.
 */
let known: { src: string; duration: number } | null = null;
const listeners = new Set<() => void>();

export function setLectureDuration(src: string, duration: number) {
  if (!src || !Number.isFinite(duration) || duration <= 0 || (known?.src === src && known.duration === duration)) return;
  known = { src, duration };
  listeners.forEach((l) => l());
}

/** The length in seconds of the video at `src`, or null until a panel has loaded it. */
export function useLectureDuration(src: string) {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (src && known?.src === src ? known.duration : null),
  );
}

/** "4:05", "1:02:09": a playback time, the way video players write it. */
export function playbackTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

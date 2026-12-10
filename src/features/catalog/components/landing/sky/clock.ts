import { useSyncExternalStore } from "react";
import { skyAt, skyTimes, type SkyState } from "./skies";

/** What React renders from the sky: it changes a few times an hour, not every frame. */
export interface SkySnapshot {
  palette: SkyState["palette"];
  greeting: SkyState["greeting"];
  lights: SkyState["lights"];
  /** "HH:MM" for the clock chip */
  time: string;
}

export interface SkyClock {
  /** the latest full state, for the frame loop */
  get(): SkyState;
  snapshot(): SkySnapshot;
  subscribe(listener: () => void): () => void;
  /** starts ticking once a second and writes `data-sky`, `data-light`, `--lit`, `--sky-f` and `--night` on `root` */
  start(root: HTMLElement): () => void;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The sky follows the visitor's clock. In development `?t=<hour>` pins the hour (e.g. `?t=21.5`) to check a time of
 * day without waiting for it.
 */
export function createSkyClock(): SkyClock {
  const pinned = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get("t") ?? Number.NaN) : Number.NaN;
  const hourNow = () => {
    if (Number.isFinite(pinned)) return pinned;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  };
  let day = new Date().toDateString();
  let times = skyTimes();
  let state = skyAt(hourNow(), times);
  const make = (s: SkyState): SkySnapshot => ({
    palette: s.palette,
    greeting: s.greeting,
    lights: s.lights,
    time: `${pad(Math.floor(s.hour) % 24)}:${pad(Math.floor((s.hour % 1) * 60))}`,
  });
  const same = (x: SkySnapshot, y: SkySnapshot) =>
    x.palette === y.palette && x.greeting === y.greeting && x.time === y.time && x.lights.join() === y.lights.join();
  let snap = make(state);
  const listeners = new Set<() => void>();

  const tick = (root: HTMLElement) => {
    if (new Date().toDateString() !== day) { day = new Date().toDateString(); times = skyTimes(); }
    state = skyAt(hourNow(), times);
    root.dataset.sky = state.palette;
    root.dataset.light = state.f < 0.5 ? state.lights[0] : state.lights[1];
    root.style.setProperty("--lit", String(Math.round(state.lightF * 50) / 50));
    root.style.setProperty("--sky-f", String(Math.round(state.f * 50) / 50));
    root.style.setProperty("--night", String(Math.round(state.night * 20) / 20));
    const next = make(state);
    if (!same(next, snap)) {
      snap = next;
      listeners.forEach((l) => l());
    }
  };

  return {
    get: () => state,
    snapshot: () => snap,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start(root) {
      tick(root);
      const id = window.setInterval(() => tick(root), 1000);
      return () => window.clearInterval(id);
    },
  };
}

export function useSkySnapshot(clock: SkyClock) {
  return useSyncExternalStore(clock.subscribe, clock.snapshot);
}

/**
 * How the landing draws its hill (ui-spec ui-v2-landing § Viewports): `full` is WebGL (the 3D hill, or its 2D painting
 * on a weaker device), `lite` the hill's stills in CSS, `still` lite with nothing moving (reduced motion).
 */
export type RenderMode = "full" | "lite" | "still";

interface DeviceHints { deviceMemory?: number; connection?: { saveData?: boolean } }

/** The mode a dev URL pins with `?mode=`; a pinned full mode keeps WebGL even when frames run slow (preview boards). */
export function forcedRenderMode(): RenderMode | null {
  if (!import.meta.env.DEV) return null;
  const forced = new URLSearchParams(window.location.search).get("mode");
  return forced === "full" || forced === "lite" || forced === "still" ? forced : null;
}

const SLOW_KEY = "cinx.landing.slow";

/** A previous visit found this machine too slow for the 3D hill; the next visit starts on the stills. */
export function rememberSlow() {
  try { localStorage.setItem(SLOW_KEY, "1"); } catch { /* storage is off */ }
}

function ranSlow(): boolean {
  try { return localStorage.getItem(SLOW_KEY) === "1"; } catch { return false; }
}

export function pickRenderMode(reducedMotion: boolean): RenderMode {
  if (reducedMotion) return "still";
  if (import.meta.env.DEV) {
    const forced = new URLSearchParams(window.location.search).get("mode");
    if (forced === "full" || forced === "lite" || forced === "still") return forced;
  }
  if ((navigator as Navigator & DeviceHints).connection?.saveData === true) return "lite";
  if (startsFlat() || ranSlow()) return "lite";
  try {
    return document.createElement("canvas").getContext("webgl2") ? "full" : "lite";
  } catch {
    return "lite";
  }
}

/** A weak machine (little memory or few cores) draws the stills, which look the same as the 3D hill; a dev URL can ask with `?hill=2d`. */
export function startsFlat(): boolean {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("hill") === "2d") return true;
  const nav = navigator as Navigator & DeviceHints;
  return (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
}

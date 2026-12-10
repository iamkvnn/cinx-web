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

export function pickRenderMode(reducedMotion: boolean): RenderMode {
  if (reducedMotion) return "still";
  if (import.meta.env.DEV) {
    const forced = new URLSearchParams(window.location.search).get("mode");
    if (forced === "full" || forced === "lite" || forced === "still") return forced;
  }
  if ((navigator as Navigator & DeviceHints).connection?.saveData === true) return "lite";
  try {
    return document.createElement("canvas").getContext("webgl2") ? "full" : "lite";
  } catch {
    return "lite";
  }
}

/** The hill starts as its 2D painting rather than in 3D: on little memory or few cores, or when a dev URL asks (`?hill=2d`). */
export function startsFlat(): boolean {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("hill") === "2d") return true;
  const nav = navigator as Navigator & DeviceHints;
  return (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
}

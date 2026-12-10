import riveWasmUrl from "@rive-app/canvas-lite/rive.wasm?url";
import { RuntimeLoader } from "@rive-app/react-canvas-lite";

// the runtime is served with the app, not fetched from the Rive CDN; every owl imports this before it renders
RuntimeLoader.setWasmUrl(riveWasmUrl);

export const OWL_RIV = "/rive/owl.riv";

/**
 * How long the free-plan Rive splash plays when a new owl canvas starts (operator: "Tạm chịu splash"). Screens that move
 * an owl wait this long where it first appears; 0 once owl.riv is exported from a paid plan.
 */
export const RIVE_SPLASH_MS = 2300;

/** The streak flame (docs/owl-rive.md › Other Rive files); a still per tier lives in /rive/flame/. */
export const FLAME_RIV = "/rive/flame.riv";

/** The course-finished certificate (scroll, stamp, ribbons); `certificate-done.png` and `certificate-seal.png` sit beside it. */
export const CERTIFICATE_RIV = "/rive/certificate.riv";

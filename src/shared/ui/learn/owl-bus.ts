import { useEffect } from "react";

/**
 * One-off owl reactions any screen can ask for. `praise` and `cheer` (a right or wrong answer) play in the tutor panel's
 * owl when it is open and in the corner owl otherwise; the others play only in the panel's owl.
 */
export type OwlCueKind = "happy" | "confused" | "hop" | "peek" | "celebrate" | "praise" | "cheer";
/** What a praise or cheer answers; the corner owl words its bubble by it. */
export type OwlCueContext = "answer" | "quiz";

export const OWL_CUE_EVENT = "cinx:owl-cue";

type OwlCueDetail = { kind: OwlCueKind; context?: OwlCueContext };

export function emitOwlCue(kind: OwlCueKind, context?: OwlCueContext) {
  window.dispatchEvent(new CustomEvent<OwlCueDetail>(OWL_CUE_EVENT, { detail: { kind, context } }));
}

export function useOwlCues(onCue: (kind: OwlCueKind, context?: OwlCueContext) => void) {
  useEffect(() => {
    const listen = (event: Event) => {
      const { kind, context } = (event as CustomEvent<OwlCueDetail>).detail;
      onCue(kind, context);
    };
    window.addEventListener(OWL_CUE_EVENT, listen);
    return () => window.removeEventListener(OWL_CUE_EVENT, listen);
  }, [onCue]);
}

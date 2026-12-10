import { useEffect, useRef } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import type { OwlOutfit } from "@/shared/types";
import { OWL_RIV, RIVE_SPLASH_MS } from "./rive-runtime";

// the entry wave plays after the splash; a still owl is held once both are over
const ENTRY_MS = 1700;
import { OWL_SLOTS, riveNumbers } from "./owl-skins";

interface OwlStageProps {
  outfit: OwlOutfit;
  /** A new value plays the celebrate move. */
  celebrateKey?: number;
  /** Draw the owl in its outfit, then hold it (reduced motion). */
  still?: boolean;
  /** The owl's box in px; the canvas is 160% of it, round the artboard's padding. */
  size?: number;
}

/** A large live owl that wears whatever outfit it is given: the wardrobe's try-on stage. */
export function OwlStage({ outfit, celebrateKey = 0, still = false, size = 248 }: OwlStageProps) {
  const { rive, RiveComponent } = useRive({ src: OWL_RIV, artboard: "Owl", stateMachines: "Owl", autoplay: true, autoBind: true });
  const shownKey = useRef(celebrateKey);
  const loadedAt = useRef(0);

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    if (!rive || !vm) return;
    loadedAt.current ||= performance.now();
    const numbers = riveNumbers(outfit);
    for (const slot of OWL_SLOTS) { const p = vm.number(slot); if (p) p.value = numbers[slot]; }
    if (!still) return;
    // let the state machine apply the outfit, then hold the frame
    rive.play();
    const settle = Math.max(450, loadedAt.current + RIVE_SPLASH_MS + ENTRY_MS - performance.now());
    const hold = window.setTimeout(() => rive.pause(), settle);
    return () => window.clearTimeout(hold);
  }, [rive, outfit, still]);

  useEffect(() => {
    if (!rive || still || celebrateKey === shownKey.current) return;
    shownKey.current = celebrateKey;
    rive.viewModelInstance?.trigger("celebrate")?.trigger();
  }, [rive, celebrateKey, still]);

  return (
    <span className="relative block max-w-full overflow-clip" style={{ width: size, height: size, overflowClipMargin: size * 0.15 }} aria-hidden>
      {/* style only: RiveComponent drops `style` when a className is given; the clip margin keeps the owl whole */}
      <RiveComponent style={{ position: "absolute", inset: "-30%", width: "160%", height: "160%" }} />
    </span>
  );
}

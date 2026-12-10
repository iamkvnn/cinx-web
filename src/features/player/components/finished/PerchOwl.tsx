import { useEffect } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import type { OwlOutfit } from "@/shared/types";
import { OWL_RIV, RIVE_SPLASH_MS } from "@/shared/ui/learn/rive-runtime";
import { DEFAULT_OUTFIT, OWL_SLOTS, riveNumbers } from "@/shared/ui/learn/owl-skins";

interface PerchOwlProps {
  outfit: OwlOutfit | null;
  /** Renders while true, paused otherwise (after the splash). */
  active: boolean;
  flying: boolean;
  /** A new number plays the celebrate move. */
  cue: number;
  onReady: () => void;
}

/** The owl that brings the certificate: the learner's outfit with the graduation cap on, flying, then perched. */
export default function PerchOwl({ outfit, active, flying, cue, onReady }: PerchOwlProps) {
  const { rive, RiveComponent } = useRive({ src: OWL_RIV, artboard: "Owl", stateMachines: "Owl", autoplay: true, autoBind: true });

  useEffect(() => {
    if (!rive) return;
    const ready = window.setTimeout(onReady, RIVE_SPLASH_MS);
    return () => window.clearTimeout(ready);
  }, [rive, onReady]);

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    if (!vm) return;
    const numbers = riveNumbers({ ...(outfit ?? DEFAULT_OUTFIT), head: "grad-cap" });
    for (const slot of OWL_SLOTS) { const p = vm.number(slot); if (p) p.value = numbers[slot]; }
  }, [rive, outfit]);

  useEffect(() => {
    if (!rive) return;
    if (active) rive.play();
    else {
      const rest = window.setTimeout(() => rive.pause(), RIVE_SPLASH_MS);
      return () => window.clearTimeout(rest);
    }
  }, [rive, active]);

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    if (!vm) return;
    const fly = vm.boolean("flying"), tilt = vm.number("tilt");
    if (fly) fly.value = flying;
    if (tilt) tilt.value = flying ? -0.3 : 0;
  }, [rive, flying]);

  useEffect(() => {
    if (cue) rive?.viewModelInstance?.trigger("celebrate")?.trigger();
  }, [rive, cue]);

  // style only: RiveComponent drops `style` when a className is given
  return <RiveComponent style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

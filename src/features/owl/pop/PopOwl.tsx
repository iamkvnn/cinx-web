import { useEffect } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import type { OwlOutfit } from "@/shared/types";
import { OWL_RIV, RIVE_SPLASH_MS } from "@/shared/ui/learn/rive-runtime";
import { OWL_SLOTS, riveNumbers } from "@/shared/ui/learn/owl-skins";

interface PopOwlProps {
  outfit: OwlOutfit | null;
  /** The move to play; a new object plays it again. */
  play: { kind: "praise" | "cheer" } | null;
  /** Shown: renders while true, paused otherwise. */
  active: boolean;
  onReady: () => void;
}

/**
 * The corner owl's Rive canvas. It mounts hidden as soon as the pop is armed, reports ready once the splash has played,
 * then renders only while the pop is shown.
 */
export default function PopOwl({ outfit, play, active, onReady }: PopOwlProps) {
  const { rive, RiveComponent } = useRive({ src: OWL_RIV, artboard: "Owl", stateMachines: "Owl", autoplay: true, autoBind: true });

  useEffect(() => {
    if (!rive) return;
    const ready = window.setTimeout(onReady, RIVE_SPLASH_MS);
    return () => window.clearTimeout(ready);
  }, [rive, onReady]);

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    if (!vm) return;
    const numbers = riveNumbers(outfit);
    for (const slot of OWL_SLOTS) { const p = vm.number(slot); if (p) p.value = numbers[slot]; }
  }, [rive, outfit]);

  useEffect(() => {
    if (!rive) return;
    if (active) rive.play();
    else {
      // let the splash finish before the first pause
      const rest = window.setTimeout(() => rive.pause(), RIVE_SPLASH_MS);
      return () => window.clearTimeout(rest);
    }
  }, [rive, active]);

  useEffect(() => {
    if (play) rive?.viewModelInstance?.trigger(play.kind)?.trigger();
  }, [rive, play]);

  // style only: RiveComponent drops `style` when a className is given
  return <RiveComponent style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

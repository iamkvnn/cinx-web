import { useEffect, useRef } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import { DEFAULT_OUTFIT, riveNumbers } from "@/shared/ui/learn/owl-skins";
import { OWL_RIV, RIVE_SPLASH_MS } from "@/shared/ui/learn/rive-runtime";

interface HatchOwlProps {
  /** Hatch now (once); the canvas renders from then on and is paused before. */
  hatch: boolean;
  /** The line the owl is saying, which picks its move; null before the first. */
  line: number | null;
  /** Wings out, for the welcome scene's flight. */
  flying?: boolean;
  /** False drops the bottom shell (layer Egg → EggNone), when the welcome scene's owl rises out of it. */
  shell?: boolean;
  onReady: () => void;
}

/**
 * The welcome owl's Rive canvas (docs/owl-rive.md › the egg). It starts inside the closed egg, plays the free-plan
 * splash while hidden, hatches on cue, then acts out each line: happy, a thumbs-up, reading, trying on headphones.
 */
export default function HatchOwl({ hatch, line, flying = false, shell = true, onReady }: HatchOwlProps) {
  const { rive, RiveComponent } = useRive({ src: OWL_RIV, artboard: "Owl", stateMachines: "Owl", autoplay: true, autoBind: true });
  const hatched = useRef(false);

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    if (!rive || !vm) return;
    const egg = vm.boolean("egg");
    if (egg) egg.value = true;
    const ready = window.setTimeout(onReady, RIVE_SPLASH_MS);
    return () => window.clearTimeout(ready);
  }, [rive, onReady]);

  useEffect(() => {
    if (!rive) return;
    if (hatch) rive.play();
    else {
      // let the splash finish before the first pause
      const rest = window.setTimeout(() => rive.pause(), RIVE_SPLASH_MS);
      return () => window.clearTimeout(rest);
    }
  }, [rive, hatch]);

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    if (!vm || !hatch || hatched.current) return;
    hatched.current = true;
    vm.trigger("hatch")?.trigger();
  }, [rive, hatch]);

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    if (!vm || line === null) return;
    const reading = vm.boolean("reading"), head = vm.number("head");
    if (line === 0) {
      if (reading) reading.value = false;
      if (head) head.value = 0;
      vm.trigger("happy")?.trigger();
    } else if (line === 1) vm.trigger("praise")?.trigger();
    else if (line === 2) { if (reading) reading.value = true; }
    else {
      if (reading) reading.value = false;
      // the headphones as a taste of what a streak unlocks
      if (head) head.value = riveNumbers({ ...DEFAULT_OUTFIT, head: "headphones" }).head;
      vm.trigger("hop")?.trigger();
    }
  }, [rive, line]);

  useEffect(() => {
    const egg = rive?.viewModelInstance?.boolean("egg");
    if (egg && !shell) egg.value = false;
  }, [rive, shell]);

  useEffect(() => {
    const wings = rive?.viewModelInstance?.boolean("flying");
    if (wings) wings.value = flying;
  }, [rive, flying]);

  // style only: RiveComponent drops `style` when a className is given
  return <RiveComponent style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

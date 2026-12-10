import { useEffect } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import { FLAME_RIV, RIVE_SPLASH_MS } from "./rive-runtime";

/** The flame's Rive canvas: `days` picks the tier (crossfaded), a new `flare` plays the bounce. */
export default function FlameRive({ days, flare, onReady }: { days: number; flare: number; onReady: () => void }) {
  const { rive, RiveComponent } = useRive({ src: FLAME_RIV, artboard: "Flame", stateMachines: "Flame", autoplay: true, autoBind: true });

  useEffect(() => {
    if (!rive) return;
    const ready = window.setTimeout(onReady, RIVE_SPLASH_MS);
    return () => window.clearTimeout(ready);
  }, [rive, onReady]);

  useEffect(() => {
    const p = rive?.viewModelInstance?.number("days");
    if (p) p.value = days;
  }, [rive, days]);

  useEffect(() => {
    if (flare) rive?.viewModelInstance?.trigger("flare")?.trigger();
  }, [rive, flare]);

  // style only: RiveComponent drops `style` when a className is given
  return <RiveComponent style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

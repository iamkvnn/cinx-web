import { useEffect, useRef } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import { OWL_RIV, RIVE_SPLASH_MS } from "@/shared/ui/learn/rive-runtime";
import { OWL_SLOTS, riveNumbers } from "@/shared/ui/learn/owl-skins";
import type { Celebration } from "./store";

const FLIGHT_MS = 3600;

interface OwlFlyerProps {
  celebration: Celebration;
  /** The owl leaves its start point: show the caption and the confetti. */
  onTakeOff: () => void;
  onDone: () => void;
}

/**
 * The celebrating owl: it appears lower left, flies an arc across the upper half, flips mid-air and leaves on the right.
 * It stays mounted once shown, so only the first celebration of a session waits for the free-plan splash where the owl
 * appears (operator: "Tạm chịu splash").
 */
export default function OwlFlyer({ celebration, onTakeOff, onDone }: OwlFlyerProps) {
  const { rive, RiveComponent } = useRive({ src: OWL_RIV, artboard: "Owl", stateMachines: "Owl", autoplay: true, autoBind: true });
  const box = useRef<HTMLDivElement>(null);
  const loadedAt = useRef(0);
  const callbacks = useRef({ onTakeOff, onDone });
  useEffect(() => { callbacks.current = { onTakeOff, onDone }; });

  useEffect(() => {
    const vm = rive?.viewModelInstance, el = box.current;
    if (!rive || !vm || !el) return;
    loadedAt.current ||= performance.now();
    let cancelled = false;
    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(() => { if (!cancelled) fn(); }, ms));
    const set = (name: string, value: boolean | number) => {
      if (typeof value === "boolean") { const p = vm.boolean(name); if (p) p.value = value; }
      else { const p = vm.number(name); if (p) p.value = value; }
    };
    const numbers = riveNumbers(celebration.outfit);
    for (const slot of OWL_SLOTS) set(slot, numbers[slot]);
    const W = window.innerWidth, H = window.innerHeight;
    const start = `translate(40px, ${Math.max(120, H - 300)}px)`;
    el.style.transform = start;
    el.classList.add("is-on");
    set("flying", true); set("glide", false); set("tilt", 0);
    const wait = Math.max(300, loadedAt.current + RIVE_SPLASH_MS - performance.now());
    let flight: Animation | null = null;
    later(wait, () => {
      callbacks.current.onTakeOff();
      set("tilt", -0.35);
      flight = el.animate([
        { transform: start },
        { transform: `translate(${W * 0.23}px, ${H * 0.23}px)`, offset: 0.32 },
        { transform: `translate(${W * 0.42 - 115}px, ${H * 0.15}px)`, offset: 0.5 },
        { transform: `translate(${W * 0.63}px, ${H * 0.22}px)`, offset: 0.7 },
        { transform: `translate(${W + 40}px, ${H * 0.38}px)` },
      ], { duration: FLIGHT_MS, easing: "cubic-bezier(.35, .05, .45, 1)", fill: "forwards" });
      later(1500, () => vm.trigger("celebrate")?.trigger());
      later(2500, () => { set("glide", true); set("tilt", 0.3); });
      later(FLIGHT_MS, () => {
        el.classList.remove("is-on");
        set("flying", false); set("glide", false); set("tilt", 0);
        callbacks.current.onDone();
      });
    });
    return () => { cancelled = true; timers.forEach((t) => window.clearTimeout(t)); flight?.cancel(); };
  }, [rive, celebration]);

  return (
    <div ref={box} className="owl-cel__flyer">
      {/* style only: RiveComponent drops `style` when a className is given */}
      <RiveComponent style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
    </div>
  );
}

import { useEffect, type RefObject } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import { OWL_RIV, RIVE_SPLASH_MS } from "./rive-runtime";
import { OWL_SLOTS } from "./owl-skins";

const MOODS = ["listening", "thinking", "talking", "reading", "writing"] as const;
const CUES = ["happy", "confused", "hop", "peek", "celebrate", "praise", "cheer"] as const;
const LOOP_MS = 25_000;
const DOZE_MS = 45_000;
const FLIGHT_MS = 2400;
// pointer distance (px) at which the eyes have turned half way
const REACH = 160;

/**
 * The owl as a Rive animation (public/rive/owl.riv, made in the Rive editor). Its state machine "Owl" waves when it
 * loads, blinks and sways on its own. The view model takes the mood from the host's data-state, the outfit from
 * data-skin ("palette,head,face,effect" numbers), fires a move when data-cue changes, looks towards the pointer, bounces
 * when the owl is pressed, takes off for a short loop after 25 s without input and dozes after 45 s.
 * React sets the data attributes from OwlAvatar's props; the landing's timeline sets data-state directly.
 * Values are written to the view model directly, so pointer moves do not re-render.
 */
export function RiveOwl({ host, onReady }: { host: RefObject<HTMLElement | null>; onReady: () => void }) {
  const { rive, RiveComponent } = useRive({ src: OWL_RIV, artboard: "Owl", stateMachines: "Owl", autoplay: true, autoBind: true, onLoad: () => { window.setTimeout(onReady, RIVE_SPLASH_MS); } });

  useEffect(() => {
    const el = host.current, vm = rive?.viewModelInstance;
    if (!el || !vm) return;
    const lookX = vm.number("lookX"), lookY = vm.number("lookY"), sleepy = vm.boolean("sleepy"), flying = vm.boolean("flying");
    let cue = el.dataset.cue, frame = 0, px = 0, py = 0, last = performance.now(), looped = false, land = 0;

    const wake = () => {
      last = performance.now();
      looped = false;
      if (sleepy?.value) sleepy.value = false;
    };
    const apply = () => {
      for (const mood of MOODS) { const p = vm.boolean(mood); if (p) p.value = el.dataset.state === mood; }
      const skin = (el.dataset.skin ?? "").split(",").map(Number);
      OWL_SLOTS.forEach((slot, i) => { const p = vm.number(slot); if (p) p.value = skin[i] || 0; });
      if (el.dataset.cue !== cue) {
        cue = el.dataset.cue;
        const kind = cue?.split(":")[0];
        if (CUES.includes(kind as (typeof CUES)[number])) vm.trigger(kind!)?.trigger();
      }
      wake();
    };
    const look = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const dx = px - (box.left + box.width / 2), dy = py - (box.top + box.height / 2);
      if (lookX) lookX.value = dx / (Math.abs(dx) + REACH);
      if (lookY) lookY.value = dy / (Math.abs(dy) + REACH);
    };
    const onMove = (e: PointerEvent) => {
      px = e.clientX; py = e.clientY;
      if (!frame) frame = requestAnimationFrame(look);
      wake();
    };
    const onOut = (e: PointerEvent) => {
      if (e.relatedTarget) return;
      if (lookX) lookX.value = 0;
      if (lookY) lookY.value = 0;
    };
    // the canvas is larger than the avatar and lets the pointer through, so the host takes the press
    const onPress = () => vm.trigger("poke")?.trigger();
    const idle = window.setInterval(() => {
      const quiet = performance.now() - last, still = (el.dataset.state ?? "idle") === "idle";
      if (!still) return;
      if (quiet > LOOP_MS && !looped && flying && !sleepy?.value) {
        looped = true;
        flying.value = true;
        land = window.setTimeout(() => { flying.value = false; }, FLIGHT_MS);
      }
      if (sleepy && !sleepy.value && quiet > DOZE_MS) sleepy.value = true;
    }, 5000);

    apply();
    const watch = new MutationObserver(apply);
    watch.observe(el, { attributes: true, attributeFilter: ["data-state", "data-cue", "data-skin"] });
    const opts = { passive: true } as const;
    window.addEventListener("pointermove", onMove, opts);
    window.addEventListener("pointerout", onOut, opts);
    el.addEventListener("pointerdown", onPress, opts);
    for (const type of ["pointerdown", "keydown", "wheel", "scroll"]) window.addEventListener(type, wake, opts);
    return () => {
      watch.disconnect();
      window.clearInterval(idle);
      window.clearTimeout(land);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerout", onOut);
      el.removeEventListener("pointerdown", onPress);
      for (const type of ["pointerdown", "keydown", "wheel", "scroll"]) window.removeEventListener(type, wake);
    };
  }, [host, rive]);

  return <RiveComponent aria-hidden className="owl-rive" />;
}

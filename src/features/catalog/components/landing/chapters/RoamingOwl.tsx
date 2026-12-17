import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { useRive } from "@rive-app/react-canvas-lite";
import type { OwlCueKind } from "@/shared/ui/learn/owl-bus";
import { OWL_RIV, RIVE_SPLASH_MS } from "@/shared/ui/learn/rive-runtime";

/** A place the owl can land: an island's grass or a card's top edge, in viewport pixels. */
export interface Perch { el: HTMLElement; x: number; y: number; visible: boolean }

export interface OwlPilot {
  /** one frame of flight; `perches` are this frame's measurements, `active` whether the chapters are on screen */
  step(time: number, dt: number, perches: Perch[], active: boolean): void;
  /** fly to `el` (if given) and react there */
  cue(kind: OwlCueKind, el?: HTMLElement): void;
  /** the outfit's Rive numbers per slot (palette, head, face, effect) */
  dress(numbers: Partial<Record<"palette" | "head" | "face" | "effect", number>>): void;
}

const SIZE = { desktop: 170, phone: 110 };
const CAP = 760;

/**
 * The Rive owl that roams the chapters on its own clock: it flies to an island or card on screen, perches, reacts,
 * and moves on, now and then looping through the open sky. Steering is a soft spring with a speed cap, so it swoops
 * without snapping. The parent drives it every frame through `pilot`.
 */
export function RoamingOwl({ pilot }: { pilot: Ref<OwlPilot> }) {
  const host = useRef<HTMLDivElement>(null);
  const { rive, RiveComponent } = useRive({ src: OWL_RIV, artboard: "Owl", stateMachines: "Owl", autoplay: true, autoBind: true, onLoad: () => { window.setTimeout(() => setShown(true), RIVE_SPLASH_MS); } });
  // the free-plan splash plays on a new canvas; the owl stays hidden until it is over
  const [shown, setShown] = useState(false);
  // never paused: a Rive canvas that resumes replays its free-plan splash, which shows as a black square
  const s = useRef({ x: 0, y: 0, vx: 0, vy: 0, perched: false, perch: null as HTMLElement | null, tx: 0, ty: 0, until: 0, acted: false, flying: false, active: false, cue: null as OwlCueKind | null });

  useImperativeHandle(pilot, () => {
    const vm = () => rive?.viewModelInstance ?? null;
    const fire = (kind: OwlCueKind) => vm()?.trigger(kind)?.trigger();
    const decide = (now: number, perches: Perch[]) => {
      const st = s.current;
      const open = perches.filter((p) => p.visible && p.el !== st.perch);
      st.perched = false;
      if (open.length && Math.random() < 0.7) {
        st.perch = open[Math.floor(Math.random() * open.length)].el;
      } else {
        // a loop through the open sky at one side
        st.perch = null;
        const side = Math.random() < 0.5 ? 0.12 : 0.88;
        st.tx = window.innerWidth * (side + (Math.random() - 0.5) * 0.12);
        st.ty = window.innerHeight * (0.22 + Math.random() * 0.5);
      }
      st.until = now + 2.5 + Math.random() * 2.5;
    };
    return {
      step(time, dt, perches, active) {
        const st = s.current, el = host.current;
        if (!el) return;
        if (active !== st.active) {
          st.active = active;
          el.classList.toggle("is-on", active);
          if (active) { st.x = window.innerWidth + 120; st.y = window.innerHeight * 0.3; decide(time, perches); }
        }
        if (!active || dt <= 0) return;
        let tx = st.tx, ty = st.ty;
        if (st.perch) {
          const p = perches.find((q) => q.el === st.perch);
          if (!p?.visible) { decide(time, perches); return; }
          tx = p.x; ty = p.y;
        }
        const dx = tx - st.x, dy = ty - st.y;
        if (st.perched) {
          // riding the island or card as the page scrolls; react once, then move on
          st.x = tx; st.y = ty; st.vx = 0; st.vy = 0;
          if (st.cue) { fire(st.cue); st.cue = null; st.acted = true; }
          if (!st.acted && time > st.until - 1.8) { st.acted = true; fire(Math.random() < 0.5 ? "hop" : "happy"); }
          if (time > st.until) decide(time, perches);
        } else {
          st.vx += (dx * 9 - st.vx * 5.2) * dt;
          st.vy += (dy * 9 - st.vy * 5.2) * dt;
          const speed = Math.hypot(st.vx, st.vy);
          if (speed > CAP) { st.vx *= CAP / speed; st.vy *= CAP / speed; }
          st.x += st.vx * dt; st.y += st.vy * dt;
          if (st.perch && Math.hypot(dx, dy) < 10 && speed < 140) { st.perched = true; st.acted = false; st.until = time + 3.5 + Math.random() * 3.5; }
          if (!st.perch && (Math.hypot(dx, dy) < 30 || time > st.until)) decide(time, perches);
        }
        const flying = !st.perched;
        const model = vm();
        if (flying !== st.flying) { st.flying = flying; const b = model?.boolean("flying"); if (b) b.value = flying; }
        const tilt = model?.number("tilt");
        if (tilt) tilt.value = Math.max(-1, Math.min(1, st.vx / 600));
        const size = window.innerWidth <= 860 ? SIZE.phone : SIZE.desktop;
        const bob = flying ? Math.sin(time * 4.5) * 5 : 0;
        el.style.transform = `translate3d(${(st.x - size / 2).toFixed(1)}px, ${(st.y - size * 0.78 + bob).toFixed(1)}px, 0)`;
      },
      cue(kind, target) {
        const st = s.current;
        if (!st.active) return;
        if (!target || (st.perch === target && st.perched)) { fire(kind); st.until = Math.max(st.until, performance.now() / 1000 + 4); return; }
        st.perch = target; st.perched = false; st.cue = kind;
      },
      dress(numbers) {
        const model = vm();
        for (const [slot, value] of Object.entries(numbers)) { const n = model?.number(slot); if (n) n.value = value; }
      },
    };
  }, [rive]);

  return (
    <div ref={host} aria-hidden className="ld-flyer" data-shown={shown ? "" : undefined}>
      <RiveComponent />
    </div>
  );
}

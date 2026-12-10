import { pick, rand } from "@/shared/ui/overflow/particles";
import type { OverflowStage } from "@/shared/ui/overflow/stage";
import type { Milestone } from "./pending";

type Edge = "bottom" | "left" | "right" | "top";

interface Level {
  /** How much the flame swells at the peak. */
  peak: number;
  dusk: number;
  embers: number;
  edges: Edge[];
  swirl: number;
  /** How long the embers stream in. */
  ms: number;
  rings: number;
  burst: number;
  glow: string;
  colors: string[];
  flash?: boolean;
  shimmer?: boolean;
  shake?: boolean;
  pillar?: boolean;
  crown?: boolean;
  rain?: boolean;
}

// each milestone stronger than the last (demo v4, approved): 7 kindles, 30 transforms, 100 is legendary
const LEVEL: Record<Milestone, Level> = {
  7: { peak: 1.04, dusk: 0.62, embers: 46, edges: ["bottom"], swirl: 0.55, ms: 1500, rings: 1, burst: 30, glow: "rgb(251 146 60 / .95)", colors: ["#fb923c", "#fdba74", "#fde68a"] },
  30: {
    peak: 1.1, dusk: 0.8, embers: 96, edges: ["bottom", "left", "right", "top"], swirl: 1.1, ms: 1900, rings: 2, burst: 60, flash: true, shimmer: true,
    glow: "rgb(129 140 248 / .95)", colors: ["#fb923c", "#a5b4fc", "#818cf8", "#fde68a"],
  },
  100: {
    peak: 1.18, dusk: 0.9, embers: 150, edges: ["bottom", "left", "right", "top"], swirl: 1.4, ms: 2100, rings: 3, burst: 90, flash: true, shake: true, pillar: true, crown: true, rain: true,
    glow: "rgb(252 211 77 / .95)", colors: ["#fcd34d", "#fde68a", "#a5b4fc", "#ffffff"],
  },
};

export interface LevelUpParts {
  /** The big flame's box, its inner wrapper (which swells), and the crown inside it. */
  flame: HTMLElement;
  grow: HTMLElement;
  crown: SVGSVGElement;
  /** The chip's own flame, where the big one steps out from and returns to, and the chip around it. */
  chipFlame: HTMLElement;
  chip: HTMLElement;
  /** Sets the big flame's day count; its Rive tier crossfades. */
  setDays: (days: number) => void;
  caption: string;
  /** The chip hides its flame while the big one is out, then shows the new count. */
  onOut: () => void;
  onBack: () => void;
  shakeTarget: Element | null;
}

const SHAKE: Keyframe[] = [{ transform: "none" }, { transform: "translate(3px,-2px)" }, { transform: "translate(-3px,2px)" }, { transform: "translate(2px,1px)" }, { transform: "none" }];

/**
 * The flame steps out of the chip, breathes in embers that spiral in from the edges (each hit brightens it and counts a
 * day), turns into the next tier and goes back to the chip. Resolves when done or when the stage closes.
 */
export async function playLevelUp(s: OverflowStage, from: number, to: Milestone, p: LevelUpParts) {
  const L = LEVEL[to], W = s.W, H = s.H, u = Math.min(1.5, Math.max(1, H / 620));
  const fw = 150 * u, fh = 186 * u, cx = W / 2, cy = H * 0.6, mid = cy - 62 * u;
  const o = s.at(p.chipFlame), home = `translate(${o.x}px, ${o.y + o.h / 2}px) scale(${o.h / fh})`;

  if (L.shake && p.shakeTarget) s.anim(p.shakeTarget, SHAKE, { duration: 360, fill: "none" });
  s.anim(p.chipFlame, [{ transform: "none" }, { transform: "rotate(-10deg) scale(1.12)" }, { transform: "rotate(9deg) scale(1.12)" }, { transform: "none" }], { duration: 420, fill: "none" });
  if (!(await s.wait(420))) return;
  const dusk = s.el(`<div class="ov-layer" style="background:radial-gradient(120% 80% at 50% 62%, rgba(70,30,20,${L.dusk * 0.85}), rgba(14,10,36,${L.dusk}))"></div>`, true);
  s.anim(dusk, [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { duration: L.ms + 2300 });

  // the flame steps out of the chip to the middle, anchored on its bottom edge
  Object.assign(p.flame.style, { width: `${fw}px`, height: `${fh}px`, margin: `${-fh}px 0 0 ${-fw / 2}px`, opacity: "1" });
  p.onOut();
  s.anim(p.flame, [{ transform: home }, { transform: `translate(${(o.x + cx) / 2 + 30}px, ${o.y - 10}px) scale(.6)`, offset: 0.45 }, { transform: `translate(${cx}px, ${cy}px) scale(1)` }], { duration: 560, easing: "cubic-bezier(.4,0,.2,1)" });
  const counter = s.el(`<div class="sm-counter"><span></span><small></small></div>`);
  counter.style.cssText = `top:${H * 0.07}px;font-size:${64 * u}px;--glow:${L.glow}`;
  const count = counter.querySelector("span") as HTMLSpanElement;
  count.textContent = String(from);
  (counter.querySelector("small") as HTMLElement).textContent = p.caption;
  s.anim(counter, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 350, delay: 250 });
  if (!(await s.wait(560))) return;

  // it breathes in: embers stream in on curved paths; each one that lands swells and brightens it
  const aura = s.el(`<div class="sm-aura" style="left:${cx}px;top:${mid}px;--glow:${L.glow}"></div>`, true);
  s.anim(p.grow, [{ transform: "none" }, { transform: "scale(1.08,.9)" }, { transform: "none" }], { duration: 300, fill: "none" });
  const n = W < 600 ? Math.round(L.embers * 0.75) : L.embers;
  let hits = 0, shown = from, pulse = 0, pulsing = true;
  const beat = () => {
    pulse *= 0.86;
    p.grow.style.scale = String(1 + 0.08 * pulse);
    p.grow.style.filter = `brightness(${1 + 0.22 * pulse})`;
    if (pulsing && s.alive()) requestAnimationFrame(beat);
    else { p.grow.style.scale = ""; p.grow.style.filter = ""; }
  };
  requestAnimationFrame(beat);
  const target = {
    x: cx, y: mid, r: 16 * u, swirl: L.swirl, speed: 2.4 * Math.max(1, Math.max(W, H) / 700), steer: 0.09,
    onHit: () => {
      hits++;
      const v = Math.min(to, Math.round(from + ((to - from) * hits) / n));
      if (v !== shown) { shown = v; count.textContent = String(v); }
      pulse = Math.min(1, pulse + 0.3);
      aura.style.opacity = String(Math.min(0.95, 0.2 + (0.75 * hits) / n));
      aura.style.transform = `scale(${1 + (1.3 * hits) / n})`;
    },
  };
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    const edge = pick(L.edges, i);
    const x = edge === "left" ? -10 : edge === "right" ? W + 10 : rand(0, W), y = edge === "top" ? -10 : edge === "bottom" ? H + 10 : rand(H * 0.1, H * 0.95);
    s.P.add({ kind: "comet", x, y, vx: rand(-1, 1), vy: edge === "bottom" ? -2 : edge === "top" ? 2 : 0, size: rand(2, 3.4), color: pick(L.colors, i), life: 4000, fadeIn: 120, fadeAt: 0.98, born: t0 + (i / n) * L.ms * 0.78, attract: target });
  }
  if (L.shimmer) {
    const heat = s.el(`<div class="sm-heat" style="left:${cx}px;top:${cy - 200 * u}px"><i></i><i></i><i></i></div>`, true);
    s.anim(heat, [{ opacity: 0 }, { opacity: 0.8, offset: 0.2 }, { opacity: 0.8, offset: 0.8 }, { opacity: 0 }], { duration: L.ms });
  }

  // the turn, partway through: the old tier becomes the new one (100 turns as its crown lands)
  const turnAt = L.ms * 0.55;
  if (!(await s.wait(turnAt))) return;
  if (L.flash) s.anim(s.el(`<div class="ov-layer" style="background:#fff"></div>`), [{ opacity: 0 }, { opacity: 0.75 }, { opacity: 0 }], { duration: 420 });
  if (L.pillar) {
    const pillar = s.el(`<div class="sm-pillar" style="left:${cx}px;height:${cy - 60 * u}px"></div>`, true);
    s.anim(pillar, [{ transform: "scaleY(0)", opacity: 0 }, { transform: "scaleY(1)", opacity: 1, offset: 0.3 }, { transform: "scaleY(1)", opacity: 0.9, offset: 0.7 }, { transform: "scaleY(1)", opacity: 0 }], { duration: 1400, easing: "ease-out" });
    s.anim(p.flame, [{ scale: "1" }, { scale: ".9 1.5" }, { scale: "1.05 .95" }, { scale: "1" }], { duration: 700, fill: "none", easing: "ease-out" });
  }
  if (!L.crown) p.setDays(to);
  s.anim(p.grow, [{ transform: "scale(1)" }, { transform: `scale(${L.peak + 0.06})`, offset: 0.35 }, { transform: `scale(${L.peak})` }], { duration: 900, easing: "cubic-bezier(.3,1.4,.5,1)" });
  if (!(await s.wait(L.ms - turnAt + 250))) return;
  count.textContent = String(to);
  if (L.crown) {
    // the crown drops onto the head; as it lands the flame turns gold and its own crown takes over
    Object.assign(p.crown.style, { width: `${32 * u}px`, height: `${22 * u}px`, left: `${fw / 2 - 16 * u}px`, top: `${u}px` });
    s.anim(p.crown, [{ transform: `translateY(${-cy}px) rotate(-14deg)`, opacity: 0 }, { transform: "translateY(-6px) rotate(8deg)", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], { duration: 650, easing: "cubic-bezier(.3,1.3,.5,1)" });
    if (!(await s.wait(620))) return;
    p.setDays(to);
    if (p.shakeTarget) s.anim(p.shakeTarget, [{ transform: "none" }, { transform: "translate(0,4px)" }, { transform: "translate(0,-2px)" }, { transform: "none" }], { duration: 300, fill: "none" });
    s.anim(p.crown, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: 250 });
  }
  for (let r = 0; r < L.rings; r++) {
    const ring = s.el(`<div class="ov-ring" style="left:${cx}px;top:${mid}px;border-color:#fff;box-shadow:0 0 18px 4px ${L.glow}"></div>`);
    s.anim(ring, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: `scale(${8 + r * 3})` }], { duration: 800 + r * 200, delay: r * 160, easing: "ease-out" });
  }
  for (let i = 0; i < L.burst; i++) {
    const a = (i / L.burst) * Math.PI * 2;
    s.P.add({ kind: to === 7 || i % 3 ? "ember" : "star", x: cx, y: mid, vx: Math.cos(a) * rand(2.5, 6), vy: Math.sin(a) * rand(2.5, 6), g: 0.05, drag: 0.97, size: rand(2, 4.4), color: pick(L.colors, i), life: 1200, fadeAt: 0.5 });
  }
  if (L.rain) {
    const now = performance.now();
    for (let i = 0; i < (W < 600 ? 80 : 140); i++) {
      s.P.add({ kind: i % 3 ? "confetti" : "star", x: rand(0, W), y: rand(-80, -10), vx: rand(-0.4, 0.4), vy: rand(1.2, 2.4), sway: 0.5, spin: rand(-0.2, 0.2), g: 0.02, size: rand(3, 5), color: pick(["#fcd34d", "#fde68a", "#fbbf24", "#ffffff"], i), life: 2400, fadeAt: 0.75, born: now + 200 + i * 9 });
    }
  }
  if (!(await s.wait(to === 100 ? 1300 : 950))) return;

  // back to the chip, which now shows the new count
  pulsing = false;
  s.anim(counter, [{ opacity: 1 }, { opacity: 0, transform: "translateY(-16px)" }], { duration: 350 });
  s.anim(aura, [{ opacity: getComputedStyle(aura).opacity }, { opacity: 0 }], { duration: 400 });
  s.anim(p.grow, [{ transform: `scale(${L.peak})` }, { transform: "scale(1)" }], { duration: 560, easing: "cubic-bezier(.5,0,.3,1)" });
  s.anim(p.flame, [{ transform: `translate(${cx}px, ${cy}px) scale(1)` }, { transform: home }], { duration: 560, easing: "cubic-bezier(.5,0,.3,1)" });
  if (!(await s.wait(560))) return;
  p.flame.style.opacity = "0";
  p.onBack();
  s.anim(p.chip, [{ transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 380, easing: "cubic-bezier(.3,1.8,.5,1)", fill: "none" });
  await s.wait(700);
}

/** A lost streak: the chip's flame flickers and drains to the grey one while the page greys for a moment. */
export async function playLost(s: OverflowStage, p: { chipFlame: HTMLElement; onGrey: () => void }) {
  s.anim(p.chipFlame, [{ transform: "none" }, { transform: "scale(.94,1.04)" }, { transform: "scale(1.03,.94)" }, { transform: "scale(.96)" }, { transform: "none" }], { duration: 900, fill: "none", easing: "ease-in-out" });
  const grey = s.el(`<div class="ov-layer sm-grey"></div>`, true);
  s.anim(grey, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 1800, easing: "ease-in-out" });
  if (!(await s.wait(300))) return;
  p.onGrey();
  await s.wait(1600);
}

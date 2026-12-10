import { pick, rand } from "@/shared/ui/overflow/particles";
import type { OverflowStage } from "@/shared/ui/overflow/stage";

/** The two course-finished bursts (demo v3, C1 and C3); each completion picks one at random. */
export type FinishedBurst = "caps" | "fireworks";

/** C1: a bloom behind the dialog, two volleys of graduation caps that hang at the top, confetti from both corners. */
export function playCaps(front: OverflowStage, behind: OverflowStage, dialog: HTMLElement) {
  const d = behind.at(dialog), W = front.W, H = front.H, wide = W >= 900;
  const bloom = behind.el(`<div class="ov-bloom" style="left:${d.x}px;top:${d.y}px"></div>`);
  behind.anim(bloom, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: `scale(${wide ? 14 : 9})`, offset: 0.35 }, { opacity: 0, transform: `scale(${wide ? 17 : 11})` }], { duration: 1500, easing: "ease-out" });
  const now = performance.now(), lift = Math.sqrt(0.42 * H);
  // a lighter gravity lets the caps hang at the top for a beat
  for (let w = 0; w < 2; w++) {
    const n = Math.round((w ? 9 : 12) * (wide ? 1.5 : 1));
    for (let i = 0; i < n; i++) {
      front.P.add({ kind: "cap", x: rand(0.06, 0.94) * W, y: H + 30, vx: rand(-1.8, 1.8), vy: -lift * rand(0.85, 1.05), g: 0.26, drag: 0.993, spin: rand(-0.16, 0.16), size: rand(19, 27), color: "#312e81", life: 3600, fadeAt: 0.9, born: now + w * 520 + i * 55 });
    }
  }
  const spray = lift * 0.75;
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < (wide ? 80 : 56); i++) {
      const x = side ? W - 6 : 6, a = side ? rand(-2.45, -1.85) : rand(-1.3, -0.7), v = spray * rand(0.6, 1);
      front.P.add({ kind: i % 7 === 0 ? "ribbon" : i % 4 ? "confetti" : "star", x, y: H - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.2, drag: 0.985, sway: 0.5, spin: rand(-0.25, 0.25), size: rand(5, 8.5), color: pick(["#fde047", "#84cc16", "#ec4899", "#22d3ee", "#a5b4fc", "#ffffff"], i), life: 3200, fadeAt: 0.8, born: now + 180 + i * 16 });
    }
  }
}

/**
 * C3: the room darkens behind the dialog, three two-colour shells burst, the last one draws a gold star, glitter falls.
 * Where the dialog leaves little room (a phone), the shells burst in front, smaller, along the top.
 */
export async function playFireworks(front: OverflowStage, behind: OverflowStage, dialog: HTMLElement) {
  const W = behind.W, H = behind.H, over = H - behind.at(dialog).h < H * 0.35;
  const B = over ? front.P : behind.P, k = over ? 0.7 : Math.min(1.5, Math.max(1, Math.min(W, H) / 620));
  const dusk = behind.el(`<div class="ov-layer" style="background:radial-gradient(120% 90% at 50% 40%, rgba(8,6,30,.2), rgba(4,3,16,.82))"></div>`, true);
  behind.anim(dusk, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: 4200 });
  const shell = (x: number, y: number, colors: string[], n: number, v: number, core: string) => {
    B.add({ kind: "spark", x, y, size: 10, color: "#ffffff", life: 240, fadeAt: 0.1 });
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + rand(0, 0.08), s = v * rand(0.85, 1);
      B.add({ kind: "spark", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.05, drag: 0.972, size: rand(2, 3), color: pick(colors, j), life: 1700, fadeAt: 0.55 });
    }
    for (let j = 0; j < n * 0.45; j++) {
      const a = rand(0, Math.PI * 2), s = v * rand(0.25, 0.5);
      B.add({ kind: "spark", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.04, drag: 0.97, size: rand(1.6, 2.4), color: core, life: 1300, fadeAt: 0.5, twinkle: true });
    }
  };
  const rocket = (x: number, y: number, t: number) => {
    const sx = x + rand(-20, 20), born = performance.now();
    for (let j = 0; j < 18; j++) B.add({ kind: "spark", x: sx + ((x - sx) * j) / 18, y: H + 10 + ((y - H - 10) * j) / 18, size: 1.7, color: "#fff7d6", life: 300, fadeAt: 0.2, born: born + j * (t / 18) });
  };
  const SHOW: [number, number, string[], string][] = over
    ? [[0.22, 0.1, ["#a5b4fc", "#6366f1"], "#ffffff"], [0.8, 0.08, ["#84cc16", "#d9f99d"], "#fde047"], [0.5, 0.2, ["#ec4899", "#f9a8d4"], "#ffffff"]]
    : [[0.24, 0.2, ["#a5b4fc", "#6366f1"], "#ffffff"], [0.78, 0.17, ["#84cc16", "#d9f99d"], "#fde047"], [0.3, 0.8, ["#ec4899", "#f9a8d4"], "#ffffff"]];
  for (const [i, [fx, fy, colors, core]] of SHOW.entries()) {
    if (!(await behind.wait(i ? 520 : 200))) return;
    const x = fx * W, y = fy * H;
    rocket(x, y, 500);
    window.setTimeout(() => { if (behind.alive()) shell(x, y, colors, over ? 70 : 110, 6 * k, core); }, 500);
  }
  if (!(await behind.wait(700))) return;
  // the finale: a gold star like the seal, then a slow rain of glitter
  const cx = W * 0.5, cy = over ? H * 0.08 : H * 0.14;
  rocket(cx, cy, 520);
  if (!(await behind.wait(520))) return;
  B.add({ kind: "spark", x: cx, y: cy, size: 14, color: "#ffffff", life: 300, fadeAt: 0.1 });
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 34 : 86) * k; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  for (let e = 0; e < 10; e++) {
    const [ax, ay] = pts[e], [bx, by] = pts[(e + 1) % 10];
    for (let j = 0; j < 14; j++) {
      const t = j / 14, tx = ax + (bx - ax) * t, ty = ay + (by - ay) * t;
      B.add({ kind: "spark", x: cx, y: cy, vx: tx / 22, vy: ty / 22, drag: 0.955, g: 0.006, size: 2.6, color: pick(["#fcd34d", "#fde68a", "#ffffff"], j), life: 2300, fadeAt: 0.6, twinkle: true });
    }
  }
  const glitter = performance.now() + 500;
  for (let j = 0; j < 90; j++) B.add({ kind: "spark", x: cx + rand(-90, 90) * k, y: cy + rand(-40, 60), vx: rand(-0.3, 0.3), vy: rand(0, 0.5), g: 0.03, drag: 0.99, size: rand(1.2, 2), color: pick(["#fcd34d", "#fde68a"], j), life: 2600, fadeAt: 0.55, twinkle: true, born: glitter + j * 8 });
}

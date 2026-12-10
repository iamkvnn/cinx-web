import { pick, rand, type ParticleKind } from "@/shared/ui/overflow/particles";
import type { OverflowStage } from "@/shared/ui/overflow/stage";
import { itemArt, WIDE, type ItemKind } from "./items";

// the pace the operator chose with the demo's sliders (artifact db pace/onboarding, 2026-10-28), against the demo's
// defaults; a stretch's inner timings scale with it
const F = { night: 700 / 1100, crack: 448 / 560, scene: 345 / 650, bg: 700 / 1000, rise: 336 / 520, flight: 1020 / 1150, land: 880 / 1000 };
const HOLD_MS = 920;
const WINDUP_MS = 171;
const FLIGHT_MS = 1020;
/** The step 3 tick stays readable before the night covers the aside. */
const TICK_HOLD_MS = 350;
/** How long the hold may wait for the landing page to render its places. */
const LANDING_WAIT_MS = 2500;

const POP = ["#4338ca", "#84cc16", "#fcd34d", "#f472b6", "#38bdf8", "#fb923c"];
const SHAPES: ParticleKind[] = ["dot", "hoop", "sparkle", "squiggle", "tri", "dot", "sparkle", "hoop"];
// where each thing sits on the orbit, in degrees (0 = right, 90 = below): phone 9, desktop 13
const ANGLES = { phone: [10, 50, 90, 130, 170, 210, 250, 290, 330], desk: [0, 28, 56, 84, 112, 140, 168, 196, 224, 252, 280, 308, 336] };

export interface WelcomeParts {
  /** The owl's box, fixed and centred on the translate of its transform; its size in px at scale 1. */
  owlBox: HTMLElement;
  owlSize: number;
  /** Where the egg starts: the aside slot's centre and the scale that fits it there. */
  from: { x: number; y: number; k: number };
  hatch: () => void;
  /** Drops the bottom shell. */
  shed: () => void;
  fly: (on: boolean) => void;
  /** Where the night spreads from: the aside. */
  aside: DOMRect | null;
  things: ItemKind[];
  /** Thumbnails for the course cards among the things (read once the landing page shows them); they land in its slots. */
  courses: () => (string | null)[];
  /** Opens the landing page, under the night. */
  go: () => void;
  /** The landing page's places, once it has rendered. */
  targets: () => { owl: Element | null; greeting: HTMLElement | null; slots: Element[] };
  /** The landing page shows its own owl in the place. */
  land: () => void;
}

type Item = { el: HTMLElement; course: number | null; size: number; a: number; delay: number; tilt: number; state: "orbit" | "swept" | "land" | "gone"; x: number; y: number; s: number; rot: number; t1?: number; vx?: number; vy?: number; spin?: number; fx?: number; fy?: number; fs?: number; fr?: number; tx?: number; ty?: number; ts?: number; slot?: Element };

/** The owl's box sits centred on (x, y) at scale k. */
export const place = (x: number, y: number, k: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k})`;
const backOut = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

function popBurst(s: OverflowStage, x: number, y: number, n: number, speed: number, scale = 1, born = performance.now()) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2), v = speed * rand(0.5, 1), kind = pick(SHAPES, i);
    s.P.add({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.9, g: 0.015, rot: kind === "squiggle" ? a : rand(0, 6), spin: kind === "squiggle" ? 0 : rand(-0.05, 0.05), size: rand(5, 10) * scale, color: pick(POP, i * 5 + 2), life: rand(1300, 1900), pop: true, fadeAt: 1, born });
  }
}

function paintScene(v: CanvasRenderingContext2D, W: number, H: number, cx: number, cy: number) {
  const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)), g = v.createRadialGradient(cx, cy, 0, cx, cy, R);
  for (const [o, c] of [[0, "#ddd6fe"], [0.1, "#a78bfa"], [0.3, "#7c3aed"], [0.55, "#5b21b6"], [0.8, "#0e7490"], [1, "#2dd4bf"]] as const) g.addColorStop(o, c);
  v.fillStyle = g; v.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) {
    const x = rand(0, W), y = rand(0, H), r = rand(10, 36), b = v.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, "rgba(255,255,255,.2)"); b.addColorStop(1, "rgba(255,255,255,0)");
    v.fillStyle = b; v.beginPath(); v.arc(x, y, r, 0, Math.PI * 2); v.fill();
  }
  v.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 46; i++) { v.beginPath(); v.arc(rand(0, W), rand(0, H), rand(0.6, 1.4), 0, Math.PI * 2); v.fill(); }
}

function catmull(p: [number, number][], seg: number) {
  const out: [number, number][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    for (let j = 0; j < seg; j++) {
      const t = j / seg, t2 = t * t, t3 = t2 * t;
      const at = (d: 0 | 1) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t3);
      out.push([at(0), at(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/**
 * The end of onboarding (demo v7.1, approved): the night spreads out of the aside, the egg comes to the middle and
 * hatches, the night melts into a violet-to-teal scene where things to learn orbit the owl, then the owl flies fast
 * across the window, its brush wipes the scene away over the landing page, the course cards land in their slots and
 * the owl in its place beside the greeting. Resolves when done or when the stage closes.
 */
export async function playWelcome(s: OverflowStage, p: WelcomeParts) {
  const W = s.W, H = s.H, desk = W > 700;
  const cx = W / 2, cy = H * (desk ? 0.46 : 0.42), kc = desk ? 1.15 : 1;
  if (!(await s.wait(TICK_HOLD_MS))) return;

  // the night spreads out of the aside; the egg leaves its place for the middle
  const night = s.el(`<div class="ov-layer ws-night"><div class="ws-stars">${Array.from({ length: desk ? 44 : 26 }, () => `<i style="left:${rand(4, 96)}%;top:${rand(8, 60)}%"></i>`).join("")}</div></div>`, true);
  const a = p.aside;
  const from = a ? `inset(${a.top}px ${Math.max(0, W - a.right)}px ${Math.max(0, H - a.bottom)}px ${a.left}px)` : "inset(0 0 100% 0)";
  s.anim(night, [{ clipPath: from }, { clipPath: "inset(0 0 0 0)" }], { duration: 620 * F.night, easing: "cubic-bezier(.6,0,.3,1)" });
  night.querySelectorAll("i").forEach((star, i) => s.anim(star, [{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0.4 }], { duration: 900, delay: 380 * F.night + i * 14 }));
  const toMiddle = s.anim(p.owlBox, [{ transform: place(p.from.x, p.from.y, p.from.k) }, { transform: place((p.from.x + cx) / 2 + 30, cy - 90, kc * 0.6), offset: 0.5 }, { transform: place(cx, cy, kc) }], { duration: 650 * F.night, delay: 80 * F.night, easing: "cubic-bezier(.45,0,.3,1)" });
  if (!(await s.wait(770 * F.night))) return;
  p.go();

  // the scene is built now, hidden under the night, while the landing page renders and nothing moves on the main
  // thread (the egg and the stars run on the compositor); the hatch then only starts it
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const sheet = (cls: string) => {
    const c = document.createElement("canvas");
    c.className = `ov-layer ${cls}`; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const ctx = c.getContext("2d") as CanvasRenderingContext2D;
    ctx.scale(dpr, dpr);
    return [c, ctx] as const;
  };
  const [veil, v] = sheet("ws-veil"), [ribbon, rb] = sheet("ws-ribbon");
  paintScene(v, W, H, cx, cy);
  const ox = cx, oy = cy - 6, rx = desk ? W * 0.34 : W * 0.4, ry = desk ? H * 0.34 : H * 0.27;
  const halo = document.createElement("div");
  halo.className = "ws-halo";
  halo.style.cssText = `left:${cx}px;top:${cy}px;width:${desk ? 380 : 270}px;height:${desk ? 380 : 270}px`;
  const orbit = document.createElement("div");
  orbit.className = "ov-layer ws-orbit";
  orbit.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><ellipse cx="${ox}" cy="${oy}" rx="${rx}" ry="${ry}"/><ellipse class="far" cx="${ox}" cy="${oy}" rx="${rx * 1.22}" ry="${ry * 1.22}"/></svg>`;
  night.before(veil, halo, orbit);
  night.after(ribbon);
  // things to learn, nearer ones larger on the orbit; the course cards get their thumbnails at the hatch
  const angles = desk ? ANGLES.desk : ANGLES.phone;
  const kinds = p.things.slice(0, angles.length - 3);
  const list: (ItemKind | number)[] = [...kinds.slice(0, 2), 0, ...kinds.slice(2, 4), 1, ...kinds.slice(4, 6), 2, ...kinds.slice(6)].slice(0, angles.length);
  const items: Item[] = list.map((thing, i) => {
    const course = typeof thing === "number" ? thing : null;
    const size = course != null ? (desk ? 104 : 86) : WIDE.has(thing as ItemKind) ? (desk ? 96 : 80) : (desk ? 64 : 52);
    const el = s.el(`<div class="ws-item${course != null ? " ws-course" : ""}" style="width:${size}px;height:${course != null ? size * 0.78 : size}px;opacity:0"><div class="ws-bob" style="animation-delay:${-rand(0, 2.6).toFixed(2)}s"></div></div>`);
    const bob = el.firstElementChild as HTMLElement;
    bob.innerHTML = course != null ? `<i class="ws-thumb"></i><b></b><b class="short"></b>` : itemArt(thing as ItemKind);
    return { el, course, size, a: (angles[i] * Math.PI) / 180, delay: 260 * F.scene + i * 55 * F.scene, tilt: rand(-12, 12), state: "orbit", x: cx, y: cy, s: 0, rot: 0 };
  });

  // it trembles and leaks light, then hatches
  const leak = s.el(`<div class="ws-leak" style="left:${cx}px;top:${cy}px"></div>`);
  s.anim(p.owlBox, [{ rotate: "0deg" }, { rotate: "-7deg" }, { rotate: "6deg" }, { rotate: "-3deg" }, { rotate: "0deg" }], { duration: 520 * F.crack, fill: "none", easing: "ease-in-out" });
  s.anim(leak, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 0.95, transform: "scale(1) rotate(14deg)" }], { duration: 520 * F.crack, easing: "ease-in" });
  if (!(await s.wait(560 * F.crack))) return;
  p.hatch();
  s.anim(leak, [{ opacity: 0.95 }, { opacity: 0, transform: "scale(2.6) rotate(36deg)" }], { duration: 600 * F.scene });

  // the night gives way to the scene behind the light bursting from the egg: an opacity fade, so it stays on the
  // compositor (a moving mask repainted the whole window every frame)
  s.anim(night, [{ opacity: 1 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 1000 * F.bg, easing: "ease-out" });
  s.anim(s.el(`<div class="ov-bloom" style="left:${cx}px;top:${cy}px"></div>`), [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(5)", offset: 0.3 }, { opacity: 0, transform: "scale(8)" }], { duration: 700 * F.bg, easing: "ease-out" });
  s.anim(halo, [{ opacity: 0, transform: "translate(-50%,-50%) scale(.4)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)" }], { duration: 700 * F.bg, easing: "cubic-bezier(.2,.8,.3,1.2)" });
  s.anim(orbit, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 900 * F.bg, delay: 200 * F.bg, easing: "cubic-bezier(.2,.8,.3,1)" });
  const now = performance.now();
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + 0.1;
    s.P.add({ kind: "streak", x: cx + Math.cos(ang) * 46, y: cy + Math.sin(ang) * 46, vx: Math.cos(ang) * 10, vy: Math.sin(ang) * 10, drag: 0.84, rot: ang, size: 15 * kc * rand(0.7, 1.1), color: pick(["#fde68a", "#ffffff", "#bef264", "#fbcfe8"], i), life: 560, pop: true, fadeAt: 1, born: now });
  }
  for (const [i, c] of ["#ddd6fe", "#5eead4"].entries()) {
    s.anim(s.el(`<div class="ov-ring" style="left:${cx}px;top:${cy}px;border-color:${c};border-width:4px"></div>`), [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: `scale(${desk ? 14 : 9})` }], { duration: 900, delay: i * 150, easing: "cubic-bezier(.2,.7,.3,1)" });
  }
  popBurst(s, cx, cy, desk ? 36 : 24, desk ? 14 : 10, 0.8, now);
  for (let i = 0; i < (desk ? 30 : 18); i++) s.P.add({ kind: "sparkle", x: rand(0, W), y: rand(0, H), size: rand(2.5, 5), color: "#ffffff", twinkle: true, pop: true, life: rand(2200, 2600), fadeAt: 1, born: now + 300 + i * 30 });
  const thumbs = p.courses();
  for (const it of items) {
    const thumb = it.course != null ? thumbs[it.course] : null;
    if (thumb) (it.el.querySelector(".ws-thumb") as HTMLElement).style.backgroundImage = `url("${encodeURI(thumb)}")`;
  }
  const t0 = performance.now(), fly = { on: false, x: 0, y: 0, vx: 0, vy: 0, reach: 0 };
  const tick = (t: number) => {
    if (!s.alive()) return;
    let live = 0;
    for (const it of items) {
      if (it.state === "gone") continue;
      live++;
      const el = it.el, age = t - t0;
      if (it.state === "orbit") {
        const k = Math.max(0, Math.min(1, (age - it.delay) / (560 * F.scene))), e = k ? backOut(k) : 0, ang = it.a + age * 0.00024;
        const depth = (Math.sin(ang) + 1) / 2;
        it.x = ox + Math.cos(ang) * rx * e; it.y = oy + Math.sin(ang) * ry * e; it.s = (0.74 + 0.36 * depth) * e; it.rot = it.tilt * e;
        el.style.opacity = String(Math.min(1, k * 4) * (depth > 0.55 ? 1 : 0.9));
        if (fly.on && Math.hypot(fly.x - it.x, fly.y - it.y) < fly.reach) {
          Object.assign(it, { state: "swept", t1: t, vx: fly.vx * 1.3 + (it.x - fly.x) * 0.06, vy: fly.vy * 1.3 + (it.y - fly.y) * 0.06, spin: rand(-12, 12) });
        }
      } else if (it.state === "swept") {
        const q = Math.min(1, (t - (it.t1 ?? t)) / 460);
        it.x += it.vx ?? 0; it.y += it.vy ?? 0; it.vx = (it.vx ?? 0) * 0.92; it.vy = (it.vy ?? 0) * 0.92; it.rot += it.spin ?? 0; it.s *= 0.97;
        el.style.opacity = String(1 - q);
        if (q >= 1) { it.state = "gone"; el.remove(); continue; }
      } else if (it.state === "land") {
        // it melts into the real card as it arrives, and the card answers with a small pop
        const q = Math.min(1, (t - (it.t1 ?? t)) / (720 * F.flight)), e = q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2;
        it.x = (it.fx ?? 0) + ((it.tx ?? 0) - (it.fx ?? 0)) * e; it.y = (it.fy ?? 0) + ((it.ty ?? 0) - (it.fy ?? 0)) * e;
        it.s = (it.fs ?? 1) + ((it.ts ?? 1) - (it.fs ?? 1)) * e; it.rot = (it.fr ?? 0) * (1 - e);
        el.style.opacity = String(q < 0.5 ? 1 : 1 - (q - 0.5) / 0.5);
        if (q >= 1) {
          it.state = "gone"; el.remove();
          if (it.slot) s.anim(it.slot, [{ transform: "scale(1.06)", filter: "brightness(1.08)" }, { transform: "none", filter: "none" }], { duration: 380, easing: "cubic-bezier(.3,1.5,.5,1)", fill: "none" });
          continue;
        }
      }
      el.style.transform = `translate(${it.x}px, ${it.y}px) translate(-50%, -50%) scale(${it.s}) rotate(${it.rot}deg)`;
    }
    if (live) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  s.anim(halo, [{ transform: "translate(-50%,-50%) scale(1)" }, { transform: "translate(-50%,-50%) scale(1.08)" }], { duration: 1400, delay: 700, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
  if (!(await s.wait(650 * F.scene))) return;

  // the owl rises out of its shell and floats; the hold lasts the chosen pace, and until the landing page has its places
  p.shed();
  popBurst(s, cx, cy + p.owlSize * kc * 0.3, 12, 5, 0.6);
  const rise = s.anim(p.owlBox, [{ scale: "1" }, { scale: "1.18" }], { duration: 520 * F.rise, easing: "cubic-bezier(.3,1.4,.5,1)" });
  if (!(await s.wait(520 * F.rise))) return;
  const bob = s.anim(p.owlBox, [{ translate: "0 0" }, { translate: "0 -8px" }], { duration: 900, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
  const holdFrom = performance.now();
  if (!(await s.wait(HOLD_MS))) return;
  while (!p.targets().greeting && performance.now() - holdFrom < HOLD_MS + LANDING_WAIT_MS) if (!(await s.wait(100))) return;
  s.anim(p.owlBox, [{ scale: "1.18" }, { scale: "1.32 1.02" }], { duration: WINDUP_MS, easing: "ease-in", fill: "none" });
  if (!(await s.wait(WINDUP_MS))) return;

  // the flight: the brush wipes the scene off the landing page, the course cards land, the rest is swept away
  const k0 = kc * 1.18;
  p.owlBox.style.transform = place(cx, cy, k0);
  for (const anim of [toMiddle, rise, bob]) anim.cancel();
  s.anim(halo, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 });
  s.anim(orbit, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 });
  night.remove();
  const targets = p.targets(), owlSpot = targets.owl?.getBoundingClientRect();
  const spot = owlSpot ? { x: owlSpot.left + owlSpot.width / 2, y: owlSpot.top + owlSpot.height / 2, k: owlSpot.width / p.owlSize } : { x: W / 2, y: H * 0.15, k: 0.3 };
  const tnow = performance.now();
  for (const it of items) {
    const slot = it.course != null ? targets.slots[it.course] : undefined;
    if (!slot || it.state !== "orbit") continue;
    const b = slot.getBoundingClientRect(), ts = b.width / (it.size * 0.84);
    Object.assign(it, { state: "land", slot, t1: tnow, fx: it.x, fy: it.y, fs: it.s, fr: it.rot, ts, tx: b.left + b.width / 2, ty: b.top + b.height / 2 + it.size * 0.78 * 0.14 * ts });
  }
  const curve = catmull([[cx, cy], [W * 0.85, H * 0.78], [W * 0.15, H * 0.88], [W * 0.2, H * 0.5], [W * 0.85, H * 0.45], [W * 0.88, H * 0.12], [spot.x, spot.y]], 40);
  const len = [0];
  for (let i = 1; i < curve.length; i++) len.push(len[i - 1] + Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]));
  const total = len[len.length - 1], bw = Math.max(W, H) * 0.5, ms = FLIGHT_MS * (desk ? 1.13 : 1);
  Object.assign(fly, { on: true, x: cx, y: cy, reach: bw * 0.42 });
  p.fly(true);
  await new Promise<void>((done) => {
    const start = performance.now();
    let drawn = 0, frame = 0;
    const step = (t: number) => {
      if (!s.alive()) return done();
      const u = Math.min(1, (t - start) / ms), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2, at = e * total;
      let i = drawn;
      while (i < curve.length - 1 && len[i + 1] <= at) i++;
      v.globalCompositeOperation = "destination-out"; v.lineCap = "round"; v.lineJoin = "round"; v.lineWidth = bw * Math.min(1, 0.35 + u * 2.4);
      v.beginPath(); v.moveTo(...curve[drawn]);
      for (let j = drawn + 1; j <= i; j++) v.lineTo(...curve[j]);
      v.lineTo(...curve[i]); v.stroke();
      drawn = i;
      // three stripes that thin out behind the owl
      rb.clearRect(0, 0, W, H);
      const tail = Math.max(0, i - 30);
      rb.lineCap = "round";
      for (const [c, lw, off] of [["#84cc16", 16, 0], ["#f472b6", 10, 11], ["#fcd34d", 8, -11]] as const) {
        for (let j = tail + 1; j <= i; j++) {
          const f = (j - tail) / (i - tail + 1), [x0, y0] = curve[j - 1], [x1, y1] = curve[j], d = Math.hypot(x1 - x0, y1 - y0) || 1;
          const nx = (-(y1 - y0) / d) * off, ny = ((x1 - x0) / d) * off;
          rb.globalAlpha = f; rb.strokeStyle = c; rb.lineWidth = lw * f;
          rb.beginPath(); rb.moveTo(x0 + nx, y0 + ny); rb.lineTo(x1 + nx, y1 + ny); rb.stroke();
        }
      }
      const [hx, hy] = curve[i], [px, py] = curve[Math.max(0, i - 3)];
      Object.assign(fly, { x: hx, y: hy, vx: (hx - px) / 3, vy: (hy - py) / 3 });
      const k = u < 0.72 ? k0 : k0 + (spot.k - k0) * ((u - 0.72) / 0.28);
      p.owlBox.style.transform = place(hx, hy, k);
      p.owlBox.style.rotate = `${Math.max(-20, Math.min(20, (hx - px) * 1.6))}deg`;
      if (frame++ % 2 === 0 && u < 0.95) s.P.add({ kind: pick(["sparkle", "dot", "hoop", "squiggle"] as const, frame), x: hx + rand(-12, 12), y: hy + rand(-12, 12), vx: rand(-1.5, 1.5), vy: rand(-1.5, 1.5), drag: 0.94, rot: rand(0, 6), size: rand(4, 7), color: pick(POP, frame), life: 900, pop: true, fadeAt: 1 });
      if (u < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
  if (!s.alive()) return;
  fly.on = false;
  p.fly(false);
  p.owlBox.style.rotate = "";
  s.anim(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: 280 });
  s.anim(ribbon, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 });
  const after = performance.now();
  for (const it of items) if (it.state === "orbit") Object.assign(it, { state: "swept", t1: after, vx: (it.x - W / 2) * 0.04, vy: (it.y - H / 2) * 0.04, spin: rand(-8, 8) });

  // landing: the page's own owl takes over, the greeting's letters pop, a gentle drizzle
  p.land();
  s.anim(p.owlBox, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: 120 });
  popBurst(s, spot.x, spot.y, 14, 7, 0.7);
  if (!(await s.wait(200 * F.land))) return;
  const greeting = p.targets().greeting;
  if (greeting) popLetters(s, greeting, F.land);
  const drizzle = performance.now() + 250;
  for (let i = 0; i < (desk ? 50 : 32); i++) {
    s.P.add({ kind: pick(["sparkle", "dot", "squiggle", "tri", "hoop"] as const, i), x: rand(0, W), y: rand(-60, -10), vx: rand(-0.3, 0.3), vy: rand(0.8, 1.6), g: 0.012, sway: 0.4, rot: rand(0, 6), spin: rand(-0.03, 0.03), size: rand(4, 7), color: pick(POP, i * 3), life: 2600, pop: true, fadeAt: 1, born: drizzle + i * 22 });
  }
  await s.wait(2600);
}

/** The greeting's letters pop in one by one, over the real heading, which shows again once they have landed. */
function popLetters(s: OverflowStage, heading: HTMLElement, f: number) {
  const r = heading.getBoundingClientRect(), cs = getComputedStyle(heading);
  const clone = s.el(`<div class="ws-greet"></div>`);
  Object.assign(clone.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, font: cs.font, letterSpacing: cs.letterSpacing, color: cs.color, textAlign: cs.textAlign });
  const letters = [...(heading.textContent ?? "")];
  for (const ch of letters) {
    const span = document.createElement("span");
    span.textContent = ch;
    if (ch !== " ") span.className = "ws-ch";
    clone.append(span);
  }
  heading.style.visibility = "hidden";
  clone.querySelectorAll(".ws-ch").forEach((ch, i) => s.anim(ch, [{ opacity: 0, transform: "translateY(10px) scale(.3)" }, { opacity: 1, transform: "translateY(-5px) scale(1.25)", offset: 0.6 }, { opacity: 1, transform: "none" }], { duration: 480 * f, delay: i * 55 * f, easing: "cubic-bezier(.3,1.4,.5,1)" }));
  void s.wait(480 * f + letters.length * 55 * f + 80).then(() => { heading.style.visibility = ""; clone.remove(); });
}

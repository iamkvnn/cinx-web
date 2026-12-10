/** The shapes a particle can be drawn as; see `draw` for each. */
export type ParticleKind =
  | "star" | "feather" | "confetti" | "cap" | "ember" | "spark" | "ribbon" | "comet"
  | "dot" | "hoop" | "sparkle" | "squiggle" | "tri" | "streak";

/** Pulls a particle in along a spiral; it disappears inside `r` and calls `onHit`. */
export interface Attractor {
  x: number;
  y: number;
  r: number;
  swirl: number;
  speed: number;
  steer: number;
  onHit?: () => void;
}

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity per frame. */
  g: number;
  /** Velocity kept per frame (1 = none lost). */
  drag: number;
  rot: number;
  spin: number;
  size: number;
  color: string;
  alpha: number;
  /** Milliseconds from `born`. */
  life: number;
  born: number;
  fadeIn: number;
  /** The share of life after which it fades out. */
  fadeAt: number;
  sway: number;
  phase: number;
  twinkle: boolean;
  /** Overshoots in, holds, then shrinks away instead of fading. */
  pop: boolean;
  /** Moves a share `k` of the way to (x, y) each frame. */
  seek: { x: number; y: number; k: number } | null;
  attract: Attractor | null;
  /** Where `seek` will go once set; carried for the caller. */
  target: [number, number] | null;
  trail: [number, number][];
  mul: number;
}

export type ParticleInit = Partial<Particle> & Pick<Particle, "kind" | "x" | "y" | "color">;

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(list: readonly T[], i: number) => list[i % list.length];
const backOut = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

function draw(ctx: CanvasRenderingContext2D, q: Particle) {
  ctx.save();
  ctx.globalAlpha = q.alpha;
  ctx.translate(q.x, q.y);
  ctx.rotate(q.rot);
  ctx.fillStyle = q.color;
  ctx.strokeStyle = q.color;
  ctx.lineCap = "round";
  const s = q.size * q.mul;
  const TAU = Math.PI * 2;
  ctx.beginPath();
  switch (q.kind) {
    case "star":
      for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.42 : s, a = -Math.PI / 2 + (i * Math.PI) / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); break;
    case "feather":
      ctx.ellipse(0, 0, s * 0.38, s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s * 1.2); ctx.stroke(); break;
    case "confetti": ctx.fillRect(-s * 0.4, -s * 0.7, s * 0.8, s * 1.4); break;
    case "cap":
      ctx.fillStyle = "#1e1b4b"; ctx.fillRect(-s * 0.5, -s * 0.1, s, s * 0.45);
      ctx.beginPath(); ctx.moveTo(-s, -s * 0.2); ctx.lineTo(0, -s * 0.66); ctx.lineTo(s, -s * 0.2); ctx.lineTo(0, s * 0.24); ctx.closePath();
      ctx.fillStyle = "#312e81"; ctx.fill(); ctx.fillStyle = "#fcd34d"; ctx.fillRect(s * 0.55, -s * 0.2, s * 0.12, s * 0.7); break;
    case "ember":
      ctx.globalAlpha = q.alpha * 0.35; ctx.arc(0, 0, s * 1.8, 0, TAU); ctx.fill();
      ctx.globalAlpha = q.alpha; ctx.beginPath(); ctx.fillStyle = "#fff7d6"; ctx.arc(0, 0, s * 0.55, 0, TAU); ctx.fill(); break;
    case "spark":
      ctx.globalAlpha = q.alpha * 0.3; ctx.arc(0, 0, s * 2.2, 0, TAU); ctx.fill();
      ctx.globalAlpha = q.alpha; ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, TAU); ctx.fill(); break;
    case "ribbon":
      ctx.lineWidth = 2.2; ctx.moveTo(-s * 1.4, 0); ctx.bezierCurveTo(-s * 0.5, -s, s * 0.5, s, s * 1.4, 0); ctx.stroke(); break;
    case "comet": {
      // a tail through the last positions, drawn in local coordinates
      const n = q.trail.length;
      ctx.globalCompositeOperation = "lighter";
      for (let j = 1; j < n; j++) {
        ctx.globalAlpha = q.alpha * (j / n) * 0.55; ctx.lineWidth = s * 1.6 * (j / n);
        ctx.beginPath(); ctx.moveTo(q.trail[j - 1][0] - q.x, q.trail[j - 1][1] - q.y); ctx.lineTo(q.trail[j][0] - q.x, q.trail[j][1] - q.y); ctx.stroke();
      }
      ctx.globalAlpha = q.alpha * 0.4; ctx.beginPath(); ctx.arc(0, 0, s * 2, 0, TAU); ctx.fill();
      ctx.globalAlpha = q.alpha; ctx.beginPath(); ctx.fillStyle = "#fff7d6"; ctx.arc(0, 0, s * 0.6, 0, TAU); ctx.fill(); break;
    }
    case "dot": ctx.arc(0, 0, s * 0.6, 0, TAU); ctx.fill(); break;
    case "hoop": ctx.lineWidth = s * 0.32; ctx.arc(0, 0, s * 0.7, 0, TAU); ctx.stroke(); break;
    case "sparkle":
      ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s);
      ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s); ctx.fill(); break;
    case "squiggle": {
      const w = s * 0.7;
      ctx.lineWidth = s * 0.32; ctx.moveTo(-s * 1.4, 0);
      for (let j = 0; j < 4; j++) ctx.quadraticCurveTo(-s * 1.4 + w * (j + 0.5), j % 2 ? s * 0.6 : -s * 0.6, -s * 1.4 + w * (j + 1), 0);
      ctx.stroke(); break;
    }
    case "tri": ctx.moveTo(0, -s * 0.75); ctx.lineTo(s * 0.7, s * 0.5); ctx.lineTo(-s * 0.7, s * 0.5); ctx.closePath(); ctx.fill(); break;
    case "streak": ctx.lineWidth = 2.6; ctx.moveTo(0, 0); ctx.lineTo(s * 2.4, 0); ctx.stroke(); break;
  }
  ctx.restore();
}

/** A canvas of short-lived particles: the loop runs only while some are alive. DPR is capped at 2. */
export function createParticles(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const list: Particle[] = [];
  let raf = 0, W = 0, H = 0, dpr = 1;

  function size() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  function tick(now: number) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i], age = now - q.born;
      if (age < 0) continue;
      if (age > q.life) { list.splice(i, 1); continue; }
      if (q.attract) {
        // steer toward the target with a sideways pull that fades near it, so it spirals in
        const a = q.attract, dx = a.x - q.x, dy = a.y - q.y, d = Math.hypot(dx, dy) || 1;
        if (d < a.r) { list.splice(i, 1); a.onHit?.(); continue; }
        const sp = a.speed * (1 + 160 / (d + 40)), sw = a.swirl * Math.min(1, d / 140), st = a.steer + Math.max(0, 1 - d / 160) * 0.3;
        q.vx += (((dx - dy * sw) / d) * sp - q.vx) * st; q.vy += (((dy + dx * sw) / d) * sp - q.vy) * st;
        q.x += q.vx; q.y += q.vy;
      } else if (q.seek) {
        q.x += (q.seek.x - q.x) * q.seek.k + Math.sin(now / 300 + i) * 0.15;
        q.y += (q.seek.y - q.y) * q.seek.k + Math.cos(now / 340 + i) * 0.15;
        q.rot += q.spin * 0.3;
      } else {
        q.vy += q.g; q.vx *= q.drag; q.vy *= q.drag;
        q.x += q.vx + (q.sway ? Math.sin(now / 260 + q.phase) * q.sway : 0); q.y += q.vy; q.rot += q.spin;
      }
      if (q.kind === "comet") { q.trail.push([q.x, q.y]); if (q.trail.length > 9) q.trail.shift(); }
      const t = age / q.life;
      q.alpha = q.fadeIn && age < q.fadeIn ? age / q.fadeIn : t > q.fadeAt ? Math.max(0, 1 - (t - q.fadeAt) / (1 - q.fadeAt)) : 1;
      if (q.twinkle) q.alpha *= 0.65 + 0.35 * Math.sin(now / 90 + i);
      if (q.pop) q.mul = t < 0.16 ? backOut(t / 0.16) : t > 0.62 ? Math.max(0, 1 - (t - 0.62) / 0.38) : 1;
      draw(ctx, q);
    }
    raf = list.length ? requestAnimationFrame(tick) : 0;
    if (!list.length) ctx.clearRect(0, 0, W, H);
  }

  return {
    get W() { return W; },
    get H() { return H; },
    size,
    add(init: ParticleInit) {
      list.push({
        vx: 0, vy: 0, g: 0, drag: 1, rot: 0, spin: 0, size: 6, alpha: 1, life: 1500, born: performance.now(), fadeIn: 0, fadeAt: 0.7,
        sway: 0, phase: Math.random() * 6, twinkle: false, pop: false, seek: null, attract: null, target: null, trail: [], mul: 1, ...init,
      });
      if (!raf) raf = requestAnimationFrame(tick);
    },
    each(fn: (q: Particle) => void) { list.forEach(fn); },
    clear() { list.length = 0; },
    stop() { cancelAnimationFrame(raf); raf = 0; list.length = 0; },
  };
}

export type Particles = ReturnType<typeof createParticles>;

/** Points where `text` would be drawn, for particles to gather into. */
export function textPoints(text: string, px: number, cx: number, cy: number, step: number, W: number, H: number) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  if (!x) return [];
  x.font = `800 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`;
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, cx, cy);
  const d = x.getImageData(0, 0, W, H).data, out: [number, number][] = [];
  for (let y = 0; y < H; y += step) for (let xx = 0; xx < W; xx += step) if (d[(y * W + xx) * 4 + 3] > 140) out.push([xx, y]);
  return out;
}

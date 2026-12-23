import type { CampusColors } from "../theme";
import { ARENA, COMMONS_POSTS, COMMONS_SPANS, LECTURE, STUDY, TABLES, ZX, type AreaId } from "../world";
import { HEIGHT, toScreen, type FlatCamera, type FlatDrawable, type FlatFrame, type FlatGate, type FlatPerson, type FlatProp } from "./types";
import { clamp, hash, seeded } from "../rand";

/** The area's still ground, painted once; `x0,z0` is the world point at its top-left, `ppu` pixels per unit. */
export interface FlatGround { canvas: HTMLCanvasElement; x0: number; z0: number; ppu: number }

type Ctx = CanvasRenderingContext2D;
type Pt = { x: number; z: number };

const FONT = `"Be Vietnam Pro", "Plus Jakarta Sans Variable", system-ui, sans-serif`;
const H = HEIGHT;
/** Outline width in world units: about 1.5 px at scale 30. */
const LW = 0.05;
const ISLAND = 64;
/** Half the ground canvas, a little past the island so its foam is not cut. */
const EXT = 68;
const MAX_PX = 4096;
const OFF = 600;
const TAU = Math.PI * 2;
// mirror the engine's timers (engine.ts)
const QUESTION_TIME = 14;
const REVEAL_TIME = 5;
const PETALS = ["#ffffff", "#f7c948", "#f08fc0", "#ec6a5c", "#b48cf0", "#ff9f6b"];
const DARK = "#1f2236";
/** The warm lamplight the lanterns add. */
const WARM = "#ffb347";

// ---- colour helpers, cached so a frame allocates no strings -----------------------------------------------------

const rgbCache = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let v = rgbCache.get(hex);
  if (!v) {
    const h = hex.replace("#", "");
    const n = Number.parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}
const tintCache = new Map<string, string>();
function mix(a: string, b: string, k: number) {
  const key = `${a}${b}${k}`;
  let s = tintCache.get(key);
  if (!s) {
    const x = rgb(a), y = rgb(b);
    const c = (i: number) => Math.round(x[i] + (y[i] - x[i]) * k);
    s = `#${((1 << 24) | (c(0) << 16) | (c(1) << 8) | c(2)).toString(16).slice(1)}`;
    tintCache.set(key, s);
  }
  return s;
}
/** Lighter for k > 0, darker (towards a cool ink, never black) for k < 0. */
const shade = (c: string, k: number) => (k >= 0 ? mix(c, "#ffffff", k) : mix(c, DARK, -k));
/** The one outline rule: a darker shade of the fill. */
const edge = (c: string) => shade(c, -0.34);
function rgba(c: string, a: number) {
  const key = `${c}@${a}`;
  let s = tintCache.get(key);
  if (!s) {
    const [r, g, b] = rgb(c);
    s = `rgba(${r},${g},${b},${a})`;
    tintCache.set(key, s);
  }
  return s;
}
const fontCache = new Map<number, string>();
function font(weight: number, px: number) {
  const key = weight * 1000 + Math.round(px);
  let s = fontCache.get(key);
  if (!s) fontCache.set(key, (s = `${weight} ${Math.round(px)}px ${FONT}`));
  return s;
}

// ---- small maths --------------------------------------------------------------------------------------------------

/** Screen-space y, in world units, of a point `y` high standing at ground depth `z`. */
const Y = (z: number, y: number) => z - y * H;
/** A world point turned by a 3D yaw about the origin, as the 3D builder turns its groups. */
const turn = (lx: number, lz: number, yaw: number): Pt => ({ x: lx * Math.cos(yaw) + lz * Math.sin(yaw), z: -lx * Math.sin(yaw) + lz * Math.cos(yaw) });

/** The visible rectangle in screen-space world units plus a margin, reused every frame. */
const V = { x0: 0, z0: 0, x1: 0, z1: 0 };
function setView(cam: FlatCamera, m: number) {
  const hw = cam.w / 2 / cam.scale + m, hh = cam.h / 2 / cam.scale + m;
  V.x0 = cam.x - hw; V.x1 = cam.x + hw; V.z0 = cam.z - hh; V.z1 = cam.z + hh;
}
const seen = (x: number, z: number, r: number) => x + r > V.x0 && x - r < V.x1 && z + r > V.z0 && z - r < V.z1;

/** Switches the context to screen-space world units (x, z - y·HEIGHT); pair with ctx.restore(). */
function worldSpace(ctx: Ctx, cam: FlatCamera) {
  ctx.save();
  ctx.translate(cam.w / 2 - cam.x * cam.scale, cam.h / 2 - cam.z * cam.scale);
  ctx.scale(cam.scale, cam.scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}

// ---- path helpers -------------------------------------------------------------------------------------------------

function circle(g: Ctx, x: number, z: number, r: number) {
  g.moveTo(x + r, z);
  g.arc(x, z, r, 0, TAU);
}
function ellipse(g: Ctx, x: number, z: number, rx: number, rz: number) {
  g.moveTo(x + rx, z);
  g.ellipse(x, z, rx, rz, 0, 0, TAU);
}
function disc(g: Ctx, x: number, z: number, r: number, fill: string, stroke?: string, lw = LW) {
  g.beginPath();
  circle(g, x, z, r);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}
function rrect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k);
  g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k);
  g.arcTo(x, y, x + w, y, k);
  g.closePath();
}
function poly(g: Ctx, a: number[]) {
  g.beginPath();
  g.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
  g.closePath();
}
function paint(g: Ctx, fill: string | CanvasGradient, line: string, lw = LW) {
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = lw;
  g.stroke();
}
/** A rectangle w×d turned by a 3D yaw, added clockwise so shadow unions never cancel. */
function rectPoly(g: Ctx, x: number, z: number, w: number, d: number, yaw: number) {
  const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  pts.forEach(([px, pz], i) => {
    const p = turn(px, pz, yaw);
    if (i) g.lineTo(x + p.x, z + p.z);
    else g.moveTo(x + p.x, z + p.z);
  });
  g.closePath();
}
/** A rounded leafy lump made of overlapping circles, deterministic per seed. */
function lobes(g: Ctx, x: number, z: number, r: number, seed: number, k: number, dx: number, dz: number, grow: number) {
  g.beginPath();
  circle(g, x + dx * r, z + dz * r, r * 0.66 * k + grow);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + hash(seed, i) * 0.6;
    const d = r * (0.36 + hash(i, seed) * 0.1) * k;
    circle(g, x + Math.cos(a) * d + dx * r, z + Math.sin(a) * d + dz * r, r * (0.5 + hash(seed + i, 3) * 0.1) * k + grow);
  }
}
/** Foliage seen from the side: an outline rim, a shaded body, the lit mass up-left and a few glints. */
function leafy(g: Ctx, x: number, y: number, r: number, color: string, seed: number) {
  lobes(g, x, y, r, seed, 1, 0, 0, LW);
  g.fillStyle = edge(color);
  g.fill();
  lobes(g, x, y, r, seed, 1, 0, 0, 0);
  g.fillStyle = shade(color, -0.14);
  g.fill();
  lobes(g, x, y, r, seed, 0.88, -0.05, -0.1, 0);
  g.fillStyle = color;
  g.fill();
  lobes(g, x, y, r, seed + 5, 0.48, -0.24, -0.32, 0);
  g.fillStyle = shade(color, 0.17);
  g.fill();
  const rnd = seeded(seed);
  g.fillStyle = shade(color, 0.32);
  g.beginPath();
  for (let i = 0; i < 6; i++) circle(g, x + (-0.55 + rnd() * 0.65) * r, y + (-0.62 + rnd() * 0.6) * r, (0.035 + rnd() * 0.035) * r);
  g.fill();
}

// ---- solids in the three-quarter view (sprite space: x right, screen y = z - y·HEIGHT) ---------------------------

const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;
/** A box w×d×h whose base centre is (cx, cz) in the object's frame, turned by `yaw`: the faces that look south, then the top. */
function box(g: Ctx, cx: number, cz: number, y0: number, w: number, d: number, h: number, color: string, yaw = 0) {
  const px: number[] = [], pz: number[] = [];
  for (const [a, b] of CORNERS) {
    const p = turn(cx + a * w, cz + b * d, yaw);
    px.push(p.x);
    pz.push(p.z);
  }
  const y1 = y0 + h, line = edge(color);
  for (let i = 0; i < 4 && h > 0; i++) {
    const j = (i + 1) % 4, ex = px[j] - px[i], ez = pz[j] - pz[i], len = Math.hypot(ex, ez) || 1;
    const nx = ez / len, nz = -ex / len;
    if (nz <= 0.01) continue;
    poly(g, [px[i], Y(pz[i], y0), px[j], Y(pz[j], y0), px[j], Y(pz[j], y1), px[i], Y(pz[i], y1)]);
    // west-facing sides catch the light, east-facing ones fall into shade
    paint(g, shade(color, Math.round((-0.04 - 0.16 * nx - 0.06 * nz) * 20) / 20), line);
  }
  poly(g, [px[0], Y(pz[0], y1), px[1], Y(pz[1], y1), px[2], Y(pz[2], y1), px[3], Y(pz[3], y1)]);
  paint(g, shade(color, 0.1), line);
}
type V3 = [number, number, number];
const SOLID_FACES = [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
/** A six-faced solid from 8 points [x, height, z] (bottom four, then the top four above them): the faces that look at the viewer, shaded by their normal. */
function solid(g: Ctx, v: V3[], color: string) {
  const c = [0, 1, 2].map((k) => v.reduce((s, p) => s + p[k], 0) / 8);
  const line = edge(color);
  for (const fc of SOLID_FACES) {
    const [a, b, d] = [v[fc[0]], v[fc[1]], v[fc[3]]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const m = [0, 1, 2].map((k) => fc.reduce((s, i) => s + v[i][k], 0) / 4);
    if (n[0] * (m[0] - c[0]) + n[1] * (m[1] - c[1]) + n[2] * (m[2] - c[2]) < 0) n = n.map((x) => -x);
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    const [nx, ny, nz] = n.map((x) => x / len);
    // the view looks down along (0, -1, -HEIGHT): only faces turned up or south are seen
    if (ny + nz * H <= 0.01) continue;
    const k = ny * 0.1 + (1 - Math.abs(ny)) * (-0.04 - 0.16 * nx - 0.06 * nz);
    poly(g, fc.flatMap((i) => [v[i][0], Y(v[i][2], v[i][1])]));
    paint(g, shade(color, Math.round(k * 20) / 20), line);
  }
}
/** An upright cylinder (or a tapered one), lit from the left. */
function cyl(g: Ctx, cx: number, cz: number, y0: number, r: number, h: number, color: string, rTop = r) {
  const yb = Y(cz, y0), yt = Y(cz, y0 + h), line = edge(color);
  if (h > 0) {
    g.beginPath();
    g.moveTo(cx + r, yb);
    g.arc(cx, yb, r, 0, Math.PI);
    g.lineTo(cx - rTop, yt);
    g.arc(cx, yt, rTop, Math.PI, 0, true);
    g.closePath();
    const m = Math.max(r, rTop);
    const grad = g.createLinearGradient(cx - m, 0, cx + m, 0);
    grad.addColorStop(0, shade(color, 0.08));
    grad.addColorStop(0.4, shade(color, -0.04));
    grad.addColorStop(1, shade(color, -0.26));
    paint(g, grad, line);
  }
  g.beginPath();
  circle(g, cx, yt, rTop);
  paint(g, shade(color, 0.1), line);
}
/** A cone or pyramid of `n` facets, far facets first, each lit by how it faces the north-west light. */
function cone(g: Ctx, cx: number, cz: number, y0: number, r: number, h: number, color: string, n = 10, rot = 0) {
  const ay = Y(cz, y0 + h), yb = Y(cz, y0), line = edge(color);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.sin(rot + ((a + 0.5) / n) * TAU) - Math.sin(rot + ((b + 0.5) / n) * TAU));
  for (const i of order) {
    const a0 = rot + (i / n) * TAU, a1 = rot + ((i + 1) / n) * TAU, am = (a0 + a1) / 2;
    poly(g, [cx, ay, cx + Math.cos(a0) * r, yb + Math.sin(a0) * r, cx + Math.cos(a1) * r, yb + Math.sin(a1) * r]);
    const lit = -(Math.cos(am) + Math.sin(am)) * 0.707;
    paint(g, shade(color, Math.round((0.02 + lit * 0.15) * 20) / 20), line);
  }
}
/** A shaded sphere; `cy` is already a screen y. */
function ball(g: Ctx, cx: number, cy: number, r: number, color: string) {
  g.beginPath();
  circle(g, cx, cy, r);
  const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r);
  grad.addColorStop(0, shade(color, 0.32));
  grad.addColorStop(0.6, color);
  grad.addColorStop(1, shade(color, -0.18));
  paint(g, grad, edge(color));
}
/** A rectangle drawn flat on a south-facing wall at depth `z`, from height y0 to y1. */
function face(g: Ctx, x0: number, x1: number, z: number, y0: number, y1: number, fill: string, line = edge(fill), r = 0) {
  g.beginPath();
  rrect(g, x0, Y(z, y1), x1 - x0, (y1 - y0) * H, r);
  paint(g, fill, line);
}
/** A lit window with a frame, mullions and a sill, on a south wall. */
function windowAt(g: Ctx, C: CampusColors, cx: number, z: number, y0: number, w: number, h: number, frame: string) {
  face(g, cx - w / 2 - 0.08, cx + w / 2 + 0.08, z, y0 - 0.08, y0 + h + 0.08, frame);
  face(g, cx - w / 2, cx + w / 2, z, y0, y0 + h, C.lamp, shade(C.lamp, -0.3));
  g.fillStyle = rgba("#ffffff", 0.4);
  g.beginPath();
  g.rect(cx - w / 2 + 0.08, Y(z, y0 + h - 0.08), w * 0.28, (h - 0.16) * H);
  g.fill();
  g.strokeStyle = frame;
  g.lineWidth = 0.07;
  g.beginPath();
  g.moveTo(cx, Y(z, y0)); g.lineTo(cx, Y(z, y0 + h));
  g.moveTo(cx - w / 2, Y(z, y0 + h * 0.55)); g.lineTo(cx + w / 2, Y(z, y0 + h * 0.55));
  g.stroke();
}
/** A window box of flowers under a sill. */
function flowerBox(g: Ctx, C: CampusColors, cx: number, z: number, y: number, w: number, seed: number) {
  box(g, cx, z + 0.15, y - 0.3, w, 0.3, 0.3, C.wood);
  const rnd = seeded(seed);
  for (let i = 0; i < w * 6; i++) {
    const fx = cx - w / 2 + 0.1 + rnd() * (w - 0.2), fy = Y(z + 0.15, y) - rnd() * 0.18;
    disc(g, fx, fy, 0.09, i % 3 ? C.leaf[i % C.leaf.length] : PETALS[Math.floor(rnd() * PETALS.length)]);
  }
}

// ---- cached sprites -----------------------------------------------------------------------------------------------

/** A piece of art pre-rendered once per palette and zoom bucket; `l,t,r,b` bound it in units around the base. */
interface Part {
  key: string;
  l: number; t: number; r: number; b: number;
  /** Extra resolution for art blitted larger than one unit per unit (trees scale up to ~1.4). */
  over?: number;
  art: (g: Ctx, C: CampusColors) => void;
  /** How far the part sways sideways, in units (tree crowns). */
  sway?: number;
  /** Drawn right after this part, for what moves between two layers. */
  after?: (f: FlatFrame) => void;
}
interface Sprite { c: HTMLCanvasElement; l: number; t: number; w: number; h: number }

const BUCKETS = [12, 16, 24, 32, 48, 64, 96];
const sprites = new Map<string, Sprite>();
let bucket = 48;
const palettes = new WeakMap<CampusColors, number>();
let paletteCount = 0;
function palette(C: CampusColors) {
  let n = palettes.get(C);
  if (n === undefined) palettes.set(C, (n = ++paletteCount));
  return n;
}
/** Picks the sprite resolution for this frame from the camera scale and the device pixel ratio. */
function setBucket(f: FlatFrame) {
  const m = f.ctx.getTransform();
  const density = f.cam.scale * Math.hypot(m.a, m.b);
  bucket = BUCKETS.find((b) => b >= density * 0.95) ?? BUCKETS[BUCKETS.length - 1];
}
function sprite(C: CampusColors, p: Part): Sprite {
  const key = `${palette(C)}|${p.key}|${bucket}`;
  let s = sprites.get(key);
  if (s) return s;
  if (sprites.size > 480) sprites.clear();
  const ppu = bucket * (p.over ?? 1), w = p.r - p.l, h = p.b - p.t;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w * ppu));
  c.height = Math.max(1, Math.ceil(h * ppu));
  const g = c.getContext("2d") as Ctx;
  g.setTransform(ppu, 0, 0, ppu, -p.l * ppu, -p.t * ppu);
  g.lineJoin = "round";
  g.lineCap = "round";
  p.art(g, C);
  s = { c, l: p.l, t: p.t, w, h };
  sprites.set(key, s);
  return s;
}
/** Draws a part with its base at world (x, z), scaled by `sc`, nudged `dx` units sideways. */
function blit(f: FlatFrame, p: Part, x: number, z: number, sc = 1, dx = 0) {
  const s = sprite(f.colors, p), k = f.cam.scale, o = toScreen(f.cam, x, z);
  f.ctx.drawImage(s.c, o.x + (s.l * sc + dx) * k, o.y + s.t * sc * k, s.w * sc * k, s.h * sc * k);
}
const parts = new Map<string, Part>();
/** A part made once per key; the art closure is only built the first time. */
function part(key: string, l: number, t: number, r: number, b: number, art: (g: Ctx, C: CampusColors) => void, over?: number): Part {
  let p = parts.get(key);
  if (!p) parts.set(key, (p = { key, l, t, r, b, art, over }));
  return p;
}

const glows = new Map<string, HTMLCanvasElement>();
function glow(color: string) {
  let c = glows.get(color);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d") as Ctx;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, rgba(color, 0.85));
  grad.addColorStop(0.35, rgba(color, 0.35));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glows.set(color, c);
  return c;
}

// ---- the art of each standing thing --------------------------------------------------------------------------------

function trunkArt(g: Ctx, C: CampusColors) {
  const top = Y(0, 1.7);
  poly(g, [-0.27, 0.06, -0.15, -0.14, -0.12, top, 0.12, top, 0.15, -0.14, 0.28, 0.07, 0.02, 0.12]);
  paint(g, C.trunk, edge(C.trunk));
  poly(g, [-0.13, -0.12, -0.1, top, -0.03, top, -0.05, -0.12]);
  g.fillStyle = shade(C.trunk, 0.16);
  g.fill();
  g.fillStyle = rgba(DARK, 0.22);
  g.fillRect(-0.12, top, 0.24, 0.35);
}
/** A tree crown of unit size: round and puffy, or (variant 2) a layered conifer. */
function crownArt(g: Ctx, color: string, v: number) {
  if (v !== 2) {
    leafy(g, 0, Y(0, 2.55), 1.2, color, 17 + v * 31);
    return;
  }
  for (let i = 0; i < 3; i++) {
    const y0 = 0.95 + i * 0.85, w = 1.3 - i * 0.3, by = Y(0, y0), ty = Y(0, y0 + 1.5 - i * 0.1), my = (by + ty) / 2;
    const tier = () => {
      g.beginPath();
      g.moveTo(-w, by);
      g.quadraticCurveTo(0, by + w * 0.5, w, by);
      g.quadraticCurveTo(w * 0.4, my, 0.07, ty + 0.06);
      g.quadraticCurveTo(0, ty - 0.06, -0.07, ty + 0.06);
      g.quadraticCurveTo(-w * 0.4, my, -w, by);
      g.closePath();
    };
    tier();
    g.fillStyle = color;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = shade(color, -0.16);
    g.fillRect(0.04, ty - 1, w + 1, by - ty + 2);
    g.fillStyle = shade(color, 0.17);
    g.beginPath();
    g.moveTo(-w * 0.75, by);
    g.quadraticCurveTo(-w * 0.35, my, -0.06, ty + 0.25);
    g.lineTo(-0.25, by + 0.1);
    g.closePath();
    g.fill();
    g.restore();
    tier();
    g.strokeStyle = edge(color);
    g.lineWidth = LW;
    g.stroke();
  }
}
function bushArt(g: Ctx, color: string, v: number) {
  g.save();
  g.translate(0, Y(0, 0.5));
  g.scale(1, 0.84);
  leafy(g, 0, 0, 1, color, 40 + v * 13);
  g.restore();
  if (v !== 1) return;
  const rnd = seeded(91);
  for (let i = 0; i < 5; i++) {
    const fx = -0.6 + rnd() * 0.9, fy = Y(0, 0.5) - 0.5 + rnd() * 0.6;
    g.fillStyle = PETALS[2 + (i % 3)];
    g.beginPath();
    for (let k = 0; k < 5; k++) circle(g, fx + Math.cos((k / 5) * TAU) * 0.07, fy + Math.sin((k / 5) * TAU) * 0.07, 0.06);
    g.fill();
    disc(g, fx, fy, 0.035, "#f2b33d");
  }
}
function rockArt(g: Ctx, color: string, v: number) {
  const shape = (k: number, dx: number, dy: number, sq: number) => {
    g.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + v, d = k * (0.82 + hash(v * 7 + i, 3) * 0.3);
      const x = dx + Math.cos(a) * d, y = dy + Math.sin(a) * d * sq;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
  };
  shape(1, 0, 0, 0.72);
  paint(g, shade(color, -0.12), edge(color));
  shape(0.84, -0.03, -0.42, 0.62);
  paint(g, shade(color, 0.06), shade(color, -0.26));
  shape(0.4, -0.25, -0.55, 0.5);
  g.fillStyle = shade(color, 0.24);
  g.fill();
}
/** A bench of slats with a reclined back and armrests, so it still reads when it faces east or west. */
function benchArt(g: Ctx, C: CampusColors, yaw: number) {
  // [lx, lz, y0, w, d, h, colour, lean]: lean pushes the top back along -z, for the reclined back
  const pieces: Block[] = [
    [-0.8, 0.02, 0, 0.1, 0.46, 0.4, C.woodDark, 0], [0.8, 0.02, 0, 0.1, 0.46, 0.4, C.woodDark, 0],
    [-0.8, -0.22, 0.4, 0.09, 0.07, 0.66, C.woodDark, 0.22], [0.8, -0.22, 0.4, 0.09, 0.07, 0.66, C.woodDark, 0.22],
    [0, -0.17, 0.4, 1.9, 0.15, 0.1, C.wood, 0], [0, 0, 0.4, 1.9, 0.15, 0.1, C.wood, 0], [0, 0.17, 0.4, 1.9, 0.15, 0.1, C.wood, 0],
    [0, -0.27, 0.58, 1.9, 0.07, 0.2, C.wood, 0.07], [0, -0.33, 0.84, 1.9, 0.07, 0.2, C.wood, 0.07],
    [-0.97, 0.0, 0.62, 0.08, 0.5, 0.07, C.woodDark, 0], [0.97, 0.0, 0.62, 0.08, 0.5, 0.07, C.woodDark, 0],
    [-0.97, 0.2, 0.4, 0.07, 0.07, 0.22, C.woodDark, 0], [0.97, 0.2, 0.4, 0.07, 0.07, 0.22, C.woodDark, 0],
  ];
  assemble(g, pieces, yaw);
}
/** [lx, lz, y0, w, d, h, colour, lean]: a block of a piece of furniture; lean pushes its top back along -z. */
type Block = [number, number, number, number, number, number, string, number];
/** Draws blocks turned by `yaw`, the far ones first. */
function assemble(g: Ctx, pieces: Block[], yaw: number) {
  const depth = (p: Block) => turn(p[0], p[1], yaw).z + p[2] * 0.02;
  pieces.sort((a, b) => depth(a) - depth(b));
  for (const [x, z, y0, w, d, h, c, lean] of pieces) {
    const v: V3[] = [];
    for (const top of [0, 1]) for (const [a, b] of CORNERS) {
      const p = turn(x + a * w, z + b * d - top * lean, yaw);
      v.push([p.x, y0 + top * h, p.z]);
    }
    solid(g, v, c);
  }
}

// the KayKit furniture's warm palette: honey wood, mustard upholstery, blue cushions, cream shade, terracotta
const OAK = "#b8744a", OAK_DARK = "#8c5537", MUSTARD = "#f2b24a", PILLOW = "#79aee0", CREAM = "#f4ead6", TERRA = "#c96a43", STEEL = "#7f8996";
/** Footprint (w × d), height and collider radius of each furniture piece, as the 3D kit sizes them. */
const FURNITURE: Record<string, { w: number; d: number; h: number }> = {
  "chair-padded": { w: 0.6, d: 0.56, h: 0.94 }, sofa: { w: 2.25, d: 1.15, h: 0.92 }, armchair: { w: 1.15, d: 1.05, h: 0.92 },
  "coffee-table": { w: 1.8, d: 1.13, h: 0.38 }, "floor-lamp": { w: 0.5, d: 0.5, h: 1.89 }, "plant-pot": { w: 0.7, d: 0.7, h: 0.62 },
  books: { w: 0.5, d: 0.35, h: 0.37 },
};
function upholstered(w: number): Block[] {
  const arm = 0.26, half = w / 2;
  const out: Block[] = [
    [0, 0.02, 0.08, w, 1.05, 0.32, MUSTARD, 0], [0, -0.4, 0.4, w, 0.3, 0.52, MUSTARD, 0.05],
    [-half + arm / 2, 0.02, 0.4, arm, 1.05, 0.24, shade(MUSTARD, 0.06), 0], [half - arm / 2, 0.02, 0.4, arm, 1.05, 0.24, shade(MUSTARD, 0.06), 0],
  ];
  for (const fx of [-half + 0.12, half - 0.12]) for (const fz of [-0.42, 0.42]) out.push([fx, fz, 0, 0.1, 0.1, 0.08, OAK_DARK, 0]);
  const seats = w > 1.5 ? [-(half - arm) / 2, (half - arm) / 2] : [0];
  const sw = (w - arm * 2) / seats.length - 0.04;
  for (const sx of seats) {
    out.push([sx, 0.1, 0.4, sw, 0.8, 0.13, shade(MUSTARD, 0.1), 0]);
    out.push([sx, -0.2, 0.55, Math.min(0.45, sw * 0.6), 0.12, 0.32, PILLOW, 0.08]);
  }
  return out;
}
function furnitureArt(g: Ctx, piece: string, yaw: number) {
  switch (piece) {
    case "chair-padded": {
      const b: Block[] = [[0, 0, 0.42, 0.58, 0.54, 0.07, OAK, 0], [0, 0.02, 0.49, 0.5, 0.46, 0.06, PILLOW, 0],
        [0, -0.25, 0.62, 0.58, 0.06, 0.3, OAK, 0.04], [0, -0.21, 0.64, 0.44, 0.04, 0.22, PILLOW, 0.04]];
      for (const lx of [-0.25, 0.25]) for (const lz of [-0.23, 0.23]) b.push([lx, lz, 0, 0.06, 0.06, lz < 0 ? 0.94 : 0.42, OAK_DARK, 0]);
      assemble(g, b, yaw);
      return;
    }
    case "sofa": assemble(g, upholstered(2.25), yaw); return;
    case "armchair": assemble(g, upholstered(1.15), yaw); return;
    case "coffee-table": {
      const b: Block[] = [[0, 0, 0.3, 1.8, 1.13, 0.08, OAK, 0], [0, 0, 0.12, 1.6, 0.95, 0.04, OAK_DARK, 0],
        [0.45, 0.1, 0.38, 0.42, 0.3, 0.05, "#e9675a", 0], [0.47, 0.08, 0.43, 0.36, 0.26, 0.04, "#f6d36b", 0]];
      for (const lx of [-0.8, 0.8]) for (const lz of [-0.46, 0.46]) b.push([lx, lz, 0, 0.08, 0.08, 0.3, OAK_DARK, 0]);
      assemble(g, b, yaw);
      const m = turn(-0.4, -0.1, yaw);
      cyl(g, m.x, m.z, 0.38, 0.09, 0.14, CREAM);
      return;
    }
    case "floor-lamp": {
      cyl(g, 0, 0, 0, 0.24, 0.05, STEEL, 0.2);
      cyl(g, 0, 0, 0.05, 0.03, 1.42, STEEL);
      cyl(g, 0, 0, 1.4, 0.36, 0.45, CREAM, 0.2);
      g.fillStyle = rgba("#ffe2a6", 0.55);
      g.beginPath();
      g.ellipse(0, Y(0, 1.4), 0.3, 0.1, 0, 0, Math.PI);
      g.fill();
      return;
    }
    case "plant-pot": {
      cyl(g, 0, 0, 0, 0.26, 0.36, TERRA, 0.32);
      cyl(g, 0, 0, 0.36, 0.36, 0.08, shade(TERRA, 0.06));
      disc(g, 0, Y(0, 0.44), 0.3, "#6b4a35");
      leafy(g, 0, Y(0, 0.8), 0.4, "#4f9a5a", 23);
      return;
    }
    case "books": {
      assemble(g, [[0, 0, 0, 0.5, 0.35, 0.1, "#5f8fd6", 0], [0.02, 0, 0.1, 0.44, 0.32, 0.09, "#e9675a", 0], [-0.01, 0, 0.19, 0.4, 0.3, 0.08, "#f6d36b", 0]], yaw);
      return;
    }
    default: {
      const s = FURNITURE[piece] ?? { w: 0.6, d: 0.6, h: 0.6 };
      assemble(g, [[0, 0, 0, s.w, s.d, s.h, OAK, 0]], yaw);
    }
  }
}
function lampArt(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0, 0.17, 0.22, C.woodDark, 0.13);
  cyl(g, 0, 0, 0.22, 0.065, 2.64, C.woodDark, 0.055);
  box(g, 0, 0, 2.86, 0.44, 0.44, 0.08, C.woodDark);
  box(g, 0, 0, 2.94, 0.34, 0.34, 0.42, shade(C.lamp, 0.1));
  face(g, -0.11, 0.11, 0.17, 3.0, 3.3, shade(C.lamp, 0.5), shade(C.lamp, 0.2));
  g.strokeStyle = C.woodDark;
  g.lineWidth = 0.04;
  g.beginPath();
  for (const x of [-0.17, 0.17]) { g.moveTo(x, Y(0.17, 2.94)); g.lineTo(x, Y(0.17, 3.36)); }
  g.stroke();
  cone(g, 0, 0, 3.36, 0.3, 0.26, C.woodDark, 4, Math.PI / 4);
  ball(g, 0, Y(0, 3.66), 0.06, C.woodDark);
}
function planterArt(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0, 0.38, 0.6, C.roof, 0.48);
  cyl(g, 0, 0, 0.6, 0.53, 0.1, shade(C.roof, 0.06));
  disc(g, 0, Y(0, 0.7), 0.42, C.soilDark);
  g.save();
  g.translate(0, Y(0, 1.35));
  g.scale(1, 0.9);
  leafy(g, 0, 0, 0.72, C.leaf[1], 71);
  g.restore();
}
function shelfArt(g: Ctx, C: CampusColors) {
  box(g, 0, 0, 0, 3.6, 0.8, 3.2, C.woodDark);
  face(g, -1.62, 1.62, 0.4, 0.2, 3.0, shade(C.woodDark, -0.28));
  const rnd = seeded(5), book = [...C.pads, C.paper, C.accent];
  for (let row = 0; row < 3; row++) {
    const y = 0.25 + row * 0.95;
    for (let bx = -1.55; bx < 1.5;) {
      const w = 0.14 + rnd() * 0.12, h = 0.5 + rnd() * 0.3, c = book[Math.floor(rnd() * book.length)];
      if (rnd() < 0.12) {
        // a book leaning on its neighbour
        poly(g, [bx, Y(0.4, y), bx + w, Y(0.4, y), bx + w + 0.18, Y(0.4, y + h * 0.92), bx + 0.18, Y(0.4, y + h)]);
      } else {
        g.beginPath();
        g.rect(bx, Y(0.4, y + h), w, h * H);
      }
      paint(g, c, edge(c), 0.03);
      bx += w + (rnd() < 0.1 ? 0.25 : 0.02);
    }
    face(g, -1.62, 1.62, 0.4, y - 0.08, y, C.wood);
  }
}
function poleArt(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0, 0.1, 3.6, C.woodDark, 0.07);
  ball(g, 0, Y(0, 3.66), 0.17, C.accent);
}
function noticeArt(g: Ctx, C: CampusColors) {
  for (const x of [-1.5, 1.5]) box(g, x, 0, 0, 0.18, 0.18, 2.75, C.woodDark);
  box(g, 0, 0, 0.95, 3.4, 0.12, 2.1, C.wood);
  face(g, -1.52, 1.52, 0.07, 1.06, 2.94, shade(C.wood, -0.18));
  face(g, -1.42, 1.42, 0.08, 1.14, 2.86, C.paper, shade(C.paper, -0.22));
  for (const [x, y] of [[-1.3, 2.75], [1.3, 2.75], [-1.3, 1.25], [1.3, 1.25]]) disc(g, x, Y(0.09, y), 0.05, C.pads[(x > 0 ? 1 : 0) + (y > 2 ? 0 : 2)]);
  box(g, 0, 0, 3.02, 3.8, 0.55, 0.2, C.roof);
}
/** A club's pin board, laid out as the 3D one: legs, frame, cork with a name slip and three pinned notes, a little roof. */
function pinBoardArt(g: Ctx, C: CampusColors) {
  // its shadows come with it: the ground is painted once per area, and the board stands in clubs only
  const ppu = g.getTransform().a;
  soft(g, ppu, C, 0.2, 0.5, 0, 0, () => sweep(g, 0, 0, 2.6, 0.2, 0.8, 0.55));
  soft(g, ppu, C, 0.26, 0.14, 0, 0, () => { for (const x of [-1.2, 1.2]) ellipse(g, x, 0, 0.16, 0.3); });
  for (const x of [-1.2, 1.2]) {
    box(g, x, 0, 0, 0.2, 0.56, 0.1, C.woodDark);
    box(g, x, 0, 0, 0.16, 0.16, 2.62, C.woodDark);
  }
  box(g, 0, 0, 0.95, 2.56, 0.12, 1.72, C.wood);
  const cork = mix(C.soil, C.paper, 0.22), rnd = seeded(17);
  face(g, -1.15, 1.15, 0.07, 1.08, 2.54, cork, shade(C.wood, -0.25));
  for (let i = 0; i < 70; i++) {
    g.beginPath();
    g.rect(-1.12 + rnd() * 2.24, Y(0.07, 1.11 + rnd() * 1.4), 0.02, 0.02);
    g.fillStyle = rgba(i % 3 ? C.soilDark : C.paper, 0.35);
    g.fill();
  }
  face(g, -0.45, 0.45, 0.08, 2.25, 2.48, C.paper, shade(C.paper, -0.22), 0.05);
  face(g, -0.28, 0.28, 0.08, 2.34, 2.39, rgba(C.ink, 0.6), rgba(C.ink, 0));
  const notes: [number, number, number, number, number, string, string, string?][] = [
    [-0.71, 1.74, 0.58, 0.58, -0.08, C.paper, C.pads[0]],
    [-0.01, 1.6, 0.55, 0.48, 0.06, mix(C.accent, C.paper, 0.45), C.pads[1]],
    [0.7, 1.73, 0.59, 0.65, -0.04, C.paper, C.pads[3], mix(C.pads[1], C.paper, 0.35)],
  ];
  for (const [x, y, w, h, tilt, paper, pin, photo] of notes) {
    const hh = h * H;
    g.save();
    g.translate(x, Y(0.08, y));
    g.rotate(tilt);
    g.beginPath();
    g.rect(-w / 2, -hh / 2, w, hh);
    paint(g, paper, shade(paper, -0.2), 0.02);
    if (photo) {
      g.beginPath();
      g.rect(-w / 2 + 0.05, -hh / 2 + 0.1, w - 0.1, hh * 0.5);
      g.fillStyle = photo;
      g.fill();
    }
    g.strokeStyle = rgba(C.ink, 0.32);
    g.lineWidth = 0.025;
    for (let ly = photo ? hh * 0.5 + 0.17 : 0.15, l = 0; ly < hh - 0.06; ly += 0.09, l++) {
      g.beginPath();
      g.moveTo(-w / 2 + 0.07, -hh / 2 + ly);
      g.lineTo(w / 2 - 0.07 - (l % 2) * w * 0.28, -hh / 2 + ly);
      g.stroke();
    }
    disc(g, 0, -hh / 2 + 0.05, 0.045, pin, shade(pin, -0.3), 0.015);
    g.restore();
  }
  box(g, 0, 0, 2.66, 2.8, 0.32, 0.14, C.roof);
}
/** A wooden directory signpost: arrow boards pointing down the streets under a little roof. */
function signpostArt(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0, 0.32, 0.18, C.stoneDark, 0.28);
  box(g, 0, 0, 0.18, 0.2, 0.2, 2.42, C.woodDark);
  const boards: [number, number, number, string][] = [[2.12, 1, 1.15, C.pads[0]], [1.68, -1, 1.0, "#3fb6a8"], [1.24, 1, 0.9, C.pads[1]], [0.8, -1, 1.05, C.pads[3]]];
  boards.forEach(([y, dir, len, edgeC], i) => {
    const tilt = (i % 2 ? -0.04 : 0.05) * dir, h = 0.36, x0 = -dir * 0.12, x1 = dir * len;
    const yt = Y(0.12, y + h), yb = Y(0.12, y), tip = x1 + dir * 0.22;
    poly(g, [x0, yt, x1, yt + tilt, tip, (yt + yb) / 2 + tilt, x1, yb + tilt, x0, yb]);
    paint(g, C.paper, edgeC, 0.06);
    poly(g, [x0, yt, x0 + dir * 0.16, yt, x0 + dir * 0.16, yb, x0, yb]);
    g.fillStyle = edgeC;
    g.fill();
    g.strokeStyle = rgba(C.ink, 0.35);
    g.lineWidth = 0.035;
    g.beginPath();
    g.moveTo(x0 + dir * 0.28, (yt + yb) / 2); g.lineTo(x1 - dir * 0.12, (yt + yb) / 2 + tilt);
    g.stroke();
    disc(g, 0, (yt + yb) / 2, 0.035, C.woodDark);
  });
  box(g, 0, 0, 2.6, 0.5, 0.5, 0.08, C.woodDark);
  cone(g, 0, 0, 2.68, 0.42, 0.3, C.roof, 4, Math.PI / 4);
  ball(g, 0, Y(0, 3.02), 0.05, C.accent);
}
function cartArt(g: Ctx, C: CampusColors) {
  g.strokeStyle = C.woodDark;
  g.lineWidth = 0.08;
  g.beginPath();
  g.moveTo(-0.9, Y(0.3, 0.9)); g.lineTo(-1.45, Y(0.3, 1.0));
  g.stroke();
  box(g, 0, 0, 0.35, 1.8, 1.1, 0.8, C.roof);
  for (let i = 0; i < 3; i++) face(g, -0.75 + i * 0.6, -0.45 + i * 0.6, 0.55, 0.4, 1.12, C.paper, shade(C.paper, -0.15));
  box(g, 0, 0, 1.15, 1.95, 1.25, 0.12, C.paper);
  for (const wx of [-0.62, 0.62]) {
    g.beginPath();
    ellipse(g, wx, Y(0.58, 0.32), 0.32, 0.32 * H);
    paint(g, C.woodDark, edge(C.woodDark));
    disc(g, wx, Y(0.58, 0.32), 0.08, shade(C.woodDark, 0.3));
  }
}
function balloonArt(g: Ctx, color: string) {
  g.strokeStyle = rgba(DARK, 0.4);
  g.lineWidth = 0.025;
  g.beginPath();
  g.moveTo(0, 0.38); g.lineTo(0, 0.5);
  g.stroke();
  poly(g, [-0.06, 0.44, 0.06, 0.44, 0, 0.36]);
  g.fillStyle = shade(color, -0.2);
  g.fill();
  g.beginPath();
  g.ellipse(0, 0, 0.34, 0.4, 0, 0, TAU);
  const grad = g.createRadialGradient(-0.12, -0.15, 0.03, 0, 0, 0.42);
  grad.addColorStop(0, shade(color, 0.3));
  grad.addColorStop(0.65, color);
  grad.addColorStop(1, shade(color, -0.16));
  paint(g, grad, edge(color), 0.03);
  g.fillStyle = rgba("#ffffff", 0.6);
  g.beginPath();
  g.ellipse(-0.12, -0.16, 0.06, 0.11, -0.4, 0, TAU);
  g.fill();
}

function libraryArt(g: Ctx, C: CampusColors) {
  box(g, 0, 0, 0, 10.4, 7.6, 0.5, C.stoneDark);
  box(g, 0, 4.1, 0, 4.4, 0.65, 0.34, C.stone);
  box(g, 0, 4.75, 0, 4.4, 0.65, 0.17, C.stone);
  box(g, 0, -0.7, 0.5, 9.2, 5.6, 4.4, C.wall);
  const fz = 2.1;
  // a stone base course and the door with its fanlight
  face(g, -4.6, 4.6, fz, 0.5, 0.9, shade(C.stone, -0.05));
  for (const wx of [-2.6, 2.6]) {
    windowAt(g, C, wx, fz, 1.8, 1.3, 1.6, C.stone);
    flowerBox(g, C, wx, fz, 1.72, 1.4, wx > 0 ? 3 : 4);
  }
  face(g, -0.9, 0.9, fz, 0.5, 3.2, C.stone);
  face(g, -0.8, 0.8, fz, 0.5, 3.1, C.woodDark);
  face(g, -0.7, 0.7, fz, 2.55, 3.0, C.lamp, shade(C.lamp, -0.3));
  g.strokeStyle = shade(C.woodDark, 0.18);
  g.lineWidth = 0.04;
  g.beginPath();
  g.moveTo(0, Y(fz, 0.5)); g.lineTo(0, Y(fz, 2.5));
  for (const x of [-0.6, 0.15]) g.rect(x, Y(fz, 2.3), 0.45, 0.7 * H);
  g.stroke();
  disc(g, -0.15, Y(fz, 1.5), 0.05, C.lamp);
  disc(g, 0.15, Y(fz, 1.5), 0.05, C.lamp);
  // the portico's shade on the wall under the entablature
  g.fillStyle = rgba(DARK, 0.12);
  g.fillRect(-4.6, Y(fz, 4.9), 9.2, 0.9 * H);
  for (const cx of [-3.9, -1.3, 1.3, 3.9]) {
    box(g, cx, 3.1, 0.5, 0.8, 0.8, 0.2, C.stoneDark);
    cyl(g, cx, 3.1, 0.7, 0.32, 3.97, C.stone, 0.28);
    g.strokeStyle = rgba(DARK, 0.12);
    g.lineWidth = 0.035;
    g.beginPath();
    for (const o of [-0.12, 0.04, 0.18]) { g.moveTo(cx + o, Y(3.1, 0.8)); g.lineTo(cx + o, Y(3.1, 4.5)); }
    g.stroke();
  }
  box(g, 0, 0, 4.67, 10, 7.2, 0.55, C.stone);
  g.fillStyle = rgba(DARK, 0.1);
  for (let x = -4.8; x < 4.9; x += 0.4) g.fillRect(x, Y(3.6, 4.82), 0.18, 0.1);
  // the roof: two slopes running back from the pediment
  const e = 5.22, a = 7.22, fr = 3.7, bk = -3.7, hw = 5.1;
  poly(g, [-hw, Y(fr, e), 0, Y(fr, a), 0, Y(bk, a), -hw, Y(bk, e)]);
  paint(g, shade(C.roof, 0.1), edge(C.roof));
  poly(g, [hw, Y(fr, e), 0, Y(fr, a), 0, Y(bk, a), hw, Y(bk, e)]);
  paint(g, shade(C.roof, -0.12), edge(C.roof));
  g.strokeStyle = rgba(shade(C.roof, -0.4), 0.45);
  g.lineWidth = 0.04;
  g.beginPath();
  for (let x = -hw + 0.55; x < hw - 0.2; x += 0.55) {
    if (Math.abs(x) < 0.2) continue;
    const y = e + ((hw - Math.abs(x)) / hw) * (a - e);
    g.moveTo(x, Y(fr, y)); g.lineTo(x, Y(bk, y));
  }
  g.stroke();
  g.strokeStyle = shade(C.roof, 0.3);
  g.lineWidth = 0.12;
  g.beginPath();
  g.moveTo(0, Y(fr, a)); g.lineTo(0, Y(bk, a));
  g.stroke();
  poly(g, [-hw, Y(fr, e), hw, Y(fr, e), 0, Y(fr, a)]);
  paint(g, C.stone, edge(C.stone));
  poly(g, [-hw + 0.75, Y(fr, e + 0.15), hw - 0.75, Y(fr, e + 0.15), 0, Y(fr, a - 0.35)]);
  paint(g, shade(C.stone, -0.08), shade(C.stone, -0.22));
  g.beginPath();
  ellipse(g, 0, Y(fr, 5.95), 0.48, 0.48 * H);
  paint(g, C.stone, edge(C.stone));
  g.beginPath();
  ellipse(g, 0, Y(fr, 5.95), 0.32, 0.32 * H);
  paint(g, C.lamp, shade(C.lamp, -0.3));
  // two clipped shrubs on the plinth and a bike by the steps
  for (const x of [-4.55, 4.55]) {
    cyl(g, x, 3.25, 0.5, 0.26, 0.4, C.stoneDark, 0.32);
    leafy(g, x, Y(3.25, 1.3), 0.42, C.leaf[0], 11 + x);
  }
  bike(g, C, -3.35, 4.45);
}
function bike(g: Ctx, C: CampusColors, x: number, z: number) {
  const r = 0.34, col = C.pads[2];
  for (const wx of [-0.5, 0.5]) {
    g.beginPath();
    ellipse(g, x + wx, Y(z, r), r, r * H);
    g.strokeStyle = shade(C.ink, 0.15);
    g.lineWidth = 0.06;
    g.stroke();
  }
  g.strokeStyle = col;
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(x - 0.5, Y(z, r)); g.lineTo(x - 0.05, Y(z, r)); g.lineTo(x + 0.25, Y(z, 0.75)); g.lineTo(x - 0.25, Y(z, 0.75)); g.lineTo(x - 0.5, Y(z, r));
  g.moveTo(x - 0.05, Y(z, r)); g.lineTo(x - 0.28, Y(z, 0.85));
  g.moveTo(x + 0.5, Y(z, r)); g.lineTo(x + 0.3, Y(z, 0.95));
  g.stroke();
  g.strokeStyle = C.ink;
  g.beginPath();
  g.moveTo(x - 0.4, Y(z, 0.88)); g.lineTo(x - 0.16, Y(z, 0.88));
  g.moveTo(x + 0.2, Y(z, 0.97)); g.lineTo(x + 0.42, Y(z, 0.97));
  g.stroke();
  // a basket in front
  face(g, x + 0.28, x + 0.62, z, 0.75, 0.98, C.wood);
}

function clockArt(g: Ctx, C: CampusColors) {
  box(g, 0, 0, 0, 4, 4, 0.6, C.stoneDark);
  box(g, 0, 0, 0.6, 3.2, 3.2, 8.4, C.wall);
  const fz = 1.6;
  // quoins up the front corners
  for (let i = 0; i < 8; i++) {
    const y = 0.7 + i * 1.02, w = i % 2 ? 0.32 : 0.52;
    face(g, -1.6, -1.6 + w, fz, y, y + 0.5, shade(C.stone, 0.04), shade(C.stone, -0.18));
    face(g, 1.6 - w, 1.6, fz, y, y + 0.5, shade(C.stone, -0.04), shade(C.stone, -0.22));
  }
  for (const y of [2.05, 8.74]) box(g, 0, 0, y, 3.5, 3.5, 0.32, C.stone);
  face(g, -0.55, 0.55, fz, 0.6, 2.05, C.woodDark, edge(C.woodDark), 0.25);
  windowAt(g, C, 0, fz, 3.2, 0.8, 1.15, C.stone);
  g.beginPath();
  ellipse(g, 0, Y(fz, 6.35), 1.18, 1.18 * H);
  paint(g, C.stone, edge(C.stone));
  g.beginPath();
  ellipse(g, 0, Y(fz, 6.35), 0.98, 0.98 * H);
  paint(g, C.paper, shade(C.ink, 0.2), 0.06);
  g.strokeStyle = C.ink;
  g.lineWidth = 0.05;
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, r0 = i % 3 ? 0.78 : 0.66;
    g.moveTo(Math.sin(a) * r0, Y(fz, 6.35) - Math.cos(a) * r0 * H);
    g.lineTo(Math.sin(a) * 0.88, Y(fz, 6.35) - Math.cos(a) * 0.88 * H);
  }
  g.stroke();
  // the belfry: a shaded opening, the bell, the front posts
  box(g, 0, 0, 9.06, 2.8, 2.8, 2.0, shade(C.wall, -0.5));
  g.beginPath();
  g.moveTo(-0.32, Y(0.4, 9.45));
  g.quadraticCurveTo(-0.3, Y(0.4, 10.5), 0, Y(0.4, 10.55));
  g.quadraticCurveTo(0.3, Y(0.4, 10.5), 0.32, Y(0.4, 9.45));
  g.closePath();
  paint(g, C.accent, edge(C.accent));
  for (const px of [-1.3, 1.3]) box(g, px, 1.3, 9.06, 0.4, 0.4, 2.0, C.stone);
  box(g, 0, 0, 11.06, 3.5, 3.5, 0.3, C.stoneDark);
  cone(g, 0, 0, 11.36, 2.7, 3, C.roof, 4, Math.PI / 4);
  g.strokeStyle = C.woodDark;
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(0, Y(0, 14.3)); g.lineTo(0, Y(0, 14.9));
  g.stroke();
  ball(g, 0, Y(0, 14.95), 0.13, C.accent);
}

function cafeArt(g: Ctx, C: CampusColors) {
  box(g, 0, 0, 0, 7.4, 5.4, 0.3, C.stoneDark);
  box(g, 0, 0, 0.3, 7, 5, 3.2, C.wall);
  const fz = 2.5;
  face(g, -3.5, 3.5, fz, 0.3, 1.1, shade(C.wood, 0.1), shade(C.wood, -0.2));
  g.strokeStyle = rgba(shade(C.wood, -0.3), 0.5);
  g.lineWidth = 0.03;
  g.beginPath();
  for (let x = -3.2; x < 3.5; x += 0.3) { g.moveTo(x, Y(fz, 0.3)); g.lineTo(x, Y(fz, 1.1)); }
  g.stroke();
  windowAt(g, C, -0.8, fz, 1.35, 3.6, 1.3, C.woodDark);
  face(g, 1.7, 2.9, fz, 0.3, 2.6, C.woodDark, edge(C.woodDark), 0.08);
  face(g, 1.88, 2.72, fz, 1.75, 2.42, C.lamp, shade(C.lamp, -0.3));
  disc(g, 2.75, Y(fz, 1.4), 0.05, C.lamp);
  g.fillStyle = shade(C.pads[0], -0.1);
  g.fillRect(1.75, Y(2.8, 0.3) - 0.02, 1.1, 0.24);
  // the back slope, the chimney, then the front slope with scalloped tiles
  poly(g, [-3.8, Y(-2.75, 3.5), 3.8, Y(-2.75, 3.5), 3.8, Y(0, 4.9), -3.8, Y(0, 4.9)]);
  paint(g, shade(C.roof, 0.14), edge(C.roof));
  box(g, 2, -1, 3.8, 0.7, 0.7, 1.6, C.stoneDark);
  box(g, 2, -1, 5.4, 0.85, 0.85, 0.12, shade(C.stoneDark, 0.1));
  poly(g, [-3.8, Y(2.75, 3.5), 3.8, Y(2.75, 3.5), 3.8, Y(0, 4.9), -3.8, Y(0, 4.9)]);
  paint(g, shade(C.roof, -0.04), edge(C.roof));
  g.strokeStyle = rgba(shade(C.roof, -0.4), 0.4);
  g.lineWidth = 0.035;
  for (let row = 1; row < 6; row++) {
    const k = row / 6, y = Y(2.75 * (1 - k), 3.5 + 1.4 * k), off = row % 2 ? 0.25 : 0;
    g.beginPath();
    for (let x = -3.8 + off; x < 3.8; x += 0.5) {
      g.moveTo(x, y);
      g.arc(x + 0.25, y, 0.25, Math.PI, 0, true);
    }
    g.stroke();
  }
  g.strokeStyle = shade(C.roof, 0.28);
  g.lineWidth = 0.1;
  g.beginPath();
  g.moveTo(-3.8, Y(0, 4.9)); g.lineTo(3.8, Y(0, 4.9));
  g.stroke();
  // the striped awning, scalloped at its edge
  const n = 8, sw = 6.86 / n;
  for (let i = 0; i < n; i++) {
    const x = -3.43 + i * sw, c = i % 2 ? C.paper : C.roof;
    poly(g, [x, Y(2.5, 3.45), x + sw, Y(2.5, 3.45), x + sw, Y(3.15, 3.12), x, Y(3.15, 3.12)]);
    paint(g, c, edge(C.roof), 0.03);
    g.beginPath();
    g.moveTo(x, Y(3.15, 3.12));
    g.lineTo(x + sw, Y(3.15, 3.12));
    g.lineTo(x + sw, Y(3.15, 2.95));
    g.arc(x + sw / 2, Y(3.15, 2.95), sw / 2, 0, Math.PI);
    g.closePath();
    paint(g, shade(c, -0.08), edge(C.roof), 0.03);
  }
  box(g, -0.8, 2.8, 0.3, 4.2, 0.5, 0.9, C.wood);
  for (const [x, c] of [[-2.3, C.paper], [-1.8, C.pads[3]], [0.6, C.paper]] as const) cyl(g, x, 2.8, 1.2, 0.09, 0.14, c);
  g.beginPath();
  g.arc(-0.6, Y(2.8, 1.2), 0.32, Math.PI, 0);
  g.closePath();
  paint(g, rgba("#ffffff", 0.55), shade(C.paper, -0.3));
  disc(g, -0.6, Y(2.8, 1.32), 0.18, C.pads[1]);
  for (const x of [1.45, 3.15]) {
    cyl(g, x, 2.85, 0.3, 0.16, 0.32, C.roof, 0.2);
    leafy(g, x, Y(2.85, 0.85), 0.28, C.leaf[2], x * 10);
  }
}
function umbrellaArt(g: Ctx, C: CampusColors, color: string) {
  for (const sx of [-0.85, 0.85]) cyl(g, sx, 0, 0, 0.22, 0.45, C.wood, 0.24);
  cyl(g, 0, 0, 0, 0.07, 0.81, C.woodDark);
  cyl(g, 0, 0, 0.81, 0.55, 0.08, C.paper);
  cyl(g, 0.18, 0.05, 0.89, 0.07, 0.1, C.paper);
  cyl(g, 0, 0, 0.89, 0.05, 1.35, C.woodDark);
  cone(g, 0, 0, 2.22, 1.3, 0.55, color, 8, 0.2);
  ball(g, 0, Y(0, 2.82), 0.07, C.paper);
}

function fountainLow(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0, 3.5, 0.65, C.stoneDark, 3.35);
  const wy = Y(0, 0.65);
  g.strokeStyle = rgba(DARK, 0.18);
  g.lineWidth = 0.035;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    g.moveTo(Math.cos(a) * 2.95, wy + Math.sin(a) * 2.95);
    g.lineTo(Math.cos(a) * 3.35, wy + Math.sin(a) * 3.35);
  }
  g.stroke();
  disc(g, 0, wy, 2.95, shade(C.stoneDark, -0.28));
  g.save();
  g.beginPath();
  circle(g, 0, wy, 2.95);
  g.clip();
  const ly = Y(0, 0.46);
  const grad = g.createRadialGradient(-0.9, ly - 0.9, 0.3, 0, ly, 3);
  grad.addColorStop(0, shade(C.water, 0.22));
  grad.addColorStop(1, mix(C.water, C.sea, 0.4));
  g.beginPath();
  circle(g, 0, ly, 2.95);
  g.fillStyle = grad;
  g.fill();
  g.restore();
  g.strokeStyle = rgba("#ffffff", 0.5);
  g.lineWidth = 0.07;
  g.beginPath();
  g.arc(0, ly, 2.7, Math.PI * 1.05, Math.PI * 1.5);
  g.stroke();
}
function fountainHigh(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0.46, 0.44, 1.64, C.stone, 0.36);
  cyl(g, 0, 0, 2.1, 0.55, 0.4, C.stoneDark, 1.3);
  const wy = Y(0, 2.5);
  disc(g, 0, wy, 1.12, shade(C.stoneDark, -0.28));
  g.save();
  g.beginPath();
  circle(g, 0, wy, 1.12);
  g.clip();
  disc(g, 0, Y(0, 2.4), 1.12, shade(C.water, 0.12));
  g.restore();
  cyl(g, 0, 0, 2.4, 0.16, 0.25, C.stone, 0.12);
}

function hedgeArt(g: Ctx, C: CampusColors, w: number, d: number, v: number) {
  box(g, 0, 0, 0, w, d, 1.0, C.hedge);
  const along = w > d, len = Math.max(w, d), n = Math.max(1, Math.round(len / 2.2));
  g.strokeStyle = rgba(shade(C.hedge, -0.35), 0.5);
  g.lineWidth = 0.04;
  if (along) {
    g.beginPath();
    for (let x = -w / 2 + 0.3; x < w / 2; x += 0.55) { g.moveTo(x, Y(d / 2, 0.25)); g.arc(x + 0.12, Y(d / 2, 0.25), 0.12, Math.PI, 0); }
    g.stroke();
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5;
    leafy(g, along ? u * w : 0, Y(along ? 0 : u * d, 1.08), 0.62, C.leaf[(v + i) % C.leaf.length], v * 7 + i);
  }
  const rnd = seeded(31 + v);
  for (let i = 0; i < len * 1.4; i++) {
    const fx = along ? (rnd() - 0.5) * w : (rnd() - 0.5) * 0.7, fz = along ? (rnd() - 0.5) * 0.5 : (rnd() - 0.5) * d;
    disc(g, fx, Y(fz, 1.25 + rnd() * 0.35), 0.08, PETALS[i % PETALS.length]);
  }
}
function hubArt(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0, 1.45, 0.55, C.stoneDark, 1.38);
  disc(g, 0, Y(0, 0.55), 1.15, C.soil);
  const rnd = seeded(3);
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU, d = 0.5 + rnd() * 0.55, x = Math.cos(a) * d, y = Y(Math.sin(a) * d, 0.55);
    disc(g, x, y, 0.07, i % 3 ? C.leaf[2] : PETALS[i % PETALS.length]);
  }
}
function podiumArt(g: Ctx, C: CampusColors) {
  cyl(g, 0, 0, 0, 1.6, 0.6, C.stone, 1.5);
  g.beginPath();
  circle(g, 0, Y(0, 0.6), 1.2);
  g.strokeStyle = C.accent;
  g.lineWidth = 0.1;
  g.stroke();
  disc(g, -0.4, Y(-0.4, 0.6), 0.45, rgba("#ffffff", 0.25));
}
function scoreboardArt(g: Ctx, C: CampusColors) {
  box(g, 0, -0.2, 2.0, 11, 0.3, 5.8, C.ink);
  face(g, -5.1, 5.1, -0.05, 2.3, 7.5, C.screen, shade(C.screen, -0.3));
  for (const x of [-5.4, 5.4]) box(g, x, 0, 0, 0.4, 0.4, 7.4, C.woodDark);
  box(g, 0, -0.2, 7.8, 11.4, 0.5, 0.2, C.woodDark);
}
function lectureWallArt(g: Ctx, C: CampusColors) {
  box(g, 0, 0, 0, 12, 0.4, 7.3, C.wall);
  face(g, -5.3, 5.3, 0.2, 1.1, 7.0, C.ink);
  face(g, -5.05, 5.05, 0.2, 1.35, 6.75, C.screen, shade(C.screen, -0.3));
  box(g, 0, 0, 7.3, 12.4, 0.6, 0.2, shade(C.wall, -0.1));
}
function lecternArt(g: Ctx, C: CampusColors) {
  box(g, 0, 0, 0.5, 1, 0.6, 1.1, C.woodDark);
  poly(g, [-0.55, Y(0.35, 1.62), 0.55, Y(0.35, 1.62), 0.55, Y(-0.35, 1.8), -0.55, Y(-0.35, 1.8)]);
  paint(g, C.wood, edge(C.wood));
  poly(g, [-0.3, Y(0.25, 1.66), 0.3, Y(0.25, 1.66), 0.3, Y(-0.2, 1.77), -0.3, Y(-0.2, 1.77)]);
  paint(g, C.paper, shade(C.paper, -0.2), 0.03);
  face(g, -0.2, 0.2, 0.3, 0.9, 1.3, C.accent);
}
function tableArt(g: Ctx, C: CampusColors, i: number) {
  cyl(g, 0, 0, 0, 0.3, 0.7, C.woodDark, 0.12);
  cyl(g, 0, 0, 0.7, 1.25, 0.12, C.wood);
  const ty = Y(0, 0.82);
  g.strokeStyle = rgba(C.woodDark, 0.25);
  g.lineWidth = 0.04;
  g.beginPath();
  g.arc(0, ty, 0.8, 0.4, 2.4);
  g.stroke();
  g.save();
  g.translate(-0.3, ty + 0.2);
  g.rotate(-0.3 + i * 0.25);
  g.beginPath();
  g.rect(-0.4, -0.25, 0.8, 0.5);
  paint(g, C.paper, shade(C.paper, -0.25), 0.03);
  g.beginPath();
  g.moveTo(0, -0.25); g.lineTo(0, 0.25);
  g.stroke();
  g.restore();
  cyl(g, -0.55, -0.45, 0.82, 0.1, 0.16, C.pads[(i + 2) % 4]);
  cyl(g, 0.5, -0.3, 0.82, 0.12, 0.04, C.woodDark);
  cyl(g, 0.5, -0.3, 0.86, 0.025, 0.24, C.woodDark);
  cone(g, 0.5, -0.3, 1.02, 0.24, 0.3, C.lamp, 8);
}
function stoolArt(g: Ctx, color: string) {
  cyl(g, 0, 0, 0, 0.27, 0.46, color, 0.32);
  disc(g, -0.08, Y(-0.08, 0.46), 0.13, shade(color, 0.22));
}
function cushionArt(g: Ctx, color: string) {
  const r = 0.3;
  g.beginPath();
  rrect(g, -0.55, Y(-0.5, 0), 1.1, 1.0, r);
  g.rect(-0.55, Y(0, 0.34), 1.1, 0.34 * H);
  g.fillStyle = shade(color, -0.14);
  g.fill();
  g.beginPath();
  rrect(g, -0.55, Y(-0.5, 0), 1.1, 1.0, r);
  g.strokeStyle = edge(color);
  g.lineWidth = LW;
  g.stroke();
  g.beginPath();
  rrect(g, -0.55, Y(-0.5, 0.34), 1.1, 1.0, r);
  paint(g, shade(color, 0.06), edge(color));
  disc(g, -0.15, Y(-0.15, 0.34), 0.2, shade(color, 0.22));
  disc(g, 0, Y(0, 0.34), 0.05, shade(color, -0.2));
}
/** A gate arch, always drawn facing the camera whatever its yaw, so every sign reads. */
function gateArt(g: Ctx, C: CampusColors, locked: boolean) {
  const post = locked ? "#d3d8e0" : C.stone, cap = locked ? "#e6e9ee" : shade(C.stone, 0.1), beam = locked ? "#98a1b3" : C.roof;
  for (const lx of [-2.3, 2.3]) {
    box(g, lx, 0, 0, 0.7, 0.7, 4.15, post);
    face(g, lx - 0.25, lx + 0.25, 0.35, 0.3, 0.6, shade(post, -0.08));
    box(g, lx, 0, 4.15, 0.9, 0.9, 0.3, cap);
  }
  box(g, 0, 0, 4.45, 5.8, 0.9, 0.7, beam);
  face(g, -2.7, 2.7, 0.45, 4.95, 5.05, shade(beam, 0.2), shade(beam, 0.05));
}
/** A soft round pool of lamplight on the ground. */
function pool(g: Ctx, color: string) {
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 2.6);
  grad.addColorStop(0, rgba(color, 0.5));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(-2.6, -2.6, 5.2, 5.2);
}

// ---- the parts each prop draws with ---------------------------------------------------------------------------------

const P = {
  trunk: part("trunk", -0.4, -1.5, 0.4, 0.25, trunkArt, 1.4),
  crown: (color: string, v: number) => part(`crown|${color}|${v}`, -1.75, -3.85, 1.75, -0.3, (g) => crownArt(g, color, v), 1.4),
  bush: (color: string, v: number) => part(`bush|${color}|${v}`, -1.2, -1.45, 1.2, 0.55, (g) => bushArt(g, color, v)),
  rock: (color: string, v: number) => part(`rock|${color}|${v}`, -1.2, -1.05, 1.2, 0.85, (g) => rockArt(g, color, v)),
  bench: (q: number) => part(`bench|${q}`, -1.3, -1.25, 1.3, 0.9, (g, C) => benchArt(g, C, (q / 32) * TAU)),
  lamp: part("lamp", -0.45, -3.15, 0.45, 0.3, lampArt),
  planter: part("planter", -0.85, -2.0, 0.85, 0.6, planterArt),
  shelf: part("shelf", -2.0, -3.35, 2.0, 0.65, shelfArt),
  pole: part("pole", -0.3, -3.1, 0.3, 0.2, poleArt),
  notice: part("notice", -2.05, -3.0, 2.05, 0.4, noticeArt),
  pinBoard: part("pinBoard", -1.85, -2.5, 2.6, 1.25, pinBoardArt),
  signpost: part("signpost", -1.6, -2.6, 1.6, 0.4, signpostArt),
  cart: part("cart", -1.6, -1.4, 1.2, 0.95, cartArt),
  balloon: (color: string) => part(`balloon|${color}`, -0.4, -0.45, 0.4, 0.55, (g) => balloonArt(g, color)),
  library: part("library", -5.5, -9.75, 5.5, 5.3, libraryArt),
  clock: part("clock", -2.3, -13.95, 2.3, 2.2, clockArt),
  cafe: part("cafe", -4.0, -5.9, 4.0, 3.25, cafeArt),
  umbrella: (color: string) => part(`umbrella|${color}`, -1.45, -2.95, 1.45, 0.4, (g, C) => umbrellaArt(g, C, resolve(C, color))),
  fountainLow: part("fountainLow", -3.7, -4.2, 3.7, 3.7, fountainLow),
  fountainHigh: part("fountainHigh", -1.45, -3.3, 1.45, 0.5, fountainHigh),
  furniture: (piece: string, q: number) => part(`furniture|${piece}|${q}`, -1.6, -2.2, 1.6, 1.1, (g) => furnitureArt(g, piece, (q / 32) * TAU)),
  hedge: (w: number, d: number, v: number) => part(`hedge|${w}|${d}|${v}`, -w / 2 - 0.75, -d / 2 - 1.9, w / 2 + 0.75, d / 2 + 0.2, (g, C) => hedgeArt(g, C, w, d, v)),
  hub: part("hub", -1.55, -1.8, 1.55, 1.55, hubArt),
  podium: part("podium", -1.7, -2.25, 1.7, 1.7, podiumArt),
  scoreboard: part("scoreboard", -5.9, -6.8, 5.9, 0.4, scoreboardArt),
  lectureWall: part("lectureWall", -6.4, -6.5, 6.4, 0.4, lectureWallArt),
  lectern: part("lectern", -0.7, -1.9, 0.7, 0.45, lecternArt),
  table: (i: number) => part(`table|${i}`, -1.35, -1.95, 1.35, 1.35, (g, C) => tableArt(g, C, i)),
  stool: (color: string) => part(`stool|${color}`, -0.4, -0.75, 0.4, 0.4, (g, C) => stoolArt(g, resolve(C, color))),
  cushion: (color: string) => part(`cushion|${color}`, -0.62, -0.85, 0.62, 0.58, (g, C) => cushionArt(g, resolve(C, color))),
  gate: (locked: boolean) => part(`gate|${locked}`, -3.05, -5.2, 3.05, 0.6, (g, C) => gateArt(g, C, locked)),
};

// ---- what the props imply, worked out once per props array ------------------------------------------------------

/** Something that stands: its parts are blitted at (x, z), the view sorts it by `key`. Bounds are in units around (x, z). */
interface Thing {
  x: number;
  z: number;
  key: number;
  sc: number;
  l: number; t: number; r: number; b: number;
  /** Fades while the viewer walks behind it. */
  tall: boolean;
  parts: Part[];
  anim?: (f: FlatFrame) => void;
}
function thing(x: number, z: number, key: number, parts: Part[], o: { sc?: number; tall?: boolean; anim?: (f: FlatFrame) => void } = {}): Thing {
  const sc = o.sc ?? 1;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const p of parts) { l = Math.min(l, p.l * sc); t = Math.min(t, p.t * sc); r = Math.max(r, p.r * sc); b = Math.max(b, p.b * sc); }
  return { x, z, key, sc, l, t, r, b, tall: !!o.tall, parts, anim: o.anim };
}

interface Derived {
  things: Thing[];
  /** Bunting spans as ax, az, ay, bx, bz, by (world, with the height the strings hang from). */
  spans: number[];
  homes: Pt[];
  /** Where lights glow: x, z, the height of the light and the glow's size. */
  glows: { x: number; z: number; y: number; s: number }[];
  /** Lecture chairs stand where the cushions were. */
  chairs: Pt[];
  chimney: Pt | null;
}
const derivedCache = new WeakMap<FlatProp[], Derived>();
function derive(props: FlatProp[], area: AreaId): Derived {
  let d = derivedCache.get(props);
  if (d) return d;
  const things: Thing[] = [];
  let chimney: Pt | null = null;
  for (const p of props) {
    if (p.kind === "walk") continue;
    const v = Math.floor(hash(p.x, p.z) * 3);
    switch (p.kind) {
      case "tree": {
        const s = p.r / 0.55, crown = P.crown(p.color, v);
        crown.sway = 0.045;
        things.push(thing(p.x, p.z, p.z, [P.trunk, crown], { sc: s, tall: true }));
        break;
      }
      case "bush": things.push(thing(p.x, p.z, p.z, [P.bush(p.color, v)], { sc: p.r })); break;
      case "rock": things.push(thing(p.x, p.z, p.z, [P.rock(p.color, v)], { sc: p.r })); break;
      case "bench": things.push(thing(p.x, p.z, p.z, [P.bench((Math.round((p.yaw / TAU) * 32) % 32 + 32) % 32)])); break;
      case "lamp": things.push(thing(p.x, p.z, p.z, [P.lamp])); break;
      case "planter": things.push(thing(p.x, p.z, p.z, [P.planter])); break;
      case "shelf": things.push(thing(p.x, p.z, p.z + 0.4, [P.shelf])); break;
      case "pole":
      case "post": things.push(thing(p.x, p.z, p.z, [P.pole])); break;
      case "signpost": things.push(thing(p.x, p.z, p.z, [P.signpost])); break;
      case "notice": {
        const { x, z } = p;
        things.push(thing(x, z, z + 0.1, [P.notice], { anim: (f) => noticeText(f, x, z) }));
        break;
      }
      case "pinboard": things.push(thing(p.x, p.z, p.z + 0.1, [P.pinBoard])); break;
      case "library": things.push(thing(p.x, p.z, p.z + 3.8, [P.library], { tall: true })); break;
      case "clock": {
        const { x, z } = p;
        things.push(thing(x, z, z + 2, [P.clock], { tall: true, anim: (f) => clockHands(f, x, z + 1.62, 6.35) }));
        break;
      }
      case "cafe": {
        things.push(thing(p.x, p.z, p.z + 2.7, [P.cafe], { tall: true }));
        chimney = { x: p.x + 2, z: p.z - 1 };
        // the terrace tables stand where the 3D café puts them (and collides them), turned with it
        ([[-2.4, 5.4, 1], [1.6, 5.8, 2]] as const).forEach(([lx, lz, c]) => {
          const q = turn(lx, lz, p.yaw);
          things.push(thing(p.x + q.x, p.z + q.z, p.z + q.z, [P.umbrella(`pad${c}`)]));
        });
        break;
      }
      case "fountain": {
        const { x, z } = p;
        const low = { ...P.fountainLow, after: (f: FlatFrame) => ripples(f, x, z) };
        things.push(thing(x, z, z, [low, P.fountainHigh], { anim: (f) => jets(f, x, z) }));
        break;
      }
      case "furniture": {
        if (p.piece === "rug") break;
        const q = (Math.round((p.yaw / TAU) * 32) % 32 + 32) % 32;
        // a chair seen from behind covers whoever sits on it, so it sorts just in front of its seat
        const key = p.piece === "chair-padded" ? p.z + (Math.cos(p.yaw) < 0 ? 0.1 : -0.05) : p.z;
        things.push(thing(p.x, p.z, key, [P.furniture(p.piece, q)]));
        break;
      }
      case "balloons": {
        const { x, z } = p;
        things.push(thing(x, z, z + 0.55, [P.cart], { anim: (f) => balloons(f, x, z) }));
        things[things.length - 1].t = -6.5;
        break;
      }
      default: break;
    }
  }
  if (area === "zone") zoneThings(things);

  const ring = (pts: Pt[], cx: number, cz: number, y: number) => {
    pts.sort((a, b) => Math.atan2(a.x - cx, a.z - cz) - Math.atan2(b.x - cx, b.z - cz));
    const out: number[] = [];
    if (pts.length > 2) pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length]; out.push(q.x, q.z, y, n.x, n.z, y); });
    return out;
  };
  const lamps = props.filter((p) => p.kind === "lamp");
  const ringLamps = lamps.filter((p) => Math.abs(Math.hypot(p.x, p.z) - 14.6) < 1);
  const poles = props.filter((p) => p.kind === "pole");
  const spans = area === "plaza" ? ring(ringLamps.map((p) => ({ x: p.x, z: p.z })), 0, 0, 3.25) : ring(poles.map((p) => ({ x: p.x, z: p.z })), ARENA.x, ARENA.z, 3.45);
  let homes = props.filter((p) => p.kind === "bed").map((p) => ({ x: p.x, z: p.z }));
  if (homes.length < 3) homes = props.filter((p) => p.kind === "planter").map((p) => ({ x: p.x, z: p.z }));
  if (homes.length < 3) homes = [{ x: STUDY.x - 10, z: STUDY.z + 6 }, { x: ZX - 6, z: 18 }, { x: ZX + 6, z: 18 }];
  const step = Math.max(1, Math.floor(homes.length / 6));
  const glows = lamps.map((p) => ({ x: p.x, z: p.z, y: 3.15, s: 2.4 }));
  const chairs: Pt[] = [];
  for (const p of props) {
    if (p.kind !== "furniture") continue;
    if (p.piece === "floor-lamp") glows.push({ x: p.x, z: p.z, y: 1.62, s: 2.2 });
    if (p.piece === "chair-padded") chairs.push({ x: p.x, z: p.z });
  }
  d = { things, spans, homes: homes.filter((_, i) => i % step === 0).slice(0, 6), glows, chairs, chimney };
  derivedCache.set(props, d);
  return d;
}

/** The zone's fixed furniture, from the layout the 3D world builds (hedges, hub, arena, lecture hall, study corner). */
function zoneThings(out: Thing[]) {
  // hedges in chunks, so each piece sorts with the people beside it
  const runs: [number, number, number, number][] = [[ZX, -24.2, 60, 0.8], [ZX - 30.2, 0, 0.8, 49], [ZX + 30.2, 0, 0.8, 49], [ZX - 16.8, 24.2, 26.4, 0.8], [ZX + 16.8, 24.2, 26.4, 0.8]];
  runs.forEach(([x, z, w, d], ri) => {
    const along = w > d, len = along ? w : d, n = Math.round(len / 4.2), seg = len / n;
    for (let i = 0; i < n; i++) {
      const u = -len / 2 + seg * (i + 0.5), cx = along ? x + u : x, cz = along ? z : z + u;
      const cw = along ? seg : w, cd = along ? d : seg;
      out.push(thing(cx, cz, cz + cd / 2, [P.hedge(Math.round(cw * 100) / 100, Math.round(cd * 100) / 100, (ri + i) % 3)]));
    }
  });
  out.push(thing(ZX, 2.5, 2.49, [P.hub]));
  out.push(thing(ARENA.x, ARENA.z, ARENA.z, [P.podium]));
  out.push(thing(ARENA.x, ARENA.z - 11.5, ARENA.z - 11.3, [P.scoreboard], { anim: scoreboard }));
  out.push(thing(LECTURE.x, LECTURE.z - 11.6, LECTURE.z - 11.4, [P.lectureWall], { anim: lectureScreen }));
  out.push(thing(LECTURE.x - 4.5, LECTURE.z - 8, LECTURE.z - 7.7, [P.lectern]));
  TABLES.forEach((t, ti) => {
    out.push(thing(t.x, t.z, t.z, [P.table(ti)]));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4, sx = t.x + Math.sin(a) * 1.9, sz = t.z + Math.cos(a) * 1.9;
      // a hair behind its seat, so whoever sits on it is drawn over it
      out.push(thing(sx, sz, sz - 0.05, [P.stool(`pad${(ti + k) % 4}`)]));
    }
  });
}

/** A colour named by key ("pad2", "roof", "accent") resolves against the palette when the sprite is painted. */
function resolve(C: CampusColors, c: string): string {
  if (c.startsWith("pad")) return C.pads[Number(c.slice(3)) % 4];
  const v = (C as unknown as Record<string, unknown>)[c];
  return typeof v === "string" ? v : c;
}

/** The state gate standing at a gate prop, for its label and lock. */
function gateAt(gates: FlatGate[], x: number, z: number) {
  return gates.find((g) => Math.abs(g.x - x) < 0.6 && Math.abs(g.z - z) < 0.6) ?? null;
}
/** Builds (and keeps) a gate's arch with its sign; every gate faces the camera and sorts by its base. */
const gateCache = new Map<string, Thing>();
function gateThing(x: number, z: number, g: FlatGate | null): Thing {
  const locked = !!g?.locked;
  const id = `${x}|${z}|${locked}|${g?.label ?? ""}|${g?.sub ?? ""}`;
  let th = gateCache.get(id);
  if (th) return th;
  if (gateCache.size > 32) gateCache.clear();
  const at = { x, z, locked };
  th = thing(x, z, z, [{ ...P.gate(locked), after: (f: FlatFrame) => gatePortal(f, at) }], { anim: g ? (f) => gateSign(f, g, x, z) : undefined });
  th.t = -9.5;
  gateCache.set(id, th);
  return th;
}

// ---- the ground canvas ------------------------------------------------------------------------------------------

/** The flat ground only, painted once: sea, island, lawn, paving, paths, deck, rug, water, flower beds seen from above, and the contact shadows of every standing thing. `ppu` is clamped so the canvas stays within 4096 px. */
export function paintGround(area: AreaId, props: FlatProp[], colors: CampusColors, ppu: number): FlatGround {
  const C = colors;
  const cx = area === "plaza" ? 0 : ZX;
  const x0 = cx - EXT, z0 = -EXT;
  const p = Math.min(ppu, MAX_PX / (EXT * 2));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(EXT * 2 * p);
  const g = canvas.getContext("2d") as Ctx;
  g.setTransform(p, 0, 0, p, -x0 * p, -z0 * p);
  g.lineJoin = "round";
  g.lineCap = "round";
  const rnd = seeded(area === "plaza" ? 7 : 11);

  island(g, C, cx, rnd);
  const walks = () => streets(g, C, props, rnd);
  if (area === "plaza") {
    walks();
    plazaGround(g, C, p);
  } else {
    zoneGround(g, C, p, rnd, !props.some((q) => q.kind === "walk"));
    walks();
  }
  for (const q of props) {
    if (q.kind === "bed") bed(g, C, q.x, q.z, q.r);
    else if (q.kind === "pond") pondBase(g, C, q.x, q.z, q.r);
    else if (q.kind === "furniture" && q.piece === "rug") rug(g, q.x, q.z, q.yaw);
  }
  // one wide shadow cast down-right, then a tight contact shadow right under each base
  soft(g, p, C, 0.2, 0.5, 0, 0, () => { for (const q of props) castShadow(g, q); if (area === "zone") zoneShadows(g, false); });
  soft(g, p, C, 0.26, 0.14, 0, 0, () => { for (const q of props) contactShadow(g, q); if (area === "zone") zoneShadows(g, true); });
  tufts(g, C, props);
  return { canvas, x0, z0, ppu: p };
}

/** Fills a blurred shadow of `path` without its shape: the shape is drawn off-canvas and only its shadow lands. */
function soft(g: Ctx, ppu: number, C: CampusColors, alpha: number, blur: number, dx: number, dz: number, path: () => void) {
  g.save();
  g.shadowColor = rgba(C.ink, alpha);
  g.shadowBlur = blur * ppu;
  g.shadowOffsetX = (OFF + dx) * ppu;
  g.shadowOffsetY = dz * ppu;
  g.translate(-OFF, 0);
  g.beginPath();
  path();
  g.fillStyle = "#000";
  g.fill();
  g.restore();
}
/** A footprint swept from its base towards (dx, dz), the shadow a block of some height casts down-right. */
function sweep(g: Ctx, x: number, z: number, w: number, d: number, dx: number, dz: number, yaw = 0) {
  for (let k = 0; k <= 6; k++) rectPoly(g, x + (dx * k) / 6, z + (dz * k) / 6, w, d, yaw);
}
/** A thin post's shadow: a slanted bar from its foot, with a blob where its head falls. */
function postShadow(g: Ctx, x: number, z: number, len: number, w: number, head: number) {
  const dx = len * 0.82, dz = len * 0.55, n = Math.hypot(dx, dz), ox = (-dz / n) * w, oz = (dx / n) * w;
  g.moveTo(x - ox, z - oz);
  g.lineTo(x + dx - ox, z + dz - oz);
  g.lineTo(x + dx + ox, z + dz + oz);
  g.lineTo(x + ox, z + oz);
  g.closePath();
  if (head) circle(g, x + dx, z + dz, head);
}
function castShadow(g: Ctx, p: FlatProp) {
  switch (p.kind) {
    case "tree": { const s = p.r / 0.55; ellipse(g, p.x + 0.8 * s, p.z + 0.5 * s, 1.3 * s, 0.85 * s); break; }
    case "bush": ellipse(g, p.x + 0.25 * p.r, p.z + 0.25 * p.r, 1.05 * p.r, 0.8 * p.r); break;
    case "rock": ellipse(g, p.x + 0.2 * p.r, p.z + 0.15 * p.r, p.r, 0.7 * p.r); break;
    case "bench": sweep(g, p.x, p.z, 1.9, 0.6, 0.35, 0.25, p.yaw); break;
    case "lamp": postShadow(g, p.x, p.z, 1.6, 0.06, 0.3); break;
    case "pole":
    case "post": postShadow(g, p.x, p.z, 1.8, 0.05, 0.2); break;
    case "planter": ellipse(g, p.x + 0.35, p.z + 0.3, 0.75, 0.6); break;
    case "shelf": sweep(g, p.x, p.z, 3.6, 0.8, 0.8, 0.5); break;
    case "notice": sweep(g, p.x, p.z, 3.6, 0.3, 0.9, 0.6); break;
    case "library": sweep(g, p.x, p.z, 10.4, 7.6, 1.6, 0.9); break;
    case "clock": sweep(g, p.x, p.z, 4, 4, 3.0, 1.7); break;
    case "cafe": {
      sweep(g, p.x, p.z, 7.4, 5.4, 1.2, 0.7);
      for (const [lx, lz] of [[-2.4, 5.4], [1.6, 5.8]]) { const q = turn(lx, lz, p.yaw); ellipse(g, p.x + q.x + 0.7, p.z + q.z + 0.5, 1.3, 1.1); }
      break;
    }
    case "fountain": circle(g, p.x + 0.35, p.z + 0.3, 3.55); break;
    case "gate": for (const lx of [-2.3, 2.3]) sweep(g, p.x + lx, p.z, 0.7, 0.7, 1.9, 1.2); rectPoly(g, p.x + 2.4, p.z + 1.6, 5.8, 0.9, 0); break;
    case "signpost": postShadow(g, p.x, p.z, 1.9, 0.08, 0.55); break;
    case "furniture": {
      const f = FURNITURE[p.piece];
      if (!f) break;
      if (p.piece === "floor-lamp") postShadow(g, p.x, p.z, 0.9, 0.04, 0.35);
      else sweep(g, p.x, p.z, f.w, f.d, 0.25 + f.h * 0.5, 0.18 + f.h * 0.32, p.yaw);
      break;
    }
    case "balloons": sweep(g, p.x, p.z, 1.9, 1.2, 0.4, 0.3); for (let i = 0; i < 5; i++) circle(g, p.x + 2.2 + Math.cos(i) * 0.5, p.z + 1.4 + Math.sin(i) * 0.4, 0.28); break;
    default: break;
  }
}
function contactShadow(g: Ctx, p: FlatProp) {
  switch (p.kind) {
    case "tree": { const s = p.r / 0.55; ellipse(g, p.x + 0.05, p.z + 0.04, 0.36 * s, 0.22 * s); break; }
    case "bush": ellipse(g, p.x, p.z + 0.1 * p.r, 0.95 * p.r, 0.6 * p.r); break;
    case "rock": ellipse(g, p.x, p.z + 0.05, 0.95 * p.r, 0.62 * p.r); break;
    case "bench": rectPoly(g, p.x, p.z, 1.95, 0.6, p.yaw); break;
    case "lamp": ellipse(g, p.x, p.z, 0.22, 0.15); break;
    case "pole":
    case "post": ellipse(g, p.x, p.z, 0.16, 0.1); break;
    case "planter": ellipse(g, p.x, p.z + 0.05, 0.5, 0.35); break;
    case "shelf": g.rect(p.x - 1.85, p.z - 0.4, 3.7, 0.85); break;
    case "notice": for (const lx of [-1.5, 1.5]) ellipse(g, p.x + lx, p.z, 0.18, 0.12); break;
    case "library": g.rect(p.x - 5.3, p.z - 3.85, 10.6, 7.8); g.rect(p.x - 2.25, p.z + 3.8, 4.5, 1.35); break;
    case "clock": g.rect(p.x - 2.05, p.z - 2.05, 4.1, 4.1); break;
    case "cafe": {
      g.rect(p.x - 3.75, p.z - 2.75, 7.5, 5.5);
      for (const [lx, lz] of [[-2.4, 5.4], [1.6, 5.8]]) { const q = turn(lx, lz, p.yaw); ellipse(g, p.x + q.x, p.z + q.z, 1.2, 0.45); }
      break;
    }
    case "fountain": circle(g, p.x, p.z + 0.05, 3.55); break;
    case "balloons": g.rect(p.x - 0.95, p.z - 0.55, 1.9, 1.15); break;
    case "gate": for (const lx of [-2.3, 2.3]) g.rect(p.x + lx - 0.38, p.z - 0.38, 0.76, 0.76); break;
    case "signpost": ellipse(g, p.x, p.z, 0.36, 0.24); break;
    case "furniture": {
      const f = FURNITURE[p.piece];
      if (f) rectPoly(g, p.x, p.z, f.w * 0.95, f.d * 0.95, p.yaw);
      break;
    }
    default: break;
  }
}
function zoneShadows(g: Ctx, contact: boolean) {
  const hedges: [number, number, number, number][] = [[ZX, -24.2, 60, 0.8], [ZX - 30.2, 0, 0.8, 49], [ZX + 30.2, 0, 0.8, 49], [ZX - 16.8, 24.2, 26.4, 0.8], [ZX + 16.8, 24.2, 26.4, 0.8]];
  for (const [x, z, w, d] of hedges) {
    if (contact) g.rect(x - w / 2 - 0.05, z - d / 2 - 0.05, w + 0.1, d + 0.1);
    else sweep(g, x, z, w, d, 0.5, 0.35);
  }
  if (contact) {
    circle(g, ZX, 2.5, 1.5);
    circle(g, ARENA.x, ARENA.z, 1.65);
    for (const sx of [-5.4, 5.4]) g.rect(ARENA.x + sx - 0.22, ARENA.z - 11.72, 0.44, 0.44);
    g.rect(LECTURE.x - 6.05, LECTURE.z - 11.82, 12.1, 0.44);
    g.rect(LECTURE.x - 5.05, LECTURE.z - 8.32, 1.1, 0.64);
    TABLES.forEach((t) => {
      ellipse(g, t.x, t.z, 0.4, 0.3);
      for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4; ellipse(g, t.x + Math.sin(a) * 1.9, t.z + Math.cos(a) * 1.9, 0.3, 0.22); }
    });
    return;
  }
  ellipse(g, ZX + 0.4, 2.8, 1.6, 1.4);
  circle(g, ARENA.x + 0.3, ARENA.z + 0.25, 1.65);
  for (const sx of [-5.4, 5.4]) postShadow(g, ARENA.x + sx, ARENA.z - 11.5, 3.5, 0.2, 0);
  sweep(g, ARENA.x + 2.6, ARENA.z - 11.5 + 1.7, 11, 0.3, 0.4, 0.3);
  sweep(g, LECTURE.x, LECTURE.z - 11.6, 12, 0.4, 3.0, 2.0);
  sweep(g, LECTURE.x - 4.5, LECTURE.z - 8, 1, 0.6, 0.5, 0.35);
  TABLES.forEach((t) => {
    ellipse(g, t.x + 0.45, t.z + 0.35, 1.3, 1.15);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4; ellipse(g, t.x + Math.sin(a) * 1.9 + 0.2, t.z + Math.cos(a) * 1.9 + 0.15, 0.34, 0.3); }
  });
}
/** Grass tufts and a pebble or two round the foot of trees and rocks. */
function tufts(g: Ctx, C: CampusColors, props: FlatProp[]) {
  const blades = [shade(C.grassAlt, -0.18), shade(C.leaf[2] ?? C.grass, -0.05)];
  g.lineWidth = 0.06;
  blades.forEach((b, bi) => {
    g.strokeStyle = b;
    g.beginPath();
    for (const p of props) {
      if (p.kind !== "tree" && p.kind !== "rock") continue;
      const rnd = seeded(Math.floor(hash(p.x + bi, p.z) * 1e6));
      const n = p.kind === "tree" ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, d = (p.kind === "tree" ? 0.45 : p.r) + rnd() * 0.35;
        const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d * 0.6 + 0.15;
        g.moveTo(x - 0.12, z - 0.16); g.lineTo(x, z); g.lineTo(x + 0.02, z - 0.24); g.moveTo(x, z); g.lineTo(x + 0.13, z - 0.15);
      }
    }
    g.stroke();
  });
}

function island(g: Ctx, C: CampusColors, cx: number, rnd: () => number) {
  const R = ISLAND;
  g.fillStyle = C.sea;
  g.fillRect(cx - EXT, -EXT, EXT * 2, EXT * 2);
  const shallow = g.createRadialGradient(cx, 1.6, R - 1, cx, 1.6, R + 4);
  shallow.addColorStop(0, rgba(shade(C.sea, 0.4), 0.9));
  shallow.addColorStop(1, rgba(C.sea, 0));
  g.fillStyle = shallow;
  g.beginPath();
  circle(g, cx, 1.6, R + 4);
  g.fill();
  g.strokeStyle = rgba("#ffffff", 0.65);
  g.lineWidth = 1;
  g.beginPath();
  circle(g, cx, 1.7, R + 0.5);
  g.stroke();
  // the earth face on the south side: the island's thickness seen in three-quarter view
  disc(g, cx, 1.7, R, C.soilDark);
  disc(g, cx, 1.0, R, C.soil);
  g.strokeStyle = rgba(C.soilDark, 0.5);
  g.lineWidth = 0.12;
  g.beginPath();
  g.arc(cx, 0.45, R, 0.15, Math.PI - 0.15);
  g.stroke();
  disc(g, cx, 0, R, C.grass);
  g.save();
  g.beginPath();
  circle(g, cx, 0, R);
  g.clip();
  const light = shade(C.grass, 0.1), deep = shade(C.grassAlt, -0.08);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R, r = 3 + rnd() * 8;
    const x = cx + Math.cos(a) * d, z = Math.sin(a) * d;
    const grad = g.createRadialGradient(x, z, 0, x, z, r);
    const tone = i % 2 ? light : deep;
    grad.addColorStop(0, rgba(tone, 0.55));
    grad.addColorStop(1, rgba(tone, 0));
    g.fillStyle = grad;
    g.fillRect(x - r, z - r, r * 2, r * 2);
  }
  const blades = [shade(C.grassAlt, -0.14), shade(C.grass, -0.08), shade(C.grass, 0.16)];
  g.lineWidth = 0.06;
  blades.forEach((b) => {
    g.strokeStyle = b;
    g.beginPath();
    for (let i = 0; i < 420; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * (R - 1);
      const x = cx + Math.cos(a) * d, z = Math.sin(a) * d;
      g.moveTo(x - 0.12, z - 0.18);
      g.lineTo(x, z);
      g.lineTo(x + 0.1, z - 0.22);
    }
    g.stroke();
  });
  ["#ffffff", "#f7e27a"].forEach((col) => {
    g.fillStyle = col;
    g.beginPath();
    for (let i = 0; i < 70; i++) {
      const a = rnd() * TAU, d = 18 + rnd() * (R - 20);
      circle(g, cx + Math.cos(a) * d, Math.sin(a) * d, 0.08);
    }
    g.fill();
  });
  g.restore();
  g.strokeStyle = shade(C.grass, -0.14);
  g.lineWidth = 0.3;
  g.beginPath();
  circle(g, cx, 0, R - 0.15);
  g.stroke();
}

/** A flagstone path between two corners, slabs staggered along its long side. */
function flags(g: Ctx, C: CampusColors, ax: number, az: number, bx: number, bz: number, rnd: () => number) {
  g.strokeStyle = rgba(C.ink, 0.06);
  g.lineWidth = 0.5;
  g.beginPath();
  rrect(g, ax, az, bx - ax, bz - az, 0.3);
  g.stroke();
  flagFill(g, C, ax, az, bx, bz, rnd);
  g.strokeStyle = shade(C.path, -0.14);
  g.lineWidth = 0.12;
  g.beginPath();
  rrect(g, ax, az, bx - ax, bz - az, 0.3);
  g.stroke();
}
/** The flagstone surface alone: base, darker slabs and joints, no kerb. */
function flagFill(g: Ctx, C: CampusColors, ax: number, az: number, bx: number, bz: number, rnd: () => number) {
  const w = bx - ax, d = bz - az, along = w > d;
  g.fillStyle = C.path;
  g.fillRect(ax, az, w, d);
  const long = along ? w : d, short = along ? d : w;
  g.fillStyle = shade(C.path, -0.04);
  g.beginPath();
  for (let s = 0; s < long; s += 1.6) {
    for (let c = 0; c < 2; c++) {
      if (rnd() > 0.35) continue;
      const o = s + (c ? 0.8 : 0);
      const u0 = Math.max(0, o), u1 = Math.min(long, o + 1.6), v0 = (c * short) / 2;
      if (along) g.rect(ax + u0, az + v0, u1 - u0, short / 2);
      else g.rect(ax + v0, az + u0, short / 2, u1 - u0);
    }
  }
  g.fill();
  g.strokeStyle = rgba(C.stoneDark, 0.75);
  g.lineWidth = 0.07;
  g.beginPath();
  if (along) { g.moveTo(ax, az + d / 2); g.lineTo(bx, az + d / 2); } else { g.moveTo(ax + w / 2, az); g.lineTo(ax + w / 2, bz); }
  for (let s = 0; s < long; s += 0.8) {
    const side = Math.round(s / 0.8) % 2;
    if (along) { g.moveTo(ax + s, az + (side * d) / 2); g.lineTo(ax + s, az + (side * d) / 2 + d / 2); }
    else { g.moveTo(ax + (side * w) / 2, az + s); g.lineTo(ax + (side * w) / 2 + w / 2, az + s); }
  }
  g.stroke();
}

/**
 * The street network from `walk` props. Straight walks are laid in passes (halo, kerb, surface, junctions), each
 * stretched by half its width at both ends, so corners, T and + junctions close without seams or doubled kerbs.
 */
function streets(g: Ctx, C: CampusColors, props: FlatProp[], rnd: () => number) {
  type R = { x0: number; z0: number; x1: number; z1: number; h: boolean };
  const rects: R[] = [];
  for (const q of props) {
    if (q.kind !== "walk") continue;
    const h = Math.abs(q.z1 - q.z0) < 0.01, v = Math.abs(q.x1 - q.x0) < 0.01, e = q.w / 2;
    if (!h && !v) {
      walk(g, C, q.x0, q.z0, q.x1, q.z1, q.w, rnd);
      continue;
    }
    rects.push({ x0: Math.min(q.x0, q.x1) - e, z0: Math.min(q.z0, q.z1) - e, x1: Math.max(q.x0, q.x1) + e, z1: Math.max(q.z0, q.z1) + e, h: h && !v });
  }
  if (!rects.length) return;
  g.strokeStyle = rgba(C.ink, 0.06);
  g.lineWidth = 0.5;
  g.beginPath();
  for (const r of rects) rrect(g, r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0, 0.3);
  g.stroke();
  g.fillStyle = shade(C.path, -0.14);
  g.beginPath();
  for (const r of rects) rrect(g, r.x0 - 0.08, r.z0 - 0.08, r.x1 - r.x0 + 0.16, r.z1 - r.z0 + 0.16, 0.34);
  g.fill();
  for (const r of rects) flagFill(g, C, r.x0, r.z0, r.x1, r.z1, rnd);
  // where two walks overlap, one plain square of slabs replaces both patterns
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1), z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1);
    if (x1 - x0 < 0.2 || z1 - z0 < 0.2 || a.h === b.h) continue;
    g.fillStyle = C.path;
    g.fillRect(x0, z0, x1 - x0, z1 - z0);
    g.strokeStyle = rgba(C.stoneDark, 0.75);
    g.lineWidth = 0.07;
    g.beginPath();
    const n = Math.max(2, Math.round((x1 - x0) / 0.85)), m = Math.max(2, Math.round((z1 - z0) / 0.85));
    for (let k = 1; k < n; k++) { g.moveTo(x0 + ((x1 - x0) * k) / n, z0); g.lineTo(x0 + ((x1 - x0) * k) / n, z1); }
    for (let k = 1; k < m; k++) { g.moveTo(x0, z0 + ((z1 - z0) * k) / m); g.lineTo(x1, z0 + ((z1 - z0) * k) / m); }
    g.stroke();
  }
}

/** A flagstone walk from (x0, z0) to (x1, z1), `w` wide, turned along its direction. */
function walk(g: Ctx, C: CampusColors, x0: number, z0: number, x1: number, z1: number, w: number, rnd: () => number) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.1) return;
  g.save();
  g.translate(x0, z0);
  g.rotate(Math.atan2(z1 - z0, x1 - x0));
  flags(g, C, 0, -w / 2, len, w / 2, rnd);
  g.restore();
}
/** A cobbled disc: brick-like courses round the centre. */
function cobbles(g: Ctx, C: CampusColors, x: number, z: number, r0: number, r1: number, step: number) {
  g.beginPath();
  circle(g, x, z, r1);
  g.fillStyle = mix(C.stone, C.path, 0.45);
  g.fill();
  g.strokeStyle = rgba(mix(C.stone, C.stoneDark, 0.6), 0.85);
  g.lineWidth = 0.06;
  g.beginPath();
  let ring = 0;
  for (let r = r0; r < r1; r += step, ring++) {
    circle(g, x, z, r);
    const n = Math.max(6, Math.round((TAU * r) / 1.3));
    for (let i = 0; i < n; i++) {
      const a = ((i + (ring % 2) * 0.5) / n) * TAU;
      g.moveTo(x + Math.cos(a) * r, z + Math.sin(a) * r);
      g.lineTo(x + Math.cos(a) * Math.min(r1, r + step), z + Math.sin(a) * Math.min(r1, r + step));
    }
  }
  g.stroke();
}

function plazaGround(g: Ctx, C: CampusColors, ppu: number) {
  soft(g, ppu, C, 0.16, 0.3, 0.15, 0.25, () => circle(g, 0, 0.13, 16.4));
  // the paving is a low step: its kerb shows on the south side
  disc(g, 0, 0.13, 16.4, shade(C.stoneDark, -0.12));
  disc(g, 0, 0, 16.4, C.stoneDark);
  cobbles(g, C, 0, 0, 3.6, 16, 1.1);
  g.strokeStyle = C.stoneDark;
  g.lineWidth = 0.7;
  g.beginPath();
  circle(g, 0, 0, 6.95);
  g.stroke();
  g.fillStyle = C.stoneDark;
  g.beginPath();
  for (let i = 0; i < 12; i++) rectPoly(g, Math.sin((i / 12) * TAU) * 11.4, Math.cos((i / 12) * TAU) * 11.4, 0.5, 7.8, (i / 12) * TAU);
  g.fill();
  g.strokeStyle = shade(C.stoneDark, -0.12);
  g.lineWidth = 0.14;
  g.beginPath();
  circle(g, 0, 0, 16.3);
  g.stroke();
}

function zoneGround(g: Ctx, C: CampusColors, ppu: number, rnd: () => number, ownWalk: boolean) {
  const top = mix(C.floor, C.wood, 0.28), joint = mix(C.floorAlt, C.woodDark, 0.35);
  soft(g, ppu, C, 0.2, 0.4, 0.2, 0.3, () => g.rect(ZX - 30, -24, 60, 48.3));
  // the deck's south edge shows its thickness
  g.fillStyle = shade(top, -0.3);
  g.fillRect(ZX - 30, 23.6, 60, 0.6);
  g.fillStyle = top;
  g.fillRect(ZX - 30, -24, 60, 48);
  g.fillStyle = rgba(joint, 0.14);
  g.beginPath();
  for (let z = -24; z < 24; z += 1) if (rnd() < 0.4) g.rect(ZX - 30, z, 60, 1);
  g.fill();
  g.strokeStyle = rgba(joint, 0.7);
  g.lineWidth = 0.05;
  g.beginPath();
  for (let z = -23; z < 24; z += 1) { g.moveTo(ZX - 30, z); g.lineTo(ZX + 30, z); }
  for (let z = -24; z < 24; z += 1) for (let x = ZX - 30 + rnd() * 5; x < ZX + 30; x += 4 + rnd() * 3) { g.moveTo(x, z); g.lineTo(x, z + 1); }
  g.stroke();
  g.strokeStyle = shade(top, -0.18);
  g.lineWidth = 0.16;
  g.strokeRect(ZX - 30, -24, 60, 48);

  // the walk from the gate to the round hub
  if (ownWalk) flags(g, C, ZX - 1.7, 5, ZX + 1.7, 24, rnd);
  disc(g, ZX, 2.5, 3.75, shade(C.stoneDark, -0.05));
  cobbles(g, C, ZX, 2.5, 1.6, 3.6, 0.7);

  // arena: a low round base with neutral pads (the phase colours them each frame)
  soft(g, ppu, C, 0.18, 0.3, 0.15, 0.3, () => circle(g, ARENA.x, ARENA.z + 0.24, ARENA.r + 0.3));
  disc(g, ARENA.x, ARENA.z + 0.24, ARENA.r + 0.3, shade(C.stoneDark, -0.15));
  disc(g, ARENA.x, ARENA.z, ARENA.r + 0.3, C.stoneDark, shade(C.stoneDark, -0.15), 0.12);
  disc(g, ARENA.x, ARENA.z, ARENA.r, mix(C.stone, C.stoneDark, 0.45));
  for (let i = 0; i < 4; i++) {
    padPath(g, i, 1.7, 8.6);
    g.fillStyle = mix(C.stone, C.pads[i], 0.12);
    g.fill();
    g.strokeStyle = shade(C.stoneDark, -0.08);
    g.lineWidth = 0.08;
    g.stroke();
  }

  // lecture: the stage stands half a unit, so its top is lifted and its front shows
  const LX = LECTURE.x, LZ = LECTURE.z, lift = 0.5 * H;
  soft(g, ppu, C, 0.2, 0.35, 0.3, 0.45, () => g.rect(LX - 7, LZ - 11.5, 14, 5));
  g.fillStyle = shade(C.wood, -0.24);
  g.fillRect(LX - 7, LZ - 6.5 - lift, 14, lift);
  g.fillStyle = C.wood;
  g.fillRect(LX - 7, LZ - 11.5 - lift, 14, 5);
  g.strokeStyle = rgba(C.woodDark, 0.45);
  g.lineWidth = 0.05;
  g.beginPath();
  for (let z = LZ - 10.7; z < LZ - 6.6; z += 0.8) { g.moveTo(LX - 7, z - lift); g.lineTo(LX + 7, z - lift); }
  for (let x = LX - 6.5; x < LX + 7; x += 1.4) { g.moveTo(x, LZ - 6.5 - lift); g.lineTo(x, LZ - 6.5); }
  g.stroke();
  g.strokeStyle = shade(C.wood, -0.34);
  g.lineWidth = LW * 1.5;
  g.strokeRect(LX - 7, LZ - 11.5 - lift, 14, 5 + lift);

  // study: a plank deck, a rug under each table, lights strung round its four posts
  const deck = mix(C.wood, C.paper, 0.38);
  disc(g, STUDY.x, STUDY.z, 9.5, deck, shade(deck, -0.14), 0.12);
  g.save();
  g.beginPath();
  circle(g, STUDY.x, STUDY.z, 9.44);
  g.clip();
  g.fillStyle = rgba(C.wood, 0.2);
  for (let i = -8; i <= 8; i += 2) g.fillRect(STUDY.x + i * 1.2 - 0.6, STUDY.z - 9.5, 1.2, 19);
  g.strokeStyle = rgba(C.woodDark, 0.16);
  g.lineWidth = 0.04;
  g.beginPath();
  for (let i = -8; i <= 8; i++) {
    g.moveTo(STUDY.x + i * 1.2 - 0.6, STUDY.z - 9.5);
    g.lineTo(STUDY.x + i * 1.2 - 0.6, STUDY.z + 9.5);
  }
  g.stroke();
  g.restore();
  TABLES.forEach((t, ti) => {
    const pad = C.pads[ti % 4];
    disc(g, t.x, t.z, 3.1, mix(pad, C.paper, 0.72), rgba(pad, 0.4), 0.08);
    disc(g, t.x, t.z, 2.75, mix(pad, C.paper, 0.5));
  });
  g.strokeStyle = rgba(C.woodDark, 0.45);
  g.lineWidth = 0.05;
  g.beginPath();
  COMMONS_SPANS.forEach(([i, j]) => {
    const [dx, dz] = COMMONS_POSTS[i], [nx, nz] = COMMONS_POSTS[j];
    g.moveTo(STUDY.x + dx, STUDY.z + dz);
    g.lineTo(STUDY.x + nx, STUDY.z + nz);
  });
  g.stroke();
  g.fillStyle = C.lamp;
  g.beginPath();
  COMMONS_SPANS.forEach(([i, j]) => {
    const [dx, dz] = COMMONS_POSTS[i], [nx, nz] = COMMONS_POSTS[j];
    for (let k = 1; k < 12; k++) circle(g, STUDY.x + dx + ((nx - dx) * k) / 12, STUDY.z + dz + ((nz - dz) * k) / 12, 0.11);
  });
  g.fill();
}

/** An answer pad: a quarter ring of the arena (θ with x = sin θ, z = cos θ, as the 3D world lays them). */
function padPath(g: Ctx, i: number, r0: number, r1: number) {
  const t0 = i * (Math.PI / 2) + 0.05, t1 = (i + 1) * (Math.PI / 2) - 0.05;
  const a0 = Math.PI / 2 - t1, a1 = Math.PI / 2 - t0;
  g.beginPath();
  g.arc(ARENA.x, ARENA.z, r1, a0, a1);
  g.arc(ARENA.x, ARENA.z, r0, a1, a0, true);
  g.closePath();
}

function waterDisc(g: Ctx, C: CampusColors, x: number, z: number, r: number) {
  const grad = g.createRadialGradient(x - r * 0.3, z - r * 0.3, r * 0.1, x, z, r);
  grad.addColorStop(0, shade(C.water, 0.2));
  grad.addColorStop(1, mix(C.water, C.sea, 0.45));
  g.beginPath();
  circle(g, x, z, r);
  g.fillStyle = grad;
  g.fill();
}
/** A warm orange rug, 3 × 2, with a lighter border and a fringe at its ends. */
function rug(g: Ctx, x: number, z: number, yaw: number) {
  const c = "#f3a556";
  g.save();
  g.translate(x, z);
  g.rotate(-yaw);
  g.beginPath();
  rrect(g, -1.5, -1, 3, 2, 0.12);
  paint(g, c, edge(c), 0.06);
  g.beginPath();
  rrect(g, -1.25, -0.75, 2.5, 1.5, 0.08);
  g.strokeStyle = shade(c, 0.3);
  g.lineWidth = 0.1;
  g.stroke();
  g.beginPath();
  rrect(g, -0.95, -0.45, 1.9, 0.9, 0.06);
  g.fillStyle = shade(c, -0.08);
  g.fill();
  g.strokeStyle = shade(c, 0.25);
  g.lineWidth = 0.05;
  g.beginPath();
  for (let k = -0.9; k <= 0.9; k += 0.15) for (const sx of [-1, 1]) { g.moveTo(sx * 1.5, k); g.lineTo(sx * 1.62, k); }
  g.stroke();
  g.restore();
}
function pebble(g: Ctx, x: number, z: number, r: number, color: string) {
  const shape = (k: number, dx: number, dz: number) => {
    g.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU, d = r * k * (0.8 + hash(x + i, z) * 0.3);
      if (i) g.lineTo(x + dx + Math.cos(a) * d, z + dz + Math.sin(a) * d * 0.85);
      else g.moveTo(x + dx + Math.cos(a) * d, z + dz + Math.sin(a) * d * 0.85);
    }
    g.closePath();
  };
  shape(1, 0, 0);
  paint(g, shade(color, -0.08), edge(color), 0.07);
  shape(0.6, -r * 0.15, -r * 0.25);
  g.fillStyle = shade(color, 0.16);
  g.fill();
}
function bed(g: Ctx, C: CampusColors, x: number, z: number, r: number) {
  disc(g, x, z + 0.1, r + 0.1, C.soilDark);
  disc(g, x, z, r, C.soil);
  const rnd = seeded(Math.floor(hash(x, z) * 1e9));
  g.fillStyle = C.leaf[2];
  g.beginPath();
  for (let i = 0; i < r * r * 12; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (r - 0.2); circle(g, x + Math.cos(a) * d, z + Math.sin(a) * d, 0.18 + rnd() * 0.08); }
  g.fill();
  for (let i = 0; i < r * r * 11; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * (r - 0.25);
    const fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d;
    // a short stem, then the bloom lifted on it
    g.strokeStyle = shade(C.leaf[2], -0.2);
    g.lineWidth = 0.04;
    g.beginPath();
    g.moveTo(fx, fz); g.lineTo(fx, fz - 0.16);
    g.stroke();
    g.fillStyle = PETALS[Math.floor(rnd() * PETALS.length)];
    g.beginPath();
    for (let k = 0; k < 5; k++) circle(g, fx + Math.cos((k / 5) * TAU) * 0.1, fz - 0.18 + Math.sin((k / 5) * TAU) * 0.08, 0.08);
    g.fill();
    disc(g, fx, fz - 0.18, 0.045, "#f2b33d");
  }
}
function pondBase(g: Ctx, C: CampusColors, x: number, z: number, r: number) {
  disc(g, x, z + 0.25, r + 0.6, shade(C.stoneDark, -0.12));
  disc(g, x, z, r + 0.6, C.stoneDark);
  disc(g, x, z - 0.12, r + 0.05, shade(C.stoneDark, -0.3));
  waterDisc(g, C, x, z + 0.05, r);
  const rnd = seeded(Math.floor(hash(x, z) * 1e6));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + (rnd() - 0.5) * 0.2;
    pebble(g, x + Math.cos(a) * (r + 0.4), z + Math.sin(a) * (r + 0.4), 0.35 + rnd() * 0.25, i % 3 ? C.stone : C.stoneDark);
  }
  for (let i = 0; i < 6; i++) {
    const a = rnd() * TAU, d = 1.2 + rnd() * (r - 2), lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d, n = rnd() * TAU;
    g.beginPath();
    g.moveTo(lx, lz);
    g.arc(lx, lz, 0.42, n + 0.35, n + TAU - 0.35);
    g.closePath();
    paint(g, C.leaf[2], shade(C.leaf[2], -0.25), 0.04);
    if (i % 3 === 0) disc(g, lx + 0.1, lz + 0.05, 0.13, "#f6a6c8");
  }
  // reeds stand up from the rim on the far side
  g.lineWidth = 0.07;
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + 0.3 + (i / 14) * (Math.PI - 0.6), bx = x + Math.cos(a) * (r - 0.15), bz = z + Math.sin(a) * (r - 0.15);
    g.strokeStyle = C.leaf[i % C.leaf.length];
    g.beginPath();
    for (let k = -1; k <= 1; k++) { g.moveTo(bx, bz); g.lineTo(bx + k * 0.18, bz - 0.55 - (i % 3) * 0.12); }
    g.stroke();
    if (i % 3 === 0) {
      g.beginPath();
      ellipse(g, bx, bz - 0.7, 0.06, 0.14);
      g.fillStyle = C.woodDark;
      g.fill();
    }
  }
}

// ---- the ground, every frame ---------------------------------------------------------------------------------------

/** Each frame, before anything stands: blit the visible ground, then what changes on it (water ripples, ducks, quiz pads by phase, seat cushions, gate thresholds glow). */
export function drawGround(f: FlatFrame, ground: FlatGround, props: FlatProp[]): void {
  const { ctx, cam, colors: C, state } = f;
  const t = state.t;
  const zone = state.area === "zone";
  setBucket(f);
  ctx.fillStyle = C.sea;
  ctx.fillRect(0, 0, cam.w, cam.h);
  setView(cam, 1);
  worldSpace(ctx, cam);

  const cx = zone ? ZX : 0;
  const sw = (t * 0.25) % 1;
  ctx.globalAlpha = 0.45 * (1 - sw);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  circle(ctx, cx, 1.7, (ISLAND + 1.4) * (1 + sw * 0.06));
  ctx.stroke();
  ctx.globalAlpha = 1;

  const size = ground.canvas.width / ground.ppu;
  const gx0 = Math.max(ground.x0, V.x0), gz0 = Math.max(ground.z0, V.z0);
  const gx1 = Math.min(ground.x0 + size, V.x1), gz1 = Math.min(ground.z0 + size, V.z1);
  if (gx1 > gx0 && gz1 > gz0) {
    const p = ground.ppu;
    ctx.drawImage(ground.canvas, (gx0 - ground.x0) * p, (gz0 - ground.z0) * p, (gx1 - gx0) * p, (gz1 - gz0) * p, gx0, gz0, gx1 - gx0, gz1 - gz0);
  }

  ctx.globalAlpha = 0.16;
  ctx.globalCompositeOperation = "lighter";
  for (const l of derive(props, state.area).glows) if (seen(l.x, l.z, 3)) ctx.drawImage(lampPool(), l.x - l.s * 1.08, l.z - l.s * 1.08, l.s * 2.16, l.s * 2.16);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  for (const p of props) if (p.kind === "pond" && seen(p.x, p.z, p.r + 1)) pond(ctx, p.x, p.z, p.r, t);
  if (zone && seen(ARENA.x, ARENA.z, 10)) pads(ctx, C, f);
  if (zone) seatRings(ctx, C, f);
  for (const p of props) if (p.kind === "gate" && seen(p.x, p.z, 4)) threshold(ctx, C, p.x, p.z, !!gateAt(state.gates, p.x, p.z)?.locked, t);
  birdShadows(ctx, C, cx, t);
  ctx.restore();

  const chairs = derive(props, state.area).chairs;
  for (const s of state.seats) {
    if (s.kind !== "lecture" || !seen(s.x, s.z, 1.2)) continue;
    if (chairs.some((c) => Math.abs(c.x - s.x) < 0.3 && Math.abs(c.z - s.z) < 0.3)) continue;
    const row = Math.round((s.z - (LECTURE.z - 3)) / 2.6);
    blit(f, P.cushion(row % 2 ? "roof" : "accent"), s.x, s.z);
  }
  if (zone && seen(ARENA.x, ARENA.z, 10)) padLetters(f);
}

let poolCanvas: HTMLCanvasElement | null = null;
/** A warm round pool of lamplight for the ground, painted once. */
function lampPool() {
  if (poolCanvas) return poolCanvas;
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d") as Ctx;
  g.setTransform(96 / 5.2, 0, 0, 96 / 5.2, 48, 48);
  pool(g, WARM);
  return (poolCanvas = c);
}

function pond(ctx: Ctx, x: number, z: number, r: number, t: number) {
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 0.07;
  for (let i = 0; i < 6; i++) {
    const a = hash(i, 7) * TAU, d = (0.3 + hash(7, i) * 0.55) * r;
    const sx = x + Math.cos(a) * d + Math.sin(t * 0.3 + i) * 0.4, sz = z + Math.sin(a) * d;
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.4 + i * 1.7);
    ctx.beginPath();
    ctx.moveTo(sx - 0.45, sz);
    ctx.quadraticCurveTo(sx, sz - 0.12, sx + 0.45, sz);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 3; i++) {
    const dr = Math.min(r - 1.2, 1.6 + i * 1.1), speed = (i % 2 ? -1 : 1) * (0.14 + i * 0.02), a = i * 2.1 + t * speed;
    const dx = x + Math.cos(a) * dr, dz = z + Math.sin(a) * dr;
    const right = Math.cos(a) * speed > 0 ? 1 : -1;
    duck(ctx, dx, dz, right, t + i, i === 0);
  }
}
/** A duck floating, seen from the side like everything that stands, facing left or right, with a wake. */
function duck(ctx: Ctx, x: number, z: number, dir: number, t: number, drake: boolean) {
  const bob = Math.sin(t * 2.2) * 0.03;
  ctx.strokeStyle = "#ffffff";
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(x - dir * 0.95, z - 0.12); ctx.lineTo(x - dir * 0.3, z + 0.05); ctx.lineTo(x - dir * 0.95, z + 0.22);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(31,34,54,0.12)";
  ctx.beginPath();
  ellipse(ctx, x, z + 0.06, 0.42, 0.14);
  ctx.fill();
  ctx.save();
  ctx.translate(x, z + bob);
  ctx.scale(dir, 1);
  ctx.beginPath();
  ctx.moveTo(-0.42, -0.12);
  ctx.quadraticCurveTo(-0.5, -0.3, -0.3, -0.26);
  ctx.quadraticCurveTo(0, -0.22, 0.25, -0.2);
  ctx.quadraticCurveTo(0.42, -0.1, 0.32, 0.04);
  ctx.quadraticCurveTo(0, 0.1, -0.32, 0.04);
  ctx.closePath();
  paint(ctx, "#fffaf0", "#cfc6b3", 0.04);
  ctx.beginPath();
  ctx.ellipse(-0.04, -0.13, 0.17, 0.07, -0.2, 0, TAU);
  ctx.fillStyle = "#ece2cf";
  ctx.fill();
  disc(ctx, 0.24, -0.38, 0.13, drake ? "#3f8f5a" : "#fffaf0", drake ? "#2f6b44" : "#cfc6b3", 0.04);
  ctx.fillStyle = "#f29a3a";
  ctx.beginPath();
  ctx.moveTo(0.34, -0.4); ctx.lineTo(0.5, -0.36); ctx.lineTo(0.34, -0.32);
  ctx.fill();
  disc(ctx, 0.27, -0.41, 0.025, "#1f2236");
  ctx.restore();
}

function pads(ctx: Ctx, C: CampusColors, f: FlatFrame) {
  const q = f.state.quiz, t = f.state.t;
  for (let i = 0; i < 4; i++) {
    const right = q.phase === "reveal" && i === q.answer;
    ctx.globalAlpha = q.phase === "reveal" ? (right ? 1 : 0.22) : 0.72 + 0.14 * Math.sin(t * 2.6 + i * 0.5);
    padPath(ctx, i, 1.7, 8.6);
    ctx.fillStyle = C.pads[i];
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = shade(C.pads[i], -0.2);
    ctx.lineWidth = 0.1;
    ctx.stroke();
    if (right) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.globalAlpha = 0.35 + 0.35 * pulse;
      padPath(ctx, i, 2.2, 8.1);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 0.22;
      ctx.stroke();
      ctx.globalAlpha = 0.25 + 0.2 * pulse;
      padPath(ctx, i, 1.5, 8.6 + 0.4 + pulse * 0.3);
      ctx.strokeStyle = C.pads[i];
      ctx.lineWidth = 0.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function seatRings(ctx: Ctx, C: CampusColors, f: FlatFrame) {
  for (const s of f.state.seats) {
    if (!s.taken || !seen(s.x, s.z, 1)) continue;
    ctx.strokeStyle = rgba(C.ink, 0.25);
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    circle(ctx, s.x, s.z, s.kind === "study" ? 0.46 : 0.62);
    ctx.stroke();
  }
}

function threshold(ctx: Ctx, C: CampusColors, x: number, z: number, locked: boolean, t: number) {
  ctx.globalAlpha = (locked ? 0.16 : 0.3) + Math.sin(t * 2.2 + x) * 0.1;
  ctx.fillStyle = locked ? "#9aa3b5" : C.accent;
  ctx.beginPath();
  rrect(ctx, x - 1.95, z - 1.3, 3.9, 2.6, 1.1);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Bird flight paths, shared by their shadows on the ground and the birds in the sky. */
function birdAt(cx: number, t: number, i: number) {
  const dir = i % 2 ? -1 : 1, rr = 20 + i * 8;
  const a = t * (0.05 + i * 0.012) * dir + i * 1.7;
  return { x: cx + Math.cos(a) * rr, z: Math.sin(a) * rr * 0.8, hx: -Math.sin(a) * dir, hz: Math.cos(a) * 0.8 * dir };
}
function birdShadows(ctx: Ctx, C: CampusColors, cx: number, t: number) {
  ctx.fillStyle = rgba(C.ink, 0.09);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const b = birdAt(cx, t, i);
    if (seen(b.x + 3, b.z + 2, 1)) ellipse(ctx, b.x + 3, b.z + 2, 0.35, 0.16);
  }
  ctx.fill();
}

/** Text with a light halo, in CSS pixels. */
function halo(ctx: Ctx, s: string, x: number, y: number, px: number, weight: number, fill: string, ring: string, max?: number) {
  ctx.font = font(weight, px);
  ctx.lineWidth = Math.max(2.5, px * 0.28);
  ctx.strokeStyle = ring;
  ctx.fillStyle = fill;
  if (max === undefined) {
    ctx.strokeText(s, x, y);
    ctx.fillText(s, x, y);
  } else {
    ctx.strokeText(s, x, y, max);
    ctx.fillText(s, x, y, max);
  }
}

function padLetters(f: FlatFrame) {
  const { ctx, cam, state } = f;
  const px = clamp(cam.scale * 1.5, 12, 40);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (let i = 0; i < 4; i++) {
    const mid = i * (Math.PI / 2) + Math.PI / 4;
    const p = toScreen(cam, ARENA.x + Math.sin(mid) * 5.2, ARENA.z + Math.cos(mid) * 5.2);
    const dim = state.quiz.phase === "reveal" && i !== state.quiz.answer;
    ctx.globalAlpha = dim ? 0.55 : 0.95;
    halo(ctx, "ABCD"[i], p.x, p.y, px, 800, "#ffffff", rgba(f.colors.ink, 0.25));
  }
  ctx.globalAlpha = 1;
}

// ---- what moves on standing things -----------------------------------------------------------------------------------

function clockHands(f: FlatFrame, x: number, z: number, y: number) {
  const { ctx, cam, colors: C } = f;
  const c = toScreen(cam, x, z, y), r = 0.98 * cam.scale;
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const ha = ((mins % 720) / 720) * TAU, ma = ((mins % 60) / 60) * TAU;
  ctx.strokeStyle = C.ink;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.5, 0.12 * cam.scale);
  ctx.beginPath();
  ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.sin(ha) * r * 0.48, c.y - Math.cos(ha) * r * 0.48 * H);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, 0.07 * cam.scale);
  ctx.beginPath();
  ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.sin(ma) * r * 0.74, c.y - Math.cos(ma) * r * 0.74 * H);
  ctx.stroke();
  ctx.fillStyle = C.roof;
  ctx.beginPath();
  ctx.arc(c.x, c.y, Math.max(1.5, 0.09 * cam.scale), 0, TAU);
  ctx.fill();
}

function ripples(f: FlatFrame, x: number, z: number) {
  const { ctx, cam, state } = f;
  worldSpace(ctx, cam);
  const cy = Y(z, 0.46);
  ctx.strokeStyle = "#ffffff";
  for (let i = 0; i < 3; i++) {
    const k = (state.t * 0.4 + i / 3) % 1;
    ctx.globalAlpha = 0.6 * (1 - k);
    ctx.lineWidth = 0.08 + 0.06 * (1 - k);
    ctx.beginPath();
    circle(ctx, x, cy, 0.7 + k * 2.0);
    ctx.stroke();
  }
  ctx.restore();
}
function jets(f: FlatFrame, x: number, z: number) {
  const { ctx, cam, colors: C, state } = f;
  const t = state.t;
  worldSpace(ctx, cam);
  ctx.fillStyle = shade(C.water, 0.6);
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const k = (t * 0.8 + i / 16) % 1, a = (i / 16) * TAU, d = 0.25 + k * 1.75;
    const y = 2.65 + Math.sin(k * Math.PI) * 1.0 - k * 2.1;
    circle(ctx, x + Math.cos(a) * d, Y(z + Math.sin(a) * d, y), 0.09 * (1.15 - k * 0.5));
  }
  ctx.fill();
  // the central plume
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(x, Y(z, 3.0 + Math.sin(t * 6) * 0.05), 0.12, 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

const BALLOON_EXTRA = "#d98cf0";
function balloons(f: FlatFrame, x: number, z: number) {
  const { ctx, cam, colors: C, state } = f;
  const t = state.t;
  const colors = [C.pads[0], C.pads[1], C.pads[2], C.pads[3], C.accent, BALLOON_EXTRA];
  const away = Math.floor(t / 9) % colors.length, free = (t % 9) / 9;
  const at: { x: number; y: number; c: string; s: number }[] = [];
  worldSpace(ctx, cam);
  ctx.strokeStyle = rgba(C.ink, 0.45);
  ctx.lineWidth = 0.025;
  ctx.beginPath();
  for (let i = 0; i < colors.length; i++) {
    const a = (i / colors.length) * TAU, h = 3 + (i % 3) * 0.35, p = i * 1.3;
    const fr = i === away ? free : 0;
    if (fr > 0.85) continue;
    // the escaping one slips its string and rises off, shrinking
    const bx = x + Math.cos(a) * 0.6 + Math.sin(t * 1.1 + p) * 0.12 + fr * 1.6;
    const by = Y(z + Math.sin(a) * 0.4, h + Math.sin(t * 1.6 + p) * 0.1 + fr * fr * 9);
    if (!fr) {
      ctx.moveTo(x - 0.2, Y(z, 1.27));
      ctx.quadraticCurveTo(x + (bx - x) * 0.3, by + 1.2, bx, by + 0.5);
    }
    at.push({ x: bx, y: by, c: colors[i], s: 1 - fr * 0.6 });
  }
  ctx.stroke();
  ctx.restore();
  for (const b of at) {
    const p = P.balloon(b.c), s = sprite(C, p), k = cam.scale, o = toScreen(cam, b.x, b.y);
    ctx.drawImage(s.c, o.x + s.l * b.s * k, o.y + s.t * b.s * k, s.w * b.s * k, s.h * b.s * k);
  }
}

/** A board face's CSS-pixel rectangle, from its world corners on a south wall at depth `z`. */
function boardRect(f: FlatFrame, x0: number, x1: number, z: number, y0: number, y1: number) {
  const a = toScreen(f.cam, x0, z, y1), b = toScreen(f.cam, x1, z, y0);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}
/** Wraps text into at most `lines` lines that fit `max` px, ellipsing the last. */
function wrap(ctx: Ctx, text: string, max: number, lines: number) {
  const words = text.split(/\s+/), out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= max || !cur) cur = next;
    else { out.push(cur); cur = w; }
    if (out.length === lines) break;
  }
  if (out.length < lines && cur) out.push(cur);
  if (out.length === lines && words.join(" ") !== out.join(" ")) {
    let last = out[lines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > max) last = last.slice(0, -1);
    out[lines - 1] = `${last}…`;
  }
  return out;
}

function scoreboard(f: FlatFrame) {
  const { ctx, colors: C, state, cam } = f;
  const q = state.quiz;
  const b = boardRect(f, ARENA.x - 5.1, ARENA.x + 5.1, ARENA.z - 11.55, 2.3, 7.5);
  // no game yet (or none read): an empty board, not "question 1 of 0"
  if (!q.total) return;
  const pad = b.w * 0.05, px = clamp(cam.scale * 0.8, 11, 30);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = font(800, px);
  ctx.fillStyle = C.paper;
  ctx.fillText(`${q.index + 1}/${q.total}`, b.x + pad, b.y + b.h * 0.17, b.w * 0.4);
  ctx.textAlign = "right";
  if (q.phase === "reveal") {
    ctx.fillStyle = C.pads[q.answer] ?? C.accent;
    ctx.fillText(`✓ ${"ABCD"[q.answer] ?? ""}`, b.x + b.w - pad, b.y + b.h * 0.17, b.w * 0.4);
  } else {
    ctx.fillStyle = q.left <= 3 ? C.pads[0] : C.accent;
    ctx.fillText(`${Math.ceil(q.left)}s`, b.x + b.w - pad, b.y + b.h * 0.17, b.w * 0.4);
  }
  const qp = clamp(cam.scale * 0.55, 11, 22);
  if (q.question && b.h > qp * 4.5) {
    ctx.font = font(700, qp);
    ctx.textAlign = "center";
    ctx.fillStyle = rgba(C.paper, 0.92);
    const lines = wrap(ctx, q.question, b.w - pad * 2, b.h > qp * 7 ? 3 : 2);
    const y0 = b.y + b.h * 0.52 - ((lines.length - 1) * qp * 1.25) / 2;
    lines.forEach((l, i) => ctx.fillText(l, b.x + b.w / 2, y0 + i * qp * 1.25, b.w - pad * 2));
  }
  const frac = clamp(q.left / (q.phase === "reveal" ? REVEAL_TIME : QUESTION_TIME), 0, 1);
  const bx = b.x + pad, by = b.y + b.h * 0.86, bw = b.w - pad * 2, bh = Math.max(3, b.h * 0.05);
  ctx.fillStyle = rgba(C.paper, 0.18);
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = q.phase === "reveal" ? (C.pads[q.answer] ?? C.accent) : C.accent;
  ctx.fillRect(bx, by, bw * frac, bh);
}

function lectureScreen(f: FlatFrame) {
  const { ctx, colors: C, state, cam } = f;
  const L = state.lecture;
  const b = boardRect(f, LECTURE.x - 5.05, LECTURE.x + 5.05, LECTURE.z - 11.4, 1.35, 6.75);
  const pad = b.w * 0.06, tp = clamp(cam.scale * 0.72, 11, 28), bp = clamp(cam.scale * 0.46, 11, 18);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = font(800, tp);
  ctx.fillStyle = C.paper;
  ctx.fillText(L.title, b.x + pad, b.y + b.h * 0.18, b.w - pad * 2);
  ctx.fillStyle = C.accent;
  ctx.fillRect(b.x + pad, b.y + b.h * 0.18 + tp * 0.75, Math.min(b.w * 0.2, tp * 3), Math.max(2, tp * 0.12));
  const room = Math.floor((b.h * 0.6) / (bp * 1.5));
  if (room >= 1) {
    ctx.font = font(600, bp);
    L.bullets.slice(0, Math.min(4, room)).forEach((s, i) => {
      const y = b.y + b.h * 0.42 + i * bp * 1.5;
      ctx.fillStyle = C.pads[i % 4];
      ctx.beginPath();
      ctx.arc(b.x + pad + bp * 0.3, y, bp * 0.22, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(C.paper, 0.9);
      ctx.fillText(s, b.x + pad + bp, y, b.w - pad * 2 - bp);
    });
  }
  const n = Math.min(L.total, 12), r = clamp(cam.scale * 0.08, 1.5, 4), gap = r * 3.2;
  const y = b.y + b.h * 0.9, x0 = b.x + b.w / 2 - ((n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i === L.slide % n ? C.accent : rgba(C.paper, 0.35);
    ctx.beginPath();
    ctx.arc(x0 + i * gap, y, r, 0, TAU);
    ctx.fill();
  }
}

/** The notice board's copy on its paper: the title, then as many lines as fit at ≥ 11 px. */
function noticeText(f: FlatFrame, x: number, z: number) {
  const { ctx, colors: C, cam, state } = f;
  const n = state.copy.notice;
  const b = boardRect(f, x - 1.42, x + 1.42, z + 0.08, 1.14, 2.86);
  if (b.h < 13) return;
  const pad = b.w * 0.06, tp = clamp(cam.scale * 0.4, 11, 18), lp = clamp(cam.scale * 0.32, 11, 14);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = font(800, tp);
  ctx.fillStyle = C.ink;
  const ty = b.y + Math.min(b.h / 2, tp * 0.85);
  ctx.fillText(n.title, b.x + pad, ty, b.w - pad * 2);
  const room = Math.min(4, n.lines.length, Math.floor((b.y + b.h - (ty + tp * 0.7)) / (lp * 1.3)));
  ctx.font = font(600, lp);
  for (let i = 0; i < room; i++) {
    const y = ty + tp * 0.7 + lp * 0.65 + i * lp * 1.3;
    ctx.fillStyle = C.pads[i % 4];
    ctx.beginPath();
    ctx.arc(b.x + pad + lp * 0.25, y, lp * 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(C.ink, 0.85);
    ctx.fillText(n.lines[i], b.x + pad + lp * 0.75, y, b.w - pad * 2 - lp * 0.75);
  }
}

/** The zone's title sign, on two posts rising from the north hedge at x = ZX like the 3D sign. */
const zoneSign: Thing = thing(ZX, -23.6, -23.6, [part("zoneSignPosts", -3.2, -6.4, 3.2, 0.3, (g, C) => {
  for (const x of [-2.4, 2.4]) box(g, x, 0, 0.9, 0.18, 0.18, 5.6, C.woodDark);
})], { anim: (f) => zoneTitle(f) });
zoneSign.t = -8;
function zoneTitle(f: FlatFrame) {
  const { ctx, colors: C, cam, state } = f;
  const s = cam.scale, { zoneTitle: title, zoneSub: sub } = state.copy;
  const a = toScreen(cam, ZX - 3, -23.6, 7.7), b = toScreen(cam, ZX + 3, -23.6, 6.3);
  const tp = clamp(s * 0.55, 11, 22), sp = clamp(s * 0.36, 11, 15), withSub = !!sub && b.y - a.y > tp + sp * 1.4;
  ctx.font = font(800, tp);
  const w = Math.max(b.x - a.x, ctx.measureText(title).width + tp * 1.4), h = Math.max(b.y - a.y, tp * 1.6 + (withSub ? sp * 1.3 : 0));
  const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, x0 = cx - w / 2, y0 = cy - h / 2;
  ctx.fillStyle = rgba(C.ink, 0.16);
  ctx.beginPath();
  rrect(ctx, x0 + 2, y0 + 3, w, h, h * 0.25);
  ctx.fill();
  ctx.beginPath();
  rrect(ctx, x0, y0, w, h, h * 0.25);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.strokeStyle = shade(C.accent, -0.1);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = C.ink;
  ctx.fillText(title, cx, withSub ? cy - sp * 0.55 : cy, w - tp);
  if (withSub) {
    ctx.font = font(600, sp);
    ctx.globalAlpha *= 0.72;
    ctx.fillText(sub, cx, cy + tp * 0.6, w - tp);
  }
  ctx.globalAlpha = 1;
}

/** A friendly marker over a place the viewer can use: a sparkle bobbing above it and a paper pill with its name. */
function hotspot(f: FlatFrame, h: { x: number; z: number; label: string }) {
  const { ctx, colors: C, cam, state } = f;
  const s = cam.scale, t = state.t, bob = Math.abs(Math.sin(t * 2.6)) * 0.35;
  const at = toScreen(cam, h.x, h.z, 4.0 + bob);
  if (at.x < -100 || at.x > cam.w + 100 || at.y < -100 || at.y > cam.h + 100) return;
  const px = clamp(s * 0.45, 11, 15);
  ctx.font = font(700, px);
  const w = ctx.measureText(h.label).width + px * 1.6, hh = px * 1.8;
  const py = at.y - hh / 2;
  // the diamond spins slowly on top, with two glints round it
  const d = Math.max(6, s * 0.28), dy = py - hh / 2 - d * 1.3, spin = Math.abs(Math.cos(t * 1.8));
  ctx.fillStyle = C.accent;
  ctx.strokeStyle = shade(C.accent, -0.3);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(at.x, dy - d); ctx.lineTo(at.x + d * 0.7 * spin + 1, dy); ctx.lineTo(at.x, dy + d); ctx.lineTo(at.x - d * 0.7 * spin - 1, dy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  for (const [ox, oy, k] of [[-1.3, -0.8, 0], [1.2, 0.5, 1]]) {
    const r = d * 0.28 * (0.5 + 0.5 * Math.sin(t * 4 + k * 2));
    const gx = at.x + ox * d, gy = dy + oy * d;
    ctx.beginPath();
    ctx.moveTo(gx, gy - r); ctx.lineTo(gx + r * 0.3, gy - r * 0.3); ctx.lineTo(gx + r, gy); ctx.lineTo(gx + r * 0.3, gy + r * 0.3);
    ctx.lineTo(gx, gy + r); ctx.lineTo(gx - r * 0.3, gy + r * 0.3); ctx.lineTo(gx - r, gy); ctx.lineTo(gx - r * 0.3, gy - r * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = rgba(C.ink, 0.16);
  ctx.beginPath();
  rrect(ctx, at.x - w / 2 + 1.5, py + 2.5, w, hh, hh / 2);
  ctx.fill();
  ctx.beginPath();
  rrect(ctx, at.x - w / 2, py, w, hh, hh / 2);
  ctx.moveTo(at.x - px * 0.4, py + hh - 0.5);
  ctx.lineTo(at.x, py + hh + px * 0.45);
  ctx.lineTo(at.x + px * 0.4, py + hh - 0.5);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.strokeStyle = shade(C.accent, -0.1);
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(h.label, at.x, py + hh / 2 + 0.5);
}

/** The translucent pane between a gate's posts. */
function gatePortal(f: FlatFrame, g: { x: number; z: number; locked: boolean }) {
  const { ctx, cam, colors: C, state } = f;
  const a = toScreen(cam, g.x - 1.95, g.z, 3.9), b = toScreen(cam, g.x + 1.95, g.z, 0);
  ctx.globalAlpha *= (g.locked ? 0.2 : 0.3) + Math.sin(state.t * 2.2 + g.x) * 0.08;
  ctx.fillStyle = g.locked ? "#9aa3b5" : C.accent;
  ctx.beginPath();
  rrect(ctx, a.x, a.y, b.x - a.x, b.y - a.y, cam.scale * 0.5);
  ctx.fill();
  ctx.globalAlpha = 1;
}
/** The gate's sign board, hung on two sticks above the beam; CSS pixels so the label stays ≥ 11 px. */
function gateSign(f: FlatFrame, g: FlatGate, x: number, gz: number) {
  const { ctx, colors: C, cam } = f;
  const s = cam.scale;
  const tp = clamp(s * 0.62, 11, 18), sp = clamp(s * 0.42, 11, 13), withSub = !!g.sub && s >= 12;
  ctx.font = font(800, tp);
  const tw = ctx.measureText(g.label).width;
  ctx.font = font(600, sp);
  const sw = withSub ? ctx.measureText(g.sub).width : 0;
  const lock = g.locked ? tp * 0.9 : 0;
  const w = Math.max(tw + lock, sw, s * 3) + tp * 1.2, h = tp * 1.5 + (withSub ? sp * 1.25 : 0);
  const z = gz + 0.47;
  const beam = toScreen(cam, x, z, 5.15), c = toScreen(cam, x, z, 6.0);
  const bx = c.x - w / 2, by = Math.min(c.y, beam.y - s * 0.4) - h / 2;
  ctx.strokeStyle = C.woodDark;
  ctx.lineWidth = Math.max(2, s * 0.14);
  ctx.beginPath();
  for (const k of [-0.32, 0.32]) { ctx.moveTo(c.x + w * k, beam.y); ctx.lineTo(c.x + w * k, by + h * 0.5); }
  ctx.stroke();
  ctx.fillStyle = rgba(C.ink, 0.16);
  ctx.beginPath();
  rrect(ctx, bx + 2, by + 3, w, h, h * 0.3);
  ctx.fill();
  ctx.beginPath();
  rrect(ctx, bx, by, w, h, h * 0.3);
  ctx.fillStyle = g.locked ? "#e9ecf2" : C.paper;
  ctx.fill();
  ctx.strokeStyle = g.locked ? "#c4cad6" : shade(C.accent, -0.1);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const ty = by + tp * 0.8;
  ctx.font = font(800, tp);
  ctx.fillStyle = g.locked ? "#6b7385" : C.ink;
  ctx.fillText(g.label, c.x + lock / 2, ty, w - tp);
  if (g.locked) {
    // a small padlock before the label
    const lx = c.x - Math.min(tw, w - tp) / 2 - lock * 0.15, ly = ty + tp * 0.08, u = tp * 0.32;
    ctx.strokeStyle = "#6b7385";
    ctx.lineWidth = Math.max(1.5, u * 0.35);
    ctx.beginPath();
    ctx.arc(lx, ly - u * 0.35, u * 0.55, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#6b7385";
    ctx.fillRect(lx - u * 0.8, ly - u * 0.35, u * 1.6, u * 1.2);
  }
  if (withSub) {
    ctx.font = font(600, sp);
    ctx.globalAlpha *= 0.72;
    ctx.fillText(g.sub, c.x, ty + tp * 0.55 + sp * 0.7, w - tp);
  }
  ctx.globalAlpha = 1;
}

// ---- standing things, every frame ----------------------------------------------------------------------------------

/** Whether the viewer stands behind the thing, inside what its front covers. */
function behind(me: FlatPerson | null, th: Thing) {
  if (!me || me.z >= th.key - 0.05) return false;
  const mx = me.x - th.x, my = Y(me.z, 0.9) - th.z;
  return mx > th.l + 0.3 && mx < th.r - 0.3 && my > th.t + 0.3 && my < th.b;
}

/** Push every visible standing thing into `out` with z = its base z: trees (trunk + layered crown), bushes, rocks, benches (seat, back, legs), lamps (post, head, glow), planters, shelves, poles, bunting posts, buildings (walls with windows and door, roof with shading, the clock face with real local time on the tower's front, café awning and umbrellas, library columns and pediment), fountain (rim, bowl, jet), balloon cart (cart, balloons on strings), notice board, scoreboard and lecture screen (as boards on posts), gate frames with their sign, study tables and stools, arena podium. Tall things (trees, buildings) whose front covers the viewer fade to ~45% opacity while the viewer is behind them. A building's z is its front base line. */
export function standing(f: FlatFrame, props: FlatProp[], out: FlatDrawable[]): void {
  setBucket(f);
  setView(f.cam, 0.5);
  const me = f.state.people.find((p) => p.me) ?? null;
  const push = (th: Thing) => {
    if (!(th.x + th.r > V.x0 && th.x + th.l < V.x1 && th.z + th.b > V.z0 && th.z + th.t < V.z1)) return;
    const fade = th.tall && behind(me, th);
    out.push({ z: th.key, draw: () => drawThing(f, th, fade) });
  };
  for (const th of derive(props, f.state.area).things) push(th);
  for (const p of props) if (p.kind === "gate") push(gateThing(p.x, p.z, gateAt(f.state.gates, p.x, p.z)));
  if (f.state.area === "zone") push(zoneSign);
}
function drawThing(f: FlatFrame, th: Thing, fade: boolean) {
  const ctx = f.ctx, t = f.state.t;
  ctx.globalAlpha = fade ? 0.45 : 1;
  for (const p of th.parts) {
    const dx = p.sway ? Math.sin(t * 1.1 + th.x * 0.37 + th.z * 0.21) * p.sway * th.sc : 0;
    blit(f, p, th.x, th.z, th.sc, dx);
    if (p.after) {
      p.after(f);
      ctx.globalAlpha = fade ? 0.45 : 1;
    }
  }
  if (th.anim) th.anim(f);
  ctx.globalAlpha = 1;
}

// ---- the sky, every frame ------------------------------------------------------------------------------------------

/** Each frame, above everything that stands: bunting strings and flags between their posts (they hang high), birds and butterflies in flight, soft warm lamp glows, chimney smoke and the hotspot marker. */
export function drawSky(f: FlatFrame, props: FlatProp[]): void {
  const { ctx, cam, colors: C, state } = f;
  const t = state.t;
  const d = derive(props, state.area);
  setView(cam, 4);
  worldSpace(ctx, cam);
  bunting(ctx, C, d.spans, flagColors(C, state.area === "plaza"), t);
  if (d.chimney && seen(d.chimney.x, Y(d.chimney.z, 6), 4)) smoke(ctx, C, d.chimney, t);
  butterflies(ctx, C, d.homes, t);
  birds(ctx, C, state.area === "plaza" ? 0 : ZX, t);
  ctx.restore();
  // the lanterns always add a little warm light
  worldSpace(ctx, cam);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.22;
  const gl = glow(WARM);
  for (const l of d.glows) if (seen(l.x, Y(l.z, l.y), 2)) ctx.drawImage(gl, l.x - l.s / 2, Y(l.z, l.y) - l.s / 2, l.s, l.s);
  ctx.restore();
  if (state.hotspot) hotspot(f, state.hotspot);
}

const flagCache = new WeakMap<CampusColors, [string[], string[]]>();
/** Bunting colours as the 3D world strings them: the Plaza adds the accent, the arena does not. */
function flagColors(C: CampusColors, plaza: boolean) {
  let v = flagCache.get(C);
  if (!v) flagCache.set(C, (v = [[...C.pads, C.accent, C.paper], [...C.pads, C.paper]]));
  return v[plaza ? 0 : 1];
}

/** Strings sag between the post tops and the flags hang straight down from them, fluttering. */
function bunting(ctx: Ctx, C: CampusColors, spans: number[], palette: string[], t: number) {
  if (!spans.length) return;
  const vis = (s: number) => {
    const ax = spans[s], ay = Y(spans[s + 1], spans[s + 2]), bx = spans[s + 3], by = Y(spans[s + 4], spans[s + 5]);
    return seen((ax + bx) / 2, (ay + by) / 2, Math.hypot(bx - ax, by - ay) / 2 + 1);
  };
  ctx.strokeStyle = rgba(C.ink, 0.45);
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  for (let s = 0; s < spans.length; s += 6) {
    if (!vis(s)) continue;
    const ax = spans[s], ay = Y(spans[s + 1], spans[s + 2]), bx = spans[s + 3], by = Y(spans[s + 4], spans[s + 5]);
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 1.1, bx, by);
  }
  ctx.stroke();
  for (let c = 0; c < palette.length; c++) {
    ctx.beginPath();
    let n = 0;
    for (let s = 0; s < spans.length; s += 6) {
      const ax = spans[s], ay = Y(spans[s + 1], spans[s + 2]), bx = spans[s + 3], by = Y(spans[s + 4], spans[s + 5]);
      const len = Math.hypot(bx - ax, by - ay), count = Math.max(2, Math.floor(len / 0.8));
      if (!vis(s)) { n += count; continue; }
      const mx = (ax + bx) / 2, my = (ay + by) / 2 + 1.1;
      for (let j = 0; j < count; j++, n++) {
        if (n % palette.length !== c) continue;
        const u = (j + 0.5) / count, v = 1 - u;
        const px = v * v * ax + 2 * v * u * mx + u * u * bx, py = v * v * ay + 2 * v * u * my + u * u * by;
        let tx = 2 * v * (mx - ax) + 2 * u * (bx - mx), ty = 2 * v * (my - ay) + 2 * u * (by - my);
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const fl = Math.sin(t * 5 + n * 1.3) * 0.08;
        ctx.moveTo(px - tx * 0.2, py - ty * 0.2);
        ctx.lineTo(px + tx * 0.2, py + ty * 0.2);
        ctx.lineTo(px + fl, py + 0.46);
        ctx.closePath();
      }
    }
    ctx.fillStyle = palette[c];
    ctx.fill();
    ctx.strokeStyle = edge(palette[c]);
    ctx.lineWidth = 0.03;
    ctx.stroke();
  }
}

function smoke(ctx: Ctx, C: CampusColors, at: Pt, t: number) {
  ctx.lineWidth = 0.04;
  for (let i = 0; i < 4; i++) {
    const s = (t * 0.28 + i / 4) % 1;
    ctx.globalAlpha = 0.7 * (1 - s);
    const x = at.x + Math.sin(t + i) * 0.25 + s * 1.4, y = Y(at.z, 5.6) - s * 2.6;
    disc(ctx, x, y, 0.22 * (0.7 + s * 1.8), C.paper, rgba(C.stoneDark, 0.5), 0.04);
  }
  ctx.globalAlpha = 1;
}

const WINGS = ["#ffffff", "#f7c948", "#f08fc0", "#b48cf0", "#ff9f6b", "#8fd5f5"];
/** Butterflies flutter a little above the flower beds: four wings that open and close. */
function butterflies(ctx: Ctx, C: CampusColors, homes: Pt[], t: number) {
  homes.forEach((h, i) => {
    const bx = h.x + Math.sin(t * 0.7 + i) * 1.4 + Math.sin(t * 2.3 + i * 3) * 0.2;
    const bz = h.z + Math.cos(t * 0.9 + i * 1.3) * 1.1;
    const by = Y(bz, 1.1 + Math.sin(t * 1.7 + i) * 0.3);
    if (!seen(bx, by, 1)) return;
    const open = 0.25 + 0.75 * Math.abs(Math.sin(t * 12 + i * 2));
    const col = WINGS[i % WINGS.length], line = edge(col);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(t * 0.8 + i) * 0.3);
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * 0.13 * open, -0.05, 0.14 * open + 0.02, 0.12, sx * 0.5, 0, TAU);
      ctx.moveTo(sx * 0.1 * open + 0.1, 0.08);
      ctx.ellipse(sx * 0.1 * open, 0.08, 0.09 * open + 0.015, 0.08, -sx * 0.4, 0, TAU);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = line;
      ctx.lineWidth = 0.025;
      ctx.stroke();
    }
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(0, -0.12); ctx.lineTo(0, 0.12);
    ctx.stroke();
    ctx.restore();
  });
}
/** Gulls gliding high over the island, wings beating now and then. */
function birds(ctx: Ctx, C: CampusColors, cx: number, t: number) {
  for (let i = 0; i < 4; i++) {
    const b = birdAt(cx, t, i), y = Y(b.z, 9);
    if (!seen(b.x, y, 2)) continue;
    const flap = Math.sin(t * 7 + i * 2) * (Math.sin(t * 0.6 + i) > 0 ? 1 : 0.15);
    const dir = b.hx >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(b.x, y);
    ctx.scale(dir, 1);
    const tip = -0.3 * flap;
    ctx.fillStyle = "#f6f3ec";
    ctx.strokeStyle = shade(C.stone, -0.35);
    ctx.lineWidth = 0.035;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-0.05, 0);
      ctx.quadraticCurveTo(-0.1 + side * 0.05, tip - 0.08, -0.25 + side * 0.25, tip + side * 0.06 - 0.12);
      ctx.quadraticCurveTo(0.05 + side * 0.08, -0.02, 0.1, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0.02, 0.22, 0.07, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2b33d";
    ctx.beginPath();
    ctx.moveTo(0.21, 0); ctx.lineTo(0.3, 0.02); ctx.lineTo(0.21, 0.05);
    ctx.fill();
    ctx.restore();
  }
}

// ---- what the season's decor (`season2d.ts`) draws with ------------------------------------------------------------

export { ball, behind, blit, box, cone, cyl, disc, drawThing, edge, face, glow, leafy, paint, part, poly, rgba, seeded, seen, setView, shade, thing, worldSpace, Y };
export type { Ctx, Part, Thing };
/** The bunting strings of an area as `ax, az, ay, bx, bz, by` per span, for the season's garlands. */
export const buntingSpans = (props: FlatProp[], area: AreaId) => derive(props, area).spans;

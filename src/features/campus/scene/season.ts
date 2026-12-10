import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kit } from "./decor";
import type { FlatProp } from "./flat/types";
import { canvasTexture } from "./labels";
import { GOLD, paintBanner, paintBoard, paintPennant, paintScroll } from "./season-signs";
import { seasonSpots, type SeasonDecor, type SeasonSpot } from "./season-layout";
import type { CampusTheme } from "./theme";
import { seeded } from "./rand";

/**
 * A season's decor in 3D. Everything still is merged into one vertex-coloured mesh per area (plus one unlit mesh for
 * what glows and one textured mesh for the signs' words), so a season costs a handful of draw calls; the garland
 * along the bunting is one instanced mesh that sways, and Noel adds one point cloud of snow.
 */

type V3 = [number, number, number];

const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** Collects coloured parts in an item's frame (base at the origin, facing +z), merged at the end. */
class Parts {
  readonly lit: THREE.BufferGeometry[] = [];
  readonly glow: THREE.BufferGeometry[] = [];
  readonly words: THREE.BufferGeometry[] = [];
  private base = new THREE.Matrix4();
  /** The height items stand on: a zone is built on a deck 0.3 high. */
  private readonly floor: number;

  constructor(floor = 0) {
    this.floor = floor;
  }

  /** Places the next parts: an item at (x, z), turned by `yaw`, scaled by `s`. */
  at(x: number, z: number, yaw = 0, s = 1) {
    this.base.compose(_p.set(x, this.floor, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.set(s, s, s));
    return this;
  }

  add(geo: THREE.BufferGeometry, color: string, at: V3, rot: V3 = [0, 0, 0], scale: V3 | number = 1, glow = false) {
    const sc = typeof scale === "number" ? [scale, scale, scale] : scale;
    _l.compose(_p.set(at[0], at[1], at[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(sc[0], sc[1], sc[2]));
    const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(_m.multiplyMatrices(this.base, _l));
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    _c.set(color);
    for (let i = 0; i < n; i++) col.set([_c.r, _c.g, _c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    (glow ? this.glow : this.lit).push(g);
  }

  /** A part that brings its own vertex colours (a lantern built with `Parts`). */
  addPainted(geo: THREE.BufferGeometry, at: V3) {
    _l.makeTranslation(at[0], at[1], at[2]);
    this.lit.push(geo.clone().applyMatrix4(_m.multiplyMatrices(this.base, _l)));
  }

  /** A flat sign facing +z showing `uv` (u0, v0, u1, v1) of the words atlas. */
  sign(w: number, h: number, uv: [number, number, number, number], at: V3, rot: V3 = [0, 0, 0]) {
    const g = new THREE.PlaneGeometry(w, h);
    const a = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1]));
    _l.compose(_p.set(at[0], at[1], at[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(1, 1, 1));
    this.words.push(g.toNonIndexed().applyMatrix4(_m.multiplyMatrices(this.base, _l)));
  }
}

const ball = (r: number, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h);
const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** A five-pointed star facing +z, `depth` thick, centred on its middle. */
function star(outer: number, inner: number, depth: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? inner : outer;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

// ---- the words on the signs: one canvas for all of them --------------------------------------------------------

const ATLAS = 1024;
type Region = [number, number, number, number];

/** Packs painted regions into one canvas, row by row, and hands back each region's UVs. */
function atlas() {
  const c = canvasTexture(ATLAS, ATLAS);
  let x = 0, y = 0, row = 0;
  const jobs: { r: Region; paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void }[] = [];
  return {
    texture: c.texture,
    region(w: number, h: number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): [number, number, number, number] {
      if (x + w > ATLAS) { x = 0; y += row + 4; row = 0; }
      const r: Region = [x, y, w, h];
      jobs.push({ r, paint });
      x += w + 4;
      row = Math.max(row, h);
      // texture v grows upward while canvas y grows downward
      return [r[0] / ATLAS, 1 - (r[1] + h) / ATLAS, (r[0] + w) / ATLAS, 1 - r[1] / ATLAS];
    },
    get used() { return jobs.length; },
    paint() {
      c.draw((ctx) => {
        for (const { r, paint } of jobs) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(r[0], r[1], r[2], r[3]);
          ctx.clip();
          ctx.translate(r[0], r[1]);
          paint(ctx, r[2], r[3]);
          ctx.restore();
        }
      });
    },
  };
}

// ---- the pieces ------------------------------------------------------------------------------------------------

const PINE = ["#2f7d4f", "#3b9460", "#2a6e47", "#46a36b"];
const BAUBLES = ["#e5484d", "#f5c542", "#4f8fe8", "#f2f0ea", "#b46ae8"];
const BLOSSOM: Record<string, string[]> = {
  mai: ["#ffd43b", "#ffc61a", "#ffe066", "#ffb703"],
  peach: ["#f7a1c4", "#f483b0", "#ffc4dc", "#fbd3e6"],
};

/** Tier `i` of a Noel tree: radius, height and the height of its base. */
const TIERS = [[2.0, 1.9, 0.75], [1.6, 1.7, 1.75], [1.2, 1.5, 2.65], [0.8, 1.3, 3.45]] as const;

/** Where the twinkling lights sit on a tree: a spiral on the tiers' surface, in the tree's frame. */
function treeLights(n: number): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, y = 0.9 + t * 3.75, a = t * Math.PI * 2 * 4.2;
    const tier = [...TIERS].reverse().find(([, , y0]) => y >= y0 + 0.05) ?? TIERS[0];
    const r = tier[0] * (1 - (y - tier[2]) / tier[1]) + 0.05;
    out.push([Math.sin(a) * r, y, Math.cos(a) * r]);
  }
  return out;
}

function xmasTree(P: Parts, gifts: boolean) {
  P.add(cyl(1.0, 1.1, 0.4, 12), "#b8322a", [0, 0.2, 0]);
  P.add(new THREE.TorusGeometry(1.03, 0.05, 5, 16), GOLD, [0, 0.36, 0], [Math.PI / 2, 0, 0]);
  P.add(cyl(0.2, 0.25, 0.7, 7), "#7a4e2d", [0, 0.6, 0]);
  TIERS.forEach(([r, h, y0], i) => {
    P.add(new THREE.ConeGeometry(r, h, 9), PINE[i % PINE.length], [0, y0 + h / 2, 0], [0, i * 0.35, 0]);
    const n = [9, 7, 5, 3][i];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + i * 0.5, f = 0.18;
      P.add(ball(0.13, 8, 6), BAUBLES[(i + j) % BAUBLES.length], [Math.sin(a) * (r * (1 - f) + 0.04), y0 + h * f, Math.cos(a) * (r * (1 - f) + 0.04)]);
    }
  });
  P.add(star(0.48, 0.2, 0.14), "#ffd34d", [0, 4.95, 0], [0, 0, 0], 1, true);
  if (!gifts) return;
  const presents: [number, number, number, number, number, string, string][] = [
    [-1.5, 1.2, 0.6, 0.5, 0.55, "#e5484d", "#f5c542"], [1.35, 1.3, 0.55, 0.65, 0.5, "#4f8fe8", "#ffffff"],
    [0.1, 1.9, 0.7, 0.4, 0.6, "#46a36b", "#e5484d"], [-2.05, -0.2, 0.5, 0.45, 0.5, "#f5c542", "#b46ae8"],
    [2.0, 0.15, 0.6, 0.5, 0.6, "#b46ae8", "#f5c542"],
  ];
  for (const [x, z, w, h, d, c, ribbon] of presents) {
    P.add(box(w, h, d), c, [x, h / 2, z], [0, x * 0.4, 0]);
    P.add(box(w + 0.02, h + 0.02, 0.1), ribbon, [x, h / 2, z], [0, x * 0.4, 0]);
    P.add(box(0.1, h + 0.02, d + 0.02), ribbon, [x, h / 2, z], [0, x * 0.4, 0]);
    P.add(ball(0.1, 6, 4), ribbon, [x, h + 0.06, z], [0, 0, 0], [1.4, 0.7, 1]);
  }
}

function snowman(P: Parts) {
  const snow = "#f7fbff", coal = "#2b2340";
  P.add(ball(1.15, 12, 6), snow, [0, 0, 0], [0, 0, 0], [1, 0.14, 1]);
  P.add(ball(0.75, 12, 9), snow, [0, 0.68, 0], [0, 0, 0], [1, 0.92, 1]);
  P.add(ball(0.55, 12, 9), snow, [0, 1.6, 0]);
  P.add(ball(0.4, 12, 9), snow, [0, 2.3, 0]);
  for (const y of [1.45, 1.7, 1.95]) P.add(ball(0.06, 6, 4), coal, [0, y, 0.53 - Math.abs(y - 1.6) * 0.25]);
  for (const s of [-1, 1]) P.add(ball(0.055, 6, 4), coal, [s * 0.13, 2.38, 0.36]);
  P.add(new THREE.ConeGeometry(0.07, 0.42, 6), "#f08a24", [0, 2.28, 0.55], [Math.PI / 2, 0, 0]);
  P.add(new THREE.TorusGeometry(0.4, 0.09, 6, 14), "#e5484d", [0, 2.0, 0], [Math.PI / 2, 0, 0]);
  P.add(box(0.16, 0.5, 0.08), "#e5484d", [0.22, 1.78, 0.36], [0.1, 0, 0.25]);
  P.add(cyl(0.48, 0.48, 0.06, 14), coal, [0, 2.62, 0]);
  P.add(cyl(0.3, 0.32, 0.5, 14), coal, [0, 2.88, 0]);
  P.add(cyl(0.325, 0.325, 0.1, 14), "#e5484d", [0, 2.7, 0]);
  for (const s of [-1, 1]) P.add(cyl(0.03, 0.04, 0.95, 5), "#7a4e2d", [s * 0.85, 1.85, 0], [0, 0, s * -1.0]);
}

/** A potted blossom tree for Tết: hoa mai (yellow) or hoa đào (pink); `big` is the Plaza's centrepiece with lì xì. */
function blossomTree(P: Parts, tone: string, big: boolean, seed: number) {
  const rnd = seeded(seed);
  const petals = BLOSSOM[tone] ?? BLOSSOM.mai;
  const pot = tone === "peach" ? "#9c2f24" : "#2f5fb3", band = tone === "peach" ? GOLD : "#f2f0ea";
  P.add(cyl(1.05, 0.78, 1.0, 14), pot, [0, 0.5, 0]);
  P.add(new THREE.TorusGeometry(1.06, 0.07, 6, 18), band, [0, 0.98, 0], [Math.PI / 2, 0, 0]);
  P.add(new THREE.TorusGeometry(0.9, 0.04, 6, 18), band, [0, 0.45, 0], [Math.PI / 2, 0, 0]);
  P.add(cyl(0.98, 0.98, 0.05, 14), "#5a3d2b", [0, 0.96, 0]);
  const wood = "#6b4a35";
  P.add(cyl(0.12, 0.2, 1.3, 7), wood, [0.05, 1.6, 0], [0, 0, -0.12]);
  const tips: V3[] = big
    ? [[-1.2, 3.0, 0.3], [1.15, 3.15, -0.2], [0.15, 3.85, 0.1], [-0.55, 2.6, -0.9], [0.75, 2.55, 0.85], [-0.25, 3.35, 0.95]]
    : [[-0.95, 2.75, 0.2], [0.9, 2.9, -0.15], [0.05, 3.35, 0.2], [-0.2, 2.6, -0.75], [0.45, 2.45, 0.7]];
  const from = new THREE.Vector3(0.12, 2.1, 0);
  for (const t of tips) {
    const to = new THREE.Vector3(...t), dir = to.clone().sub(from), len = dir.length();
    const g = cyl(0.035, 0.08, len, 5).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    P.add(g, wood, [from.x, from.y, from.z]);
    const n = big ? 34 : 26;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, e = rnd() * Math.PI - Math.PI / 2, r = 0.12 + rnd() * 0.55;
      const at: V3 = [t[0] + Math.cos(a) * Math.cos(e) * r, t[1] + Math.sin(e) * r * 0.75, t[2] + Math.sin(a) * Math.cos(e) * r];
      const green = rnd() < 0.1;
      P.add(new THREE.IcosahedronGeometry(green ? 0.08 : 0.11 + rnd() * 0.07, 0), green ? "#7cb342" : petals[Math.floor(rnd() * petals.length)], at, [rnd(), rnd(), 0]);
    }
  }
  if (!big) return;
  // a few lì xì envelopes hung on the branches
  for (const [x, y, z] of [[-0.9, 2.55, 0.55], [0.85, 2.6, 0.6], [0.3, 3.2, 0.7], [-0.4, 3.0, 0.8]] as V3[]) {
    P.add(box(0.2, 0.28, 0.03), "#d62f26", [x, y, z]);
    P.add(ball(0.04, 5, 4), GOLD, [x, y + 0.02, z + 0.02]);
  }
}

/** A red lantern (đèn lồng) with gold caps and a tassel, hanging from y = 0 down; in its own geometry for instancing. */
function lanternGeometry(body: string, cap: string, round = false) {
  const P = new Parts().at(0, 0);
  P.add(cyl(0.012, 0.012, 0.2, 4), "#3a2a1f", [0, -0.1, 0]);
  P.add(cyl(0.12, 0.14, 0.07, 8), cap, [0, -0.23, 0]);
  P.add(ball(0.28, 10, 8), body, [0, -0.52, 0], [0, 0, 0], round ? [1, 0.95, 1] : [1, 1.12, 1]);
  P.add(cyl(0.14, 0.12, 0.07, 8), cap, [0, -0.83, 0]);
  P.add(cyl(0.03, 0.06, 0.26, 6), round ? cap : "#d62f26", [0, -1.0, 0]);
  return mergeGeometries(P.lit)!;
}

function couplet(P: Parts, uv: { top: Region4; left: Region4; right: Region4 }) {
  const post = "#7a1f1a";
  for (const s of [-1, 1]) {
    P.add(box(0.5, 0.3, 0.5), "#cfc3a5", [s * 2.7, 0.15, 0]);
    P.add(box(0.22, 4.5, 0.22), post, [s * 2.7, 2.4, 0]);
    for (const y of [1.15, 4.12]) P.add(cyl(0.05, 0.05, 0.86, 6), "#a8762e", [s * 2.7, y, 0.16], [0, 0, Math.PI / 2]);
    P.sign(0.76, 2.9, s < 0 ? uv.left : uv.right, [s * 2.7, 2.64, 0.15]);
  }
  P.add(box(6.2, 0.26, 0.34), post, [0, 4.62, 0]);
  P.add(box(6.6, 0.1, 0.5), GOLD, [0, 4.8, 0]);
  P.sign(4.1, 0.74, uv.top, [0, 4.1, 0.17]);
}
type Region4 = [number, number, number, number];

function lion(P: Parts) {
  const red = "#e0362c", yellow = "#f6c343", white = "#fff6dc", green = "#3fae5a";
  // the cloth body trailing behind, red with gold stripes
  P.add(box(1.7, 0.7, 1.4), red, [0, 0.35, -0.9], [0.12, 0, 0]);
  for (const z of [-0.45, -0.9, -1.35]) P.add(box(1.72, 0.08, 0.14), yellow, [0, 0.72 - (z + 0.9) * 0.12, z], [0.12, 0, 0]);
  P.add(box(1.9, 0.5, 1.4), "#8e2a1f", [0, 0.25, 0.25]);
  P.add(box(1.94, 0.08, 1.44), yellow, [0, 0.52, 0.25]);
  // the head
  P.add(ball(0.85, 14, 10), red, [0, 1.42, 0.25], [0, 0, 0], [1.15, 0.95, 1.0]);
  P.add(ball(0.46, 10, 8), yellow, [0, 1.92, 0.62], [0, 0, 0], [1.2, 0.7, 0.8]);
  P.add(cyl(0.13, 0.13, 0.04, 12), "#dfe6ee", [0, 1.98, 0.98], [Math.PI / 2, 0, 0], 1, true);
  P.add(new THREE.ConeGeometry(0.14, 0.5, 7), yellow, [0, 2.38, 0.42], [0.45, 0, 0]);
  for (const s of [-1, 1]) {
    P.add(ball(0.21, 10, 8), white, [s * 0.34, 1.62, 0.95]);
    P.add(ball(0.11, 8, 6), "#1f1a2e", [s * 0.34, 1.62, 1.13]);
    for (let i = 0; i < 3; i++) P.add(ball(0.09, 6, 4), white, [s * (0.2 + i * 0.13), 1.84 + (i === 1 ? 0.04 : 0), 0.98 - i * 0.04]);
    P.add(ball(0.24, 8, 6), green, [s * 0.66, 1.22, 0.78]);
    P.add(new THREE.ConeGeometry(0.16, 0.42, 6), green, [s * 0.82, 2.0, 0.2], [0, 0, s * -0.7]);
  }
  P.add(ball(0.2, 8, 6), "#f48fb1", [0, 1.32, 1.12]);
  P.add(ball(0.5, 12, 8), yellow, [0, 0.98, 0.72], [0, 0, 0], [1.25, 0.45, 0.85]);
  P.add(box(0.7, 0.06, 0.3), white, [0, 1.1, 1.05]);
  P.add(ball(0.18, 8, 6), "#d62f26", [0, 1.02, 0.98], [0, 0, 0], [1.2, 0.4, 1]);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    P.add(ball(0.12, 6, 4), i % 2 ? white : yellow, [Math.cos(a) * 1.0, 1.42 + Math.sin(a) * 0.86, 0.62 - Math.abs(Math.sin(a)) * 0.15]);
  }
  for (const x of [-0.22, 0, 0.22]) P.add(cyl(0.05, 0.03, 0.5, 5), white, [x, 0.62, 0.95], [0.25, 0, 0]);
}

function drum(P: Parts) {
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) P.add(box(0.1, 0.55, 0.1), "#7a4e2d", [x, 0.27, z], [z * 0.3, 0, -x * 0.3]);
  P.add(cyl(0.82, 0.82, 0.9, 16), "#c0392b", [0, 1.0, 0]);
  for (const y of [0.56, 1.44]) P.add(new THREE.TorusGeometry(0.83, 0.05, 5, 20), GOLD, [0, y, 0], [Math.PI / 2, 0, 0]);
  P.add(cyl(0.8, 0.8, 0.03, 16), "#f3e3c3", [0, 1.46, 0]);
  P.add(new THREE.TorusGeometry(0.42, 0.03, 4, 18), "#d62f26", [0, 1.48, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    P.add(ball(0.04, 5, 4), GOLD, [Math.cos(a) * 0.84, 1.36, Math.sin(a) * 0.84]);
  }
  for (const s of [-1, 1]) {
    P.add(cyl(0.025, 0.025, 1.0, 5), "#a8762e", [s * 0.1, 1.52, 0.05], [Math.PI / 2, s * 0.6, 0]);
    P.add(ball(0.06, 6, 4), "#d62f26", [s * 0.1 + Math.sin(s * 0.6) * 0.5, 1.52, 0.05 + Math.cos(s * 0.6) * 0.5]);
  }
}

const STAR_TONES = ["#e5372b", "#f5b82e"];
function starPole(P: Parts, tone: number) {
  P.add(cyl(0.18, 0.22, 0.15, 8), "#cfc3a5", [0, 0.07, 0]);
  P.add(cyl(0.04, 0.05, 2.9, 6), "#c9b458", [0, 1.5, 0]);
  for (const y of [0.8, 1.6, 2.4]) P.add(cyl(0.055, 0.055, 0.05, 6), "#a99640", [0, y, 0]);
  P.add(star(0.55, 0.24, 0.16), STAR_TONES[tone % 2], [0, 3.32, 0], [0, 0, 0.12]);
  P.add(star(0.3, 0.13, 0.02), "#fff1b0", [0, 3.32, 0.09], [0, 0, 0.12], 1, true);
  for (const s of [-1, 1]) P.add(cyl(0.03, 0.05, 0.4, 5), STAR_TONES[(tone + 1) % 2], [s * 0.33, 2.82, 0]);
}

function countdown(P: Parts, uv: Region4) {
  const wood = "#8e5b3d";
  for (const s of [-1, 1]) {
    P.add(box(0.16, 3.1, 0.16), wood, [s * 1.85, 1.55, 0]);
    P.add(box(0.5, 0.1, 0.6), wood, [s * 1.85, 0.05, 0]);
  }
  P.add(box(3.9, 2.45, 0.14), wood, [0, 2.05, 0]);
  P.sign(3.55, 2.12, uv, [0, 2.05, 0.08]);
  P.add(box(3.6, 0.06, 0.24), wood, [0, 0.78, 0.12]);
  for (const [x, c] of [[-0.9, "#ffffff"], [-0.65, "#ffe27a"], [0.8, "#ffc2d6"]] as const) P.add(cyl(0.035, 0.035, 0.2, 5), c, [x, 0.84, 0.16], [0, 0, Math.PI / 2]);
  // an alarm clock on top
  P.add(cyl(0.34, 0.34, 0.14, 16), "#e5484d", [0, 3.62, 0], [Math.PI / 2, 0, 0]);
  P.add(cyl(0.27, 0.27, 0.02, 16), "#fff8e7", [0, 3.62, 0.08], [Math.PI / 2, 0, 0]);
  P.add(box(0.03, 0.18, 0.02), "#2b2340", [0, 3.69, 0.1]);
  P.add(box(0.13, 0.03, 0.02), "#2b2340", [0.05, 3.62, 0.1]);
  for (const s of [-1, 1]) P.add(ball(0.11, 8, 5), GOLD, [s * 0.22, 3.95, 0], [0, 0, 0], [1, 0.7, 1]);
  for (const s of [-1, 1]) P.add(box(0.06, 0.16, 0.06), "#2b2340", [s * 0.2, 3.32, 0]);
}

function bannerPole(P: Parts, uv: Region4) {
  P.add(cyl(0.2, 0.24, 0.16, 8), "#cfc3a5", [0, 0.08, 0]);
  P.add(cyl(0.05, 0.06, 4.3, 6), "#e8e2d4", [0, 2.2, 0]);
  P.add(ball(0.11, 8, 6), GOLD, [0, 4.42, 0]);
  P.add(box(1.05, 0.06, 0.06), "#e8e2d4", [0, 4.05, 0.07]);
  P.sign(0.92, 2.7, uv, [0, 2.68, 0.1]);
}

function pencil(P: Parts) {
  P.add(cyl(0.6, 0.7, 0.2, 10), "#cfc3a5", [0, 0.1, 0]);
  P.add(cyl(0.36, 0.36, 0.35, 12), "#f28da0", [0, 0.37, 0]);
  P.add(cyl(0.375, 0.375, 0.26, 12), "#cfd6df", [0, 0.66, 0]);
  P.add(cyl(0.36, 0.36, 2.4, 6), "#f6c22b", [0, 1.99, 0]);
  P.add(new THREE.ConeGeometry(0.36, 0.62, 6), "#f0c9a0", [0, 3.5, 0]);
  P.add(new THREE.ConeGeometry(0.13, 0.22, 6), "#3b3b48", [0, 3.73, 0]);
}

function books(P: Parts) {
  const stack: [number, number, string, number][] = [[0.0, 1.35, "#d9483b", 0.15], [0.33, 1.2, "#3f7fe0", -0.2], [0.63, 1.05, "#3fae73", 0.35]];
  for (const [y, w, c, yaw] of stack) {
    P.add(box(w, 0.3, w * 0.72), c, [0, y + 0.15, 0], [0, yaw, 0]);
    P.add(box(w - 0.1, 0.24, w * 0.72 - 0.05), "#fff8e7", [0.05, y + 0.15, 0], [0, yaw, 0]);
  }
  P.add(ball(0.18, 10, 8), "#e5484d", [0.1, 1.1, 0.05]);
  P.add(new THREE.ConeGeometry(0.05, 0.14, 5), "#6cbf5a", [0.13, 1.32, 0.05], [0, 0, -0.5]);
}

// ---- the garland along the bunting --------------------------------------------------------------------------------

/** Points along the bunting strings, as `decor.ts` › `bunting` sags them, `n` per span. */
function along(spans: [THREE.Vector3, THREE.Vector3][], n: number, drop: number) {
  const out: THREE.Vector3[] = [];
  for (const [a, b] of spans) {
    const sag = Math.min(0.9, a.distanceTo(b) * 0.06);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      out.push(new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t) - drop));
    }
  }
  return out;
}

const materials = new WeakMap<CampusTheme, THREE.Material>();
/** The theme's shading with vertex colours, one per theme. */
function litMaterial(theme: CampusTheme) {
  let m = materials.get(theme);
  if (!m) {
    m = theme.material("#ffffff").clone();
    (m as THREE.MeshLambertMaterial).vertexColors = true;
    materials.set(theme, m);
  }
  return m;
}

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** A soft round dot for snowflakes. */
function flake() {
  const c = canvasTexture(32, 32);
  c.draw((ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.5, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  return c.texture;
}

/**
 * Builds a season's decor into `parent` (the area's group), adds its colliders and records its 2D props. `spans` are
 * the area's bunting strings; `zx` is the zone's centre x.
 */
export function seasonDecor3d(k: Kit, parent: THREE.Group, area: "plaza" | "zone", decor: SeasonDecor, spans: [THREE.Vector3, THREE.Vector3][], zx: number, props: FlatProp[]) {
  const spots = seasonSpots(decor, area, zx);
  const floor = area === "zone" ? 0.3 : 0;
  // named, so the season's objects can be told apart in the scene graph (inspectors, draw-call checks)
  const add = (o: THREE.Object3D) => parent.add(Object.assign(o, { name: "season-decor" }));
  const P = new Parts(floor);
  const words = atlas();
  const glowing: { at: THREE.Vector3; color: string }[] = [];
  const still = reduced();

  const place = (sp: SeasonSpot) => {
    for (const h of sp.hits) k.collide(h.x, h.z, h.r);
    props.push({ kind: "season", item: sp.item, x: sp.x, z: sp.z, s: sp.s, tone: sp.tone, text: sp.text });
    P.at(sp.x, sp.z, 0, sp.s);
    const text = sp.text ?? [];
    switch (sp.item) {
      case "xmas-tree": {
        xmasTree(P, sp.s > 0.8);
        for (const l of treeLights(sp.s > 0.8 ? 40 : 18)) glowing.push({ at: new THREE.Vector3(sp.x + l[0] * sp.s, floor + l[1] * sp.s, sp.z + l[2] * sp.s), color: BAUBLES[glowing.length % 3 === 0 ? 1 : glowing.length % 2 ? 0 : 3] });
        break;
      }
      case "snowman": snowman(P); break;
      case "mai-tree": blossomTree(P, "mai", true, 11); break;
      case "blossom-pot": blossomTree(P, sp.tone ?? "mai", false, Math.round(sp.x * 7 + sp.z * 3)); break;
      case "couplet": {
        const uv = {
          top: words.region(640, 116, (c, w, h) => paintBanner(c, w, h, text[0] ?? "")),
          left: words.region(150, 572, (c, w, h) => paintScroll(c, w, h, text[1] ?? "")),
          right: words.region(150, 572, (c, w, h) => paintScroll(c, w, h, text[2] ?? "")),
        };
        couplet(P, uv);
        const lantern = lanternGeometry("#d62f26", GOLD);
        for (const s of [-1, 1]) P.at(sp.x + s * 2.05, sp.z + 0.1, 0, 0.8).addPainted(lantern, [0, 4.45 / 0.8, 0]);
        break;
      }
      case "lion": lion(P); break;
      case "drum": drum(P); break;
      case "star-pole": starPole(P, Number(sp.tone ?? 0)); break;
      case "countdown": countdown(P, words.region(700, 420, (c, w, h) => paintBoard(c, w, h, text))); break;
      case "banner-pole": {
        const tone = Number(sp.tone ?? 0);
        bannerPole(P, words.region(150, 440, (c, w, h) => paintPennant(c, w, h, text[0] ?? "", tone)));
        break;
      }
      case "books": books(P); break;
      case "pencil": pencil(P); break;
    }
  };
  spots.forEach(place);
  props.push({ kind: "festive", season: decor.kind, x: area === "plaza" ? 0 : zx, z: 0 });

  if (P.lit.length) {
    const m = new THREE.Mesh(mergeGeometries(P.lit)!, litMaterial(k.theme));
    m.castShadow = true;
    m.receiveShadow = true;
    add(m);
  }
  if (P.glow.length) add(new THREE.Mesh(mergeGeometries(P.glow)!, new THREE.MeshBasicMaterial({ vertexColors: true })));
  if (P.words.length && words.used) {
    words.paint();
    const mat = k.theme.material("#ffffff").clone() as THREE.MeshLambertMaterial;
    mat.map = words.texture;
    mat.alphaTest = 0.5;
    const m = new THREE.Mesh(mergeGeometries(P.words)!, mat);
    m.receiveShadow = true;
    add(m);
  }

  // the garland: lanterns that sway under the bunting, or Noel's twinkling lights
  const hang = (geo: THREE.BufferGeometry, at: THREE.Vector3[], colors?: string[]) => {
    if (!at.length) return;
    const im = new THREE.InstancedMesh(geo, litMaterial(k.theme), at.length);
    if (colors) at.forEach((_, i) => im.setColorAt(i, _c.set(colors[i % colors.length])));
    const phase = at.map((p) => p.x * 0.7 + p.z * 0.3);
    const sway = (t: number) => {
      at.forEach((p, i) => {
        _e.set(Math.sin(t * 1.3 + phase[i]) * 0.12, 0, Math.cos(t * 1.1 + phase[i]) * 0.1);
        im.setMatrixAt(i, _m.compose(p, _q.setFromEuler(_e), _s.set(1, 1, 1)));
      });
      im.instanceMatrix.needsUpdate = true;
    };
    sway(0);
    if (!still) k.animate((t) => parent.visible && sway(t));
    add(im);
  };
  if (decor.kind === "tet") hang(lanternGeometry("#d62f26", GOLD).scale(1.35, 1.35, 1.35), along(spans, 3, 0.08));
  if (decor.kind === "trung-thu") {
    const pts = along(spans, 4, 0.08);
    hang(lanternGeometry("#ffffff", "#7a5a2a", true).scale(1.3, 1.3, 1.3), pts.filter((_, i) => i % 2 === 0), ["#ff8a65", "#ffd54f", "#f48fb1", "#81d4fa", "#aed581"]);
    const starGeo = new Parts().at(0, 0);
    starGeo.add(cyl(0.012, 0.012, 0.22, 4), "#3a2a1f", [0, -0.11, 0]);
    starGeo.add(star(0.4, 0.17, 0.1), "#ffffff", [0, -0.58, 0]);
    starGeo.add(cyl(0.02, 0.04, 0.26, 5), "#ffffff", [0, -1.08, 0]);
    hang(mergeGeometries(starGeo.lit)!, pts.filter((_, i) => i % 2 === 1), STAR_TONES);
  }
  if (decor.kind === "noel") glowing.push(...along(spans, 12, 0.14).map((at, i) => ({ at, color: ["#ffc93c", "#ff5a5a", "#4fd36a", "#4f9dff", "#ff9f1c"][i % 5] })));

  if (glowing.length) {
    const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), glowing.length);
    const base = glowing.map((g) => new THREE.Color(g.color));
    glowing.forEach((g, i) => {
      bulbs.setMatrixAt(i, _m.makeTranslation(g.at.x, g.at.y, g.at.z));
      bulbs.setColorAt(i, base[i]);
    });
    add(bulbs);
    if (!still) {
      let last = -1;
      k.animate((t) => {
        // four times a second is enough for a twinkle and keeps the upload small
        const tick = Math.floor(t * 4);
        if (!parent.visible || tick === last) return;
        last = tick;
        base.forEach((c, i) => bulbs.setColorAt(i, _c.copy(c).multiplyScalar(Math.sin(tick * 0.9 + i * 2.1) > -0.3 ? 1 : 0.35)));
        bulbs.instanceColor!.needsUpdate = true;
      });
    }
  }

  // light snow over the Plaza at Noel, off for reduced motion
  if (decor.kind === "noel" && area === "plaza" && !still) {
    const N = 420, SPAN = 16, pos = new Float32Array(N * 2 * 3), rnd = seeded(7);
    for (let i = 0; i < N; i++) {
      const x = -36 + rnd() * 72, y = rnd() * SPAN, z = -34 + rnd() * 70;
      pos.set([x, y, z], i * 3);
      pos.set([x, y + SPAN, z], (N + i) * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const iso = k.theme.camera === "iso";
    const snow = new THREE.Points(geo, new THREE.PointsMaterial({
      color: "#ffffff", map: flake(), size: iso ? 5 : 0.22, sizeAttenuation: !iso, transparent: true, opacity: 0.9, depthWrite: false,
    }));
    snow.frustumCulled = false;
    add(snow);
    k.animate((t) => {
      if (!parent.visible) return;
      snow.position.set(Math.sin(t * 0.25) * 0.8, -((t * 0.9) % SPAN), 0);
    });
  }
}

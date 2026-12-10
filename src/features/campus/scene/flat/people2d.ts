import { font, wrap } from "../labels";
import type { AvatarLook, HairStyle } from "../look";
import type { CampusColors } from "../theme";
import { HEIGHT, toScreen, type FlatDrawable, type FlatFrame, type FlatPerson } from "./types";
import { clamp } from "../rand";

/*
 * Chibi people in the three-quarter view. A figure is drawn in screen units (one unit = cam.scale CSS px), origin at
 * the feet, y growing down: about 1.7 units tall, a 0.75-wide head. Each (look, facing, pose frame, scale bucket) is
 * painted once into a small canvas and blitted every frame.
 */

const TAU = Math.PI * 2;
const BUBBLE_LIFE = 5.5;
const EMOTE_LIFE = 2.2;
// proximity, as in the 3D avatar: chat nearer than names, emotes farther
const CHAT_RANGE = 14;
const EMOTE_RANGE = 24;
const NAME_RANGE = 10;
const NAME_MAX_W = 128;
/** Walk cycles per second, for people moving about 5.4 units/s. */
const WALK_HZ = 2.7;
const WALK_FRAMES = 8;
const WAVE_FRAMES = 6;
const MAX_SPRITES = 480;

const LINE = 0.042;
const HX = 0.375;
const HY = 0.35;
/** Hip height standing and sitting, and the head's centre above the hip. */
const HIP = -0.44;
const HIP_SIT = -0.22;
const HEAD_Y = -0.83;
const SHOULDER_Y = -0.42;

const EYE = "#2a2238";
const SHINE = "rgba(255,255,255,0.95)";
const BLUSH = "rgba(244,130,130,0.5)";
const SHADE = "rgba(48,28,80,0.13)";
const GLOSS = "rgba(255,255,255,0.34)";
const FRAME_INK = "#3b3446";
const PILL = "rgba(20,19,43,0.74)";
const GROUND = "rgba(30,24,52,0.2)";
const GROUND_CORE = "rgba(30,24,52,0.16)";
const BUBBLE_SHADOW = "rgba(43,35,64,0.16)";
const BUBBLE_EDGE = "rgba(43,35,64,0.12)";
const EMOJI_FONT = `"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;

const FRONT = 0;
const BACK = 1;
const SIDE = 2;

function easeOutBack(k: number) {
  const c = 1.70158;
  const u = k - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

const shades = new Map<string, string>();

/** A colour multiplied by `k` (darker below 1), cached; non-hex colours come back unchanged. */
function shade(hex: string, k: number) {
  const key = `${hex}|${k}`;
  let out = shades.get(key);
  if (out) return out;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) out = hex;
  else {
    const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
    const n = Number.parseInt(h, 16);
    const ch = (v: number) => Math.min(255, Math.round(v * k));
    out = `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
  }
  if (shades.size > 400) shades.clear();
  shades.set(key, out);
  return out;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.codePointAt(i) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

const seeds = new Map<string, number>();

function seedOf(id: string) {
  let s = seeds.get(id);
  if (s === undefined) {
    if (seeds.size > 400) seeds.clear();
    seeds.set(id, (s = hash(id)));
  }
  return s;
}

// hair shapes, in head coordinates (origin the head's centre), built once

interface Hair {
  /** Behind the head (and, for long hair, behind the body). */
  back: Path2D | null;
  /** Over the head. */
  front: Path2D;
  bun: { x: number; y: number; r: number } | null;
  /** Whether the ear shows beside this hair. */
  ear: boolean;
  /** Drawn see-through over the scalp. */
  thin: boolean;
}

/** The over-the-top arc of an ellipse, from its left point at height `yl` to its right point at height `yr`. */
function over(p: Path2D, cx: number, cy: number, rx: number, ry: number, yl: number, yr: number) {
  const al = Math.PI - Math.asin(clamp((yl - cy) / ry, -1, 1));
  const ar = TAU + Math.asin(clamp((yr - cy) / ry, -1, 1));
  p.ellipse(cx, cy, rx, ry, 0, al, ar);
}

/** A zigzag along an ellipse from angle a0 to a1, outer points pushed by `skew` radians. */
function spikes(p: Path2D, cy: number, rIn: number, rOut: number, a0: number, a1: number, n: number, skew: number) {
  for (let i = 0; i <= n; i++) {
    const out = i % 2 === 1;
    const a = a0 + ((a1 - a0) * i) / n + (out ? skew : 0);
    const r = out ? rOut : rIn;
    p.lineTo(Math.cos(a) * r, cy + Math.sin(a) * r * 0.95);
  }
}

/** Round curls along an ellipse, each its own sub-path (the outline-then-fill paint merges them). */
function curls(p: Path2D, cy: number, rx: number, ry: number, a0: number, a1: number, n: number, r: number, ccw = false) {
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const x = Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    p.moveTo(x + r, y);
    p.arc(x, y, r, 0, TAU, ccw);
  }
}

/** Circles as (x, y, r) triples; `ccw` must match the winding of the shape they join, or they cut holes in it. */
function dots(p: Path2D, list: number[], ccw = false) {
  for (let i = 0; i < list.length; i += 3) {
    p.moveTo(list[i] + list[i + 2], list[i + 1]);
    p.arc(list[i], list[i + 1], list[i + 2], 0, TAU, ccw);
  }
}

function zig(p: Path2D, pts: number[]) {
  for (let i = 0; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
}

function hairFront(style: HairStyle): Hair {
  const p = new Path2D();
  let back: Path2D | null = null;
  switch (style) {
    case "short":
      over(p, 0, -0.01, 0.41, 0.4, 0.07, 0.07);
      p.lineTo(0.35, 0.08);
      p.quadraticCurveTo(0.35, -0.08, 0.2, -0.15);
      p.quadraticCurveTo(0.1, -0.09, -0.02, -0.17);
      p.quadraticCurveTo(-0.14, -0.05, -0.29, -0.07);
      p.quadraticCurveTo(-0.34, -0.02, -0.35, 0.08);
      p.closePath();
      return { back, front: p, bun: null, ear: true, thin: false };
    case "bob":
      over(p, 0, -0.01, 0.45, 0.42, 0.12, 0.12);
      p.lineTo(0.43, 0.31);
      p.quadraticCurveTo(0.42, 0.37, 0.33, 0.36);
      p.quadraticCurveTo(0.35, 0.05, 0.3, -0.07);
      p.quadraticCurveTo(0.2, -0.02, 0.1, -0.08);
      p.quadraticCurveTo(0, -0.02, -0.1, -0.08);
      p.quadraticCurveTo(-0.2, -0.02, -0.3, -0.07);
      p.quadraticCurveTo(-0.35, 0.05, -0.33, 0.36);
      p.quadraticCurveTo(-0.42, 0.37, -0.43, 0.31);
      p.closePath();
      return { back, front: p, bun: null, ear: false, thin: false };
    case "long":
      back = new Path2D();
      over(back, 0, -0.01, 0.44, 0.42, 0.1, 0.1);
      longTail(back);
      over(p, 0, -0.01, 0.44, 0.42, 0.1, 0.1);
      p.lineTo(0.44, 0.45);
      p.quadraticCurveTo(0.41, 0.56, 0.33, 0.5);
      p.quadraticCurveTo(0.36, 0.1, 0.28, -0.08);
      p.quadraticCurveTo(0.12, -0.12, 0, -0.25);
      p.quadraticCurveTo(-0.12, -0.12, -0.28, -0.08);
      p.quadraticCurveTo(-0.36, 0.1, -0.33, 0.5);
      p.quadraticCurveTo(-0.41, 0.56, -0.44, 0.45);
      p.closePath();
      return { back, front: p, bun: null, ear: false, thin: false };
    case "bun":
      over(p, 0, -0.01, 0.405, 0.395, 0.05, 0.05);
      p.lineTo(0.37, 0.06);
      p.quadraticCurveTo(0.34, -0.17, 0, -0.2);
      p.quadraticCurveTo(-0.34, -0.17, -0.37, 0.06);
      p.closePath();
      return { back, front: p, bun: { x: 0, y: -0.43, r: 0.15 }, ear: true, thin: false };
    case "curly":
      back = new Path2D();
      dots(back, [-0.4, 0.06, 0.13, 0.4, 0.06, 0.13, -0.37, 0.2, 0.11, 0.37, 0.2, 0.11, -0.37, -0.12, 0.14, 0.37, -0.12, 0.14]);
      over(p, 0, -0.02, 0.42, 0.4, 0.04, 0.04);
      p.lineTo(0.36, 0.05);
      p.quadraticCurveTo(0.3, -0.18, 0, -0.19);
      p.quadraticCurveTo(-0.3, -0.18, -0.36, 0.05);
      p.closePath();
      curls(p, -0.03, 0.37, 0.36, Math.PI + 0.15, TAU - 0.15, 7, 0.12);
      dots(p, [-0.27, -0.1, 0.08, -0.12, -0.15, 0.085, 0.04, -0.16, 0.085, 0.19, -0.14, 0.08, 0.31, -0.06, 0.07]);
      return { back, front: p, bun: null, ear: false, thin: false };
    case "spiky":
      p.moveTo(-0.39, 0.05);
      spikes(p, -0.02, 0.4, 0.56, Math.PI + 0.1, TAU - 0.1, 10, 0);
      p.lineTo(0.39, 0.05);
      zig(p, [0.35, 0.06, 0.34, -0.13, 0.24, -0.03, 0.15, -0.17, 0.05, -0.04, -0.05, -0.18, -0.14, -0.04, -0.24, -0.16, -0.3, -0.03, -0.36, 0.06]);
      p.closePath();
      return { back, front: p, bun: null, ear: true, thin: false };
    default:
      over(p, 0, -0.005, 0.385, 0.365, -0.02, -0.02);
      p.lineTo(0.36, -0.03);
      p.quadraticCurveTo(0.18, -0.21, 0, -0.22);
      p.quadraticCurveTo(-0.18, -0.21, -0.36, -0.03);
      p.closePath();
      return { back, front: p, bun: null, ear: true, thin: true };
  }
}

/** Long hair's fall, from the right side of the head down behind the shoulders and back up the left. */
function longTail(p: Path2D) {
  p.lineTo(0.43, 0.74);
  p.quadraticCurveTo(0.36, 0.88, 0.2, 0.84);
  p.quadraticCurveTo(0, 0.9, -0.2, 0.84);
  p.quadraticCurveTo(-0.36, 0.88, -0.43, 0.74);
  p.closePath();
}

function hairBack(style: HairStyle): Hair {
  const p = new Path2D();
  switch (style) {
    case "short":
      over(p, 0, -0.01, 0.41, 0.4, 0.12, 0.12);
      p.lineTo(0.37, 0.2);
      p.quadraticCurveTo(0.2, 0.24, 0, 0.31);
      p.quadraticCurveTo(-0.2, 0.24, -0.37, 0.2);
      p.closePath();
      return { back: null, front: p, bun: null, ear: true, thin: false };
    case "bob":
      over(p, 0, -0.01, 0.45, 0.42, 0.12, 0.12);
      p.lineTo(0.43, 0.32);
      p.quadraticCurveTo(0.41, 0.38, 0.3, 0.37);
      p.quadraticCurveTo(0, 0.41, -0.3, 0.37);
      p.quadraticCurveTo(-0.41, 0.38, -0.43, 0.32);
      p.closePath();
      return { back: null, front: p, bun: null, ear: false, thin: false };
    case "long":
      over(p, 0, -0.01, 0.44, 0.42, 0.1, 0.1);
      longTail(p);
      return { back: null, front: p, bun: null, ear: false, thin: false };
    case "bun":
      over(p, 0, -0.01, 0.405, 0.395, 0.1, 0.1);
      p.lineTo(0.36, 0.18);
      p.quadraticCurveTo(0, 0.27, -0.36, 0.18);
      p.closePath();
      return { back: null, front: p, bun: { x: 0, y: -0.15, r: 0.16 }, ear: true, thin: false };
    case "curly":
      over(p, 0, -0.02, 0.42, 0.4, 0.15, 0.15);
      p.closePath();
      curls(p, -0.02, 0.37, 0.36, Math.PI - 0.5, TAU + 0.5, 10, 0.12);
      return { back: null, front: p, bun: null, ear: false, thin: false };
    case "spiky":
      p.moveTo(-0.38, 0.16);
      spikes(p, -0.02, 0.4, 0.55, Math.PI - 0.35, TAU + 0.35, 12, 0);
      zig(p, [0.38, 0.16, 0.3, 0.25, 0.15, 0.2, 0, 0.29, -0.15, 0.2, -0.3, 0.25]);
      p.closePath();
      return { back: null, front: p, bun: null, ear: true, thin: false };
    default:
      over(p, 0, -0.005, 0.385, 0.365, 0.12, 0.12);
      p.quadraticCurveTo(0, 0.22, -0.37, 0.11);
      p.closePath();
      return { back: null, front: p, bun: null, ear: true, thin: true };
  }
}

/** Facing right (+x); the left profile is the same, mirrored. */
function hairSide(style: HairStyle): Hair {
  const p = new Path2D();
  const PI = Math.PI;
  switch (style) {
    case "short":
      p.ellipse(0, -0.01, 0.41, 0.4, 0, -0.62, -PI - 0.45, true);
      zig(p, [-0.26, 0.25, -0.15, 0.2]);
      p.quadraticCurveTo(-0.07, 0.02, 0.04, -0.06);
      p.lineTo(0.14, -0.1);
      p.quadraticCurveTo(0.3, -0.06, 0.41, -0.1);
      p.closePath();
      return { back: null, front: p, bun: null, ear: true, thin: false };
    case "bob":
    case "long": {
      let back: Path2D | null = null;
      if (style === "long") {
        back = new Path2D();
        back.moveTo(-0.42, 0);
        back.lineTo(-0.42, 0.7);
        back.quadraticCurveTo(-0.36, 0.82, -0.24, 0.78);
        back.lineTo(-0.12, 0.74);
        back.quadraticCurveTo(-0.1, 0.45, -0.12, 0.2);
        back.closePath();
      }
      const low = style === "long" ? 0.5 : 0.32;
      p.ellipse(0, -0.01, 0.44, 0.42, 0, -0.62, -PI - 0.2, true);
      p.lineTo(-0.43, low);
      p.quadraticCurveTo(-0.4, low + 0.06, -0.3, low + 0.04);
      p.lineTo(0, low + 0.03);
      p.quadraticCurveTo(0.08, low - 0.04, 0.06, Math.min(0.15, low - 0.15));
      p.quadraticCurveTo(0.06, -0.04, 0.16, -0.08);
      p.quadraticCurveTo(0.32, -0.04, 0.42, -0.07);
      p.closePath();
      return { back, front: p, bun: null, ear: false, thin: false };
    }
    case "bun":
      p.ellipse(0, -0.01, 0.405, 0.395, 0, -0.7, -PI - 0.4, true);
      p.lineTo(-0.22, 0.22);
      p.quadraticCurveTo(-0.06, 0.05, 0.06, -0.1);
      p.quadraticCurveTo(0.2, -0.2, 0.31, -0.21);
      p.closePath();
      return { back: null, front: p, bun: { x: -0.33, y: -0.27, r: 0.15 }, ear: true, thin: false };
    case "curly":
      p.ellipse(0, -0.02, 0.42, 0.4, 0, -0.6, -PI - 0.5, true);
      p.lineTo(-0.2, 0.22);
      p.quadraticCurveTo(-0.02, 0.05, 0.12, -0.1);
      p.quadraticCurveTo(0.28, -0.12, 0.38, -0.1);
      p.closePath();
      curls(p, -0.03, 0.37, 0.36, -0.7, -PI - 0.6, 7, 0.12, true);
      dots(p, [0.33, -0.1, 0.08, -0.33, 0.2, 0.1], true);
      return { back: null, front: p, bun: null, ear: false, thin: false };
    case "spiky":
      p.moveTo(0.34, -0.2);
      spikes(p, -0.02, 0.4, 0.56, -0.5, -PI - 0.4, 8, -0.2);
      zig(p, [-0.26, 0.22, -0.15, 0.18]);
      p.quadraticCurveTo(-0.07, 0.02, 0.04, -0.06);
      zig(p, [0.14, -0.1, 0.44, -0.15]);
      p.closePath();
      return { back: null, front: p, bun: null, ear: true, thin: false };
    default:
      p.ellipse(0, -0.005, 0.385, 0.365, 0, -0.75, -PI - 0.35, true);
      p.lineTo(-0.2, 0.15);
      p.quadraticCurveTo(-0.05, 0, 0.05, -0.12);
      p.quadraticCurveTo(0.15, -0.22, 0.27, -0.26);
      p.closePath();
      return { back: null, front: p, bun: null, ear: true, thin: true };
  }
}

const hairs = new Map<string, Hair>();

function hairOf(style: HairStyle, view: number) {
  const key = `${style}${view}`;
  let h = hairs.get(key);
  if (!h) hairs.set(key, (h = view === FRONT ? hairFront(style) : view === BACK ? hairBack(style) : hairSide(style)));
  return h;
}

/** How far above the head's centre the figure reaches, hair or hat. */
const HAIR_TOP: Record<HairStyle, number> = { short: 0.41, bob: 0.43, long: 0.43, bun: 0.58, curly: 0.52, spiky: 0.56, buzz: 0.375 };
const HAT_TOP: Record<AvatarLook["accessory"], number> = {
  none: 0, cap: 0.47, beanie: 0.58, glasses: 0, headphones: 0.47, sprout: 0.63,
  "santa-hat": 0.86, antlers: 0.8, "tet-turban": 0.47, "mai-blossom": 0, "grad-cap": 0.6, pencil: 0, "star-lantern": 0, "rabbit-ears": 0.94,
};

/** Accessories that cover the crown, so the hair is cut under them. */
const HATS = new Set<string>(["cap", "beanie", "santa-hat", "tet-turban", "grad-cap"]);
const hatted = (look: AvatarLook) => HATS.has(look.accessory);

// poses

interface Pose {
  /** 0 standing, 1 walking, 2 sitting. */
  base: number;
  /** Walk frame. */
  k: number;
  /** 0 resting, 1 a raised hand, 2 both arms up. */
  arms: number;
  /** Wave frame. */
  w: number;
  blink: boolean;
}

interface Pt {
  x: number;
  y: number;
}

/** Where the joints are for one pose frame: legs on the ground, arms in the upper body's frame (origin the hip). */
interface Rig {
  hip: number;
  lift: number;
  tilt: number;
  hips: [Pt, Pt];
  knees: [Pt, Pt];
  feet: [Pt, Pt];
  shoulders: [Pt, Pt];
  hands: [Pt, Pt];
}

/** Limb 0 is the screen-left one seen from front or back, the far one in profile. */
function rigOf(pose: Pose, view: number): Rig {
  const sit = pose.base === 2;
  const side = view === SIDE;
  const hip = sit ? HIP_SIT : HIP;
  const fwd = [0, 0], up = [0, 0];
  let lift = 0, tilt = 0;
  if (pose.base === 1) {
    const ph = (pose.k / WALK_FRAMES) * TAU, sn = Math.sin(ph), cs = Math.cos(ph);
    fwd[0] = sn;
    fwd[1] = -sn;
    up[0] = Math.max(0, cs) * 0.1;
    up[1] = Math.max(0, -cs) * 0.1;
    // highest as the legs pass each other, twice a cycle
    lift = 0.05 * Math.abs(cs);
    tilt = side ? 0.08 : 0.035 * sn;
  }
  const hy = hip - lift;
  const r: Rig = {
    hip, lift, tilt,
    hips: [{ x: 0, y: hy }, { x: 0, y: hy }],
    knees: [{ x: 0, y: 0 }, { x: 0, y: 0 }],
    feet: [{ x: 0, y: 0 }, { x: 0, y: 0 }],
    shoulders: [{ x: 0, y: SHOULDER_Y }, { x: 0, y: SHOULDER_Y }],
    hands: [{ x: 0, y: 0 }, { x: 0, y: 0 }],
  };
  for (let i = 0; i < 2; i++) {
    const sg = i === 0 ? -1 : 1;
    const arm = -fwd[i];
    if (side) {
      r.hips[i].x = i === 0 ? -0.03 : 0.01;
      if (sit) {
        r.knees[i] = { x: 0.25 - (1 - i) * 0.04, y: hy - 0.02 };
        r.feet[i] = { x: 0.27 - (1 - i) * 0.04, y: -0.02 * (1 - i) };
      } else {
        r.feet[i] = { x: r.hips[i].x + fwd[i] * 0.2, y: -up[i] };
        r.knees[i] = { x: r.hips[i].x + fwd[i] * 0.1 + 0.02 + up[i] * 0.9, y: (hy - up[i]) / 2 };
      }
      r.shoulders[i] = { x: i === 0 ? -0.04 : 0, y: SHOULDER_Y + 0.01 };
      r.hands[i] = sit ? { x: 0.17, y: -0.08 } : { x: arm * 0.16, y: -0.08 - Math.abs(arm) * 0.03 };
    } else {
      r.hips[i].x = sg * 0.105;
      if (sit) {
        r.knees[i] = { x: sg * 0.14, y: hy + 0.12 };
        r.feet[i] = { x: sg * 0.14, y: 0 };
      } else {
        const fy = (view === FRONT ? fwd[i] * 0.06 : -fwd[i] * 0.045) - up[i];
        r.feet[i] = { x: sg * 0.11, y: fy };
        r.knees[i] = { x: sg * 0.108, y: (hy + fy) / 2 - up[i] * 0.4 };
      }
      r.shoulders[i] = { x: sg * 0.235, y: SHOULDER_Y };
      r.hands[i] = sit
        ? { x: sg * 0.16, y: -0.03 }
        : { x: sg * (0.285 + Math.abs(arm) * 0.02), y: -0.09 + (view === FRONT ? arm * 0.04 : -arm * 0.03) };
    }
  }
  if (pose.arms === 1) {
    const wave = Math.sin((pose.w / WAVE_FRAMES) * TAU);
    r.hands[1] = side ? { x: 0.5 + wave * 0.03, y: -1.15 + Math.abs(wave) * 0.02 } : { x: 0.47 + wave * 0.07, y: -1.05 + Math.abs(wave) * 0.02 };
  } else if (pose.arms === 2) {
    if (side) {
      r.hands[0] = { x: 0.36, y: -1.2 };
      r.hands[1] = { x: 0.5, y: -1.13 };
    } else {
      r.hands[0] = { x: -0.46, y: -0.98 };
      r.hands[1] = { x: 0.46, y: -0.98 };
    }
  }
  return r;
}

// painting one figure into a sprite

/** Outline then fill: the outer half of the stroke is the outline, and overlapping sub-paths merge. */
function paint(ctx: CanvasRenderingContext2D, path: Path2D, fill: string, edge: string) {
  ctx.lineWidth = LINE * 2;
  ctx.strokeStyle = edge;
  ctx.stroke(path);
  ctx.fillStyle = fill;
  ctx.fill(path);
}

function limb(ctx: CanvasRenderingContext2D, pts: Pt[], w: number, fill: string, edge: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = w + LINE * 2;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = fill;
  ctx.stroke();
}

function oval(x: number, y: number, rx: number, ry: number, rot = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, TAU);
  return p;
}

function torsoPath(top: number, bot: number, wt: number, wb: number, cx: number) {
  const p = new Path2D();
  p.moveTo(cx, top);
  p.arcTo(cx + wt, top, cx + wb, bot, 0.11);
  p.arcTo(cx + wb, bot, cx - wb, bot, 0.07);
  p.arcTo(cx - wb, bot, cx - wt, top, 0.07);
  p.arcTo(cx - wt, top, cx, top, 0.11);
  p.closePath();
  return p;
}

/** A shadow over the part of `path` away from the light (right and below), in screen terms despite a mirror. */
function shadeAway(ctx: CanvasRenderingContext2D, path: Path2D, dir: number, cut: Path2D) {
  ctx.save();
  ctx.clip(path);
  ctx.scale(dir, 1);
  ctx.fillStyle = SHADE;
  ctx.fill(cut, "evenodd");
  ctx.restore();
}

let headCut: Path2D | null = null;
let torsoCut: Path2D | null = null;

function cuts() {
  if (!headCut || !torsoCut) {
    headCut = new Path2D();
    headCut.rect(-1, -1, 2, 2);
    headCut.ellipse(-0.06, -0.05, HX, HY, 0, 0, TAU);
    torsoCut = new Path2D();
    torsoCut.rect(0.08, -1, 1, 2);
  }
  return { head: headCut, torso: torsoCut };
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, blink: boolean) {
  if (blink) {
    ctx.beginPath();
    ctx.ellipse(x, y + 0.01, rx, 0.028, 0, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.strokeStyle = EYE;
    ctx.lineWidth = 0.028;
    ctx.lineCap = "round";
    ctx.stroke();
    return;
  }
  ctx.fillStyle = EYE;
  ctx.fill(oval(x, y, rx, 0.068));
  ctx.fillStyle = SHINE;
  ctx.fill(oval(x + rx * 0.35, y - 0.025, 0.019, 0.019));
  ctx.fill(oval(x - rx * 0.25, y + 0.03, 0.009, 0.009));
}

function face(ctx: CanvasRenderingContext2D, view: number, look: AvatarLook, blink: boolean) {
  const mouth = shade(look.skin, 0.5);
  ctx.lineCap = "round";
  if (view === FRONT) {
    eye(ctx, -0.135, 0.075, 0.05, blink);
    eye(ctx, 0.135, 0.075, 0.05, blink);
    ctx.fillStyle = BLUSH;
    ctx.fill(oval(-0.245, 0.17, 0.055, 0.032));
    ctx.fill(oval(0.245, 0.17, 0.055, 0.032));
    ctx.beginPath();
    ctx.arc(0, 0.15, 0.04, 0.25 * Math.PI, 0.75 * Math.PI);
  } else {
    eye(ctx, 0.22, 0.075, 0.044, blink);
    ctx.fillStyle = BLUSH;
    ctx.fill(oval(0.19, 0.18, 0.05, 0.03));
    ctx.beginPath();
    ctx.arc(0.3, 0.16, 0.03, 0.35 * Math.PI, 0.8 * Math.PI);
  }
  ctx.strokeStyle = mouth;
  ctx.lineWidth = 0.025;
  ctx.stroke();
}

function accessory(ctx: CanvasRenderingContext2D, look: AvatarLook, view: number, colors: CampusColors) {
  const a = look.accessory;
  if (a === "cap") {
    const c = shade(look.top, 0.8), e = shade(look.top, 0.5);
    const dome = new Path2D();
    const cx = view === SIDE ? -0.02 : 0;
    dome.ellipse(cx, -0.06, 0.415, 0.41, 0, Math.PI, TAU);
    dome.quadraticCurveTo(cx, -0.01, cx - 0.415, -0.06);
    paint(ctx, dome, c, e);
    if (view === FRONT) {
      const brim = new Path2D();
      brim.ellipse(0, -0.06, 0.35, 0.11, 0, 0, Math.PI);
      brim.closePath();
      paint(ctx, brim, shade(look.top, 0.66), e);
    } else if (view === SIDE) {
      paint(ctx, oval(0.42, -0.06, 0.2, 0.05), shade(look.top, 0.66), e);
    }
    ctx.fillStyle = e;
    ctx.fill(oval(cx, -0.46, 0.04, 0.03));
    ctx.strokeStyle = shade(look.top, 0.62);
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.ellipse(cx, -0.06, 0.2, 0.41, 0, 1.12 * Math.PI, 1.88 * Math.PI);
    ctx.stroke();
  } else if (a === "beanie") {
    const c = colors.accent, e = shade(c, 0.62);
    const cx = view === SIDE ? -0.02 : 0;
    const dome = new Path2D();
    dome.ellipse(cx, -0.04, 0.42, 0.44, 0, Math.PI, TAU);
    dome.closePath();
    paint(ctx, dome, c, e);
    ctx.strokeStyle = shade(c, 0.82);
    ctx.lineWidth = 0.02;
    for (const x of [-0.24, -0.08, 0.08, 0.24]) {
      ctx.beginPath();
      ctx.moveTo(cx + x, -0.1);
      ctx.quadraticCurveTo(cx + x * 1.05, -0.3, cx + x * 0.6, -0.42);
      ctx.stroke();
    }
    const cuff = new Path2D();
    cuff.roundRect(cx - 0.44, -0.13, 0.88, 0.14, 0.07);
    paint(ctx, cuff, shade(c, 0.88), e);
    paint(ctx, oval(cx - (view === SIDE ? 0.06 : 0), -0.5, 0.1, 0.1), colors.paper, shade(colors.paper, 0.75));
  } else if (a === "glasses") {
    if (view === BACK) return;
    ctx.strokeStyle = FRAME_INK;
    ctx.lineWidth = 0.028;
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    const rims = view === FRONT ? [-0.135, 0.135] : [0.235];
    for (const x of rims) {
      const r = oval(x, 0.075, 0.095, 0.09);
      ctx.fill(r);
      ctx.stroke(r);
    }
    ctx.beginPath();
    if (view === FRONT) {
      ctx.moveTo(-0.045, 0.065);
      ctx.quadraticCurveTo(0, 0.045, 0.045, 0.065);
      ctx.moveTo(-0.23, 0.06);
      ctx.lineTo(-0.36, 0.04);
      ctx.moveTo(0.23, 0.06);
      ctx.lineTo(0.36, 0.04);
    } else {
      ctx.moveTo(0.14, 0.065);
      ctx.lineTo(-0.04, 0.05);
    }
    ctx.stroke();
  } else if (a === "headphones") {
    const cup = shade(look.top, 0.78), e = shade(look.top, 0.48);
    ctx.lineCap = "round";
    ctx.beginPath();
    if (view === SIDE) {
      ctx.moveTo(-0.05, -0.06);
      ctx.quadraticCurveTo(-0.08, -0.46, 0.04, -0.45);
    } else {
      ctx.ellipse(0, 0.02, 0.44, 0.47, 0, Math.PI + 0.12, TAU - 0.12);
    }
    ctx.strokeStyle = FRAME_INK;
    ctx.lineWidth = 0.075;
    ctx.stroke();
    ctx.strokeStyle = "#6a6378";
    ctx.lineWidth = 0.03;
    ctx.stroke();
    if (view === SIDE) paint(ctx, oval(-0.05, 0.07, 0.12, 0.14), cup, e);
    else {
      for (const sg of [-1, 1]) {
        const p = new Path2D();
        p.roundRect(sg * 0.42 - 0.065, -0.05, 0.13, 0.23, 0.06);
        paint(ctx, p, cup, e);
      }
    }
  } else if (a !== "sprout") {
    seasonal(ctx, a, view);
  } else {
    const leaf = colors.leaf[0] ?? "#7cc04f", vein = shade(leaf, 0.62);
    ctx.strokeStyle = vein;
    ctx.lineWidth = 0.035;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -0.37);
    ctx.quadraticCurveTo(-0.03, -0.47, 0.01, -0.55);
    ctx.stroke();
    paint(ctx, oval(-0.1, -0.56, 0.1, 0.048, -0.5), leaf, vein);
    paint(ctx, oval(0.12, -0.59, 0.11, 0.05, 0.5), shade(leaf, 1.08), vein);
  }
}

const SANTA = "#d93b3b", FUR = "#fffaf0", GOLD = "#f6c343";

/** A five-pointed star path centred on (x, y). */
function starPath(x: number, y: number, outer: number, inner: number, rot = 0) {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + rot + (i / 10) * TAU, r = i % 2 ? inner : outer;
    if (i) p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else p.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  p.closePath();
  return p;
}

/** A five-petal blossom of hoa mai. */
function blossom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const p = new Path2D();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    p.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.4, a, 0, TAU);
  }
  paint(ctx, p, "#ffd23f", "#c9921a");
  ctx.fillStyle = "#f08a24";
  ctx.fill(oval(x, y, r * 0.24, r * 0.24));
}

/** The accessories a season unlocks, in the head's frame like the others; the star lantern is drawn with the hand. */
function seasonal(ctx: CanvasRenderingContext2D, a: AvatarLook["accessory"], view: number) {
  const side = view === SIDE;
  const cx = side ? -0.02 : 0;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (a === "santa-hat") {
    // the tip flops to the right seen from the front, backwards in profile
    const dome = new Path2D();
    dome.ellipse(cx, -0.06, 0.42, 0.46, 0, Math.PI, TAU);
    dome.closePath();
    const flop = side ? -1 : view === BACK ? -1 : 1;
    const tip = { x: cx + flop * 0.46, y: -0.72 };
    const cone = new Path2D();
    cone.moveTo(cx - 0.36, -0.22);
    cone.quadraticCurveTo(cx - 0.1 * flop, -0.82, tip.x, tip.y);
    cone.quadraticCurveTo(cx + 0.18 * flop, -0.5, cx + 0.36, -0.22);
    cone.closePath();
    paint(ctx, cone, SANTA, shade(SANTA, 0.6));
    paint(ctx, dome, SANTA, shade(SANTA, 0.6));
    ctx.fillStyle = shade(SANTA, 0.82);
    ctx.fill(oval(cx + 0.14, -0.3, 0.16, 0.12));
    const band = new Path2D();
    band.roundRect(cx - 0.46, -0.17, 0.92, 0.17, 0.085);
    paint(ctx, band, FUR, "#c9c2b3");
    paint(ctx, oval(tip.x, tip.y, 0.11, 0.11), FUR, "#c9c2b3");
  } else if (a === "antlers") {
    const horn = "#8a5a3b";
    ctx.strokeStyle = "#a12b22";
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    if (side) ctx.ellipse(cx, 0.02, 0.1, 0.45, 0, Math.PI + 0.2, TAU - 0.2);
    else ctx.ellipse(0, 0.02, 0.43, 0.46, 0, Math.PI + 0.15, TAU - 0.15);
    ctx.stroke();
    const branch = (x: number, s: number, far: boolean) => {
      const c = far ? shade(horn, 0.8) : horn;
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(x, -0.36);
        ctx.quadraticCurveTo(x + s * 0.05, -0.62, x + s * 0.2, -0.8);
        ctx.moveTo(x + s * 0.04, -0.55);
        ctx.lineTo(x + s * 0.2, -0.6);
        ctx.moveTo(x + s * 0.12, -0.71);
        ctx.lineTo(x + s * 0.02, -0.84);
      };
      path();
      ctx.strokeStyle = shade(c, 0.55);
      ctx.lineWidth = 0.09;
      ctx.stroke();
      path();
      ctx.strokeStyle = c;
      ctx.lineWidth = 0.055;
      ctx.stroke();
    };
    if (side) {
      branch(cx - 0.1, -1, true);
      branch(cx + 0.04, 1, false);
      paint(ctx, oval(0.37, 0.13, 0.055, 0.05), "#e53935", "#9b2320");
    } else {
      branch(-0.2, -1, false);
      branch(0.2, 1, false);
      if (view === FRONT) paint(ctx, oval(0, 0.13, 0.06, 0.05), "#e53935", "#9b2320");
    }
  } else if (a === "tet-turban") {
    const crown = new Path2D();
    crown.ellipse(cx, -0.14, 0.4, 0.26, 0, Math.PI, TAU);
    crown.closePath();
    paint(ctx, crown, "#b71c1c", "#7a1212");
    const lower = new Path2D();
    lower.roundRect(cx - 0.45, -0.19, 0.9, 0.18, 0.09);
    const upper = new Path2D();
    upper.roundRect(cx - 0.41, -0.33, 0.82, 0.16, 0.08);
    paint(ctx, upper, "#e53935", "#8f1b1b");
    paint(ctx, lower, "#d32f2f", "#8f1b1b");
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 0.028;
    ctx.beginPath();
    ctx.moveTo(cx - 0.4, -0.185);
    ctx.lineTo(cx + 0.4, -0.185);
    ctx.stroke();
    // the folds cross over the brow
    ctx.strokeStyle = "rgba(122,18,18,0.6)";
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    for (const x of [-0.24, -0.08, 0.08, 0.24]) {
      ctx.moveTo(cx + x - 0.05, -0.04);
      ctx.lineTo(cx + x + 0.05, -0.17);
    }
    ctx.stroke();
  } else if (a === "mai-blossom") {
    // pinned above the left ear: the right of the face from the front, the left from behind, on top in profile
    const x = side ? -0.12 : view === BACK ? -0.3 : 0.3, y = side ? -0.36 : -0.24;
    paint(ctx, oval(x - 0.06, y + 0.07, 0.09, 0.04, 0.6), "#7cb342", "#4f7d2a");
    paint(ctx, oval(x + 0.09, y + 0.1, 0.08, 0.035, -0.5), "#7cb342", "#4f7d2a");
    blossom(ctx, x + 0.08, y - 0.04, 0.09);
    blossom(ctx, x - 0.06, y - 0.06, 0.1);
    blossom(ctx, x + 0.02, y + 0.07, 0.08);
  } else if (a === "grad-cap") {
    const ink = "#23233a";
    const skull = new Path2D();
    skull.ellipse(cx, -0.06, 0.42, 0.38, 0, Math.PI, TAU);
    skull.closePath();
    paint(ctx, skull, ink, "#0f0f1c");
    const board = new Path2D();
    if (side) {
      board.moveTo(cx - 0.5, -0.4);
      board.lineTo(cx + 0.5, -0.46);
      board.lineTo(cx + 0.46, -0.38);
      board.lineTo(cx - 0.46, -0.32);
    } else {
      board.moveTo(cx - 0.58, -0.4);
      board.lineTo(cx, -0.56);
      board.lineTo(cx + 0.58, -0.4);
      board.lineTo(cx, -0.26);
    }
    board.closePath();
    paint(ctx, board, "#2f2f4a", "#0f0f1c");
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    ctx.moveTo(cx, -0.41);
    ctx.lineTo(cx + 0.42, -0.37);
    ctx.lineTo(cx + 0.42, -0.14);
    ctx.stroke();
    paint(ctx, oval(cx, -0.41, 0.035, 0.025), GOLD, "#a8801c");
    const tassel = new Path2D();
    tassel.roundRect(cx + 0.39, -0.16, 0.06, 0.14, 0.03);
    paint(ctx, tassel, GOLD, "#a8801c");
  } else if (a === "pencil") {
    // behind the right ear: the left of the face from the front, the right from behind, along the head in profile
    const body = "#f6c22b", edgeC = "#a87f12";
    if (side) {
      ctx.save();
      ctx.translate(-0.12, -0.08);
      ctx.rotate(-0.12);
      const p = new Path2D();
      p.roundRect(-0.36, -0.04, 0.4, 0.075, 0.02);
      paint(ctx, p, body, edgeC);
      const tip = new Path2D();
      tip.moveTo(0.04, -0.04);
      tip.lineTo(0.13, -0.0025);
      tip.lineTo(0.04, 0.035);
      tip.closePath();
      paint(ctx, tip, "#f0c9a0", "#a87f12");
      paint(ctx, oval(0.12, -0.0025, 0.018, 0.016), "#3b3b48", "#3b3b48");
      const rubber = new Path2D();
      rubber.roundRect(-0.42, -0.04, 0.07, 0.075, 0.02);
      paint(ctx, rubber, "#f28da0", "#b0566a");
      ctx.restore();
    } else {
      const sx = view === BACK ? 1 : -1;
      const p = new Path2D();
      p.moveTo(sx * 0.33, -0.16);
      p.lineTo(sx * 0.5, -0.04);
      p.lineTo(sx * 0.46, 0.0);
      p.lineTo(sx * 0.3, -0.12);
      p.closePath();
      paint(ctx, p, view === BACK ? "#f28da0" : body, view === BACK ? "#b0566a" : edgeC);
    }
  } else if (a === "rabbit-ears") {
    ctx.strokeStyle = "#d9d3c7";
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    if (side) ctx.ellipse(cx, 0.02, 0.1, 0.45, 0, Math.PI + 0.2, TAU - 0.2);
    else ctx.ellipse(0, 0.02, 0.43, 0.46, 0, Math.PI + 0.15, TAU - 0.15);
    ctx.stroke();
    const ear = (x: number, rot: number, far: boolean) => {
      paint(ctx, oval(x, -0.66, 0.11, 0.29, rot), far ? "#ece8f2" : "#fdfbff", "#b9b2c6");
      if (view !== BACK) {
        ctx.fillStyle = far ? "#efa8bd" : "#f8b4c8";
        ctx.fill(oval(x, -0.64, 0.055, 0.2, rot));
      }
    };
    if (side) {
      ear(cx - 0.12, -0.25, true);
      ear(cx + 0.02, -0.08, false);
    } else {
      ear(-0.18, -0.22, false);
      ear(0.18, 0.22, false);
    }
  }
}

/** Which arm holds the star lantern: the avatar's right hand, screen-left from the front and near in a right profile. */
const LANTERN_ARM = [0, 1, 1, 0];

/** The star lantern on its stick, from a hand outward and up; in profile it is held out ahead of the face. */
function lantern(ctx: CanvasRenderingContext2D, h: Pt, out: number, side: boolean) {
  const top = side ? { x: h.x + 0.55, y: h.y - 0.5 } : { x: h.x + out * 0.3, y: h.y - 0.62 };
  ctx.strokeStyle = "#8c7a2e";
  ctx.lineWidth = 0.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(h.x, h.y);
  ctx.lineTo(top.x, top.y + 0.1);
  ctx.stroke();
  ctx.strokeStyle = "#c9b458";
  ctx.lineWidth = 0.03;
  ctx.stroke();
  paint(ctx, starPath(top.x, top.y, 0.22, 0.095, out * 0.15), "#e5372b", "#8f1d16");
  ctx.fillStyle = "#ffe9a8";
  ctx.fill(starPath(top.x, top.y, 0.1, 0.045, out * 0.15));
  ctx.strokeStyle = "#f5b82e";
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(top.x + s * 0.13, top.y + 0.08);
    ctx.lineTo(top.x + s * 0.14, top.y + 0.26);
  }
  ctx.stroke();
}

/** What tells the top's cut apart, drawn inside the torso (origin the hip, neck at -0.49): pocket, hood, stripes, bib. */
function outfitOn(ctx: CanvasRenderingContext2D, look: AvatarLook, view: number, body: Path2D, edge: string) {
  const o = look.outfit, light = "rgba(255,255,255,0.82)";
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) => {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill(p);
    if (stroke) {
      ctx.lineWidth = LINE;
      ctx.strokeStyle = stroke;
      ctx.stroke(p);
    }
  };
  ctx.save();
  ctx.clip(body);
  if (o === "tee") {
    if (view === FRONT) box(0.05, -0.34, 0.09, 0.075, 0.015, "rgba(255,255,255,0.35)", edge);
  } else if (o === "stripes") {
    for (const y of [-0.37, -0.25, -0.13]) box(-0.4, y, 0.8, 0.05, 0, light);
  } else if (o === "hoodie") {
    const dark = shade(look.top, 0.72);
    if (view === FRONT) {
      box(-0.13, -0.15, 0.26, 0.11, 0.04, dark, edge);
      line(-0.04, -0.45, -0.045, -0.3, 0.018, light);
      line(0.04, -0.45, 0.045, -0.3, 0.018, light);
    } else if (view === BACK) {
      ctx.fillStyle = dark;
      ctx.fill(oval(0, -0.46, 0.17, 0.1));
    } else {
      ctx.fillStyle = dark;
      ctx.fill(oval(-0.13, -0.44, 0.09, 0.09));
      box(0.03, -0.15, 0.2, 0.11, 0.04, dark);
    }
  } else if (o === "jacket") {
    const shirt = shade(look.top, 1.25);
    if (view === FRONT) {
      box(-0.055, -0.55, 0.11, 0.7, 0, shirt);
      line(-0.055, -0.46, -0.055, 0.1, 0.014, edge);
      line(0.055, -0.46, 0.055, 0.1, 0.014, edge);
      line(-0.055, -0.32, -0.14, -0.44, 0.02, edge);
      line(0.055, -0.32, 0.14, -0.44, 0.02, edge);
    } else if (view === SIDE) {
      box(0.1, -0.55, 0.12, 0.7, 0, shirt);
      line(0.1, -0.46, 0.1, 0.1, 0.014, edge);
    } else line(0, -0.2, 0, 0.1, 0.014, edge);
  } else {
    // overalls: the bib and straps in the trouser colour
    const low = look.bottom, lowEdge = shade(low, 0.6);
    box(-0.4, -0.1, 0.8, 0.3, 0, low);
    if (view === FRONT) {
      box(-0.13, -0.33, 0.26, 0.3, 0.03, low, lowEdge);
      line(-0.1, -0.33, -0.14, -0.52, 0.05, low);
      line(0.1, -0.33, 0.14, -0.52, 0.05, low);
      ctx.fillStyle = "#f6c343";
      ctx.fill(oval(-0.1, -0.3, 0.018, 0.018));
      ctx.fill(oval(0.1, -0.3, 0.018, 0.018));
    } else if (view === BACK) {
      line(-0.14, -0.52, 0.06, -0.1, 0.05, low);
      line(0.14, -0.52, -0.06, -0.1, 0.05, low);
    } else {
      box(0.02, -0.33, 0.2, 0.3, 0.03, low);
      line(0.06, -0.33, -0.02, -0.52, 0.05, low);
    }
  }
  ctx.restore();
}

/** One figure, origin at the feet, in units. `f4`: 0 front, 1 back, 2 right, 3 left. */
function figure(ctx: CanvasRenderingContext2D, look: AvatarLook, f4: number, pose: Pose, colors: CampusColors) {
  const view = f4 < 2 ? f4 : SIDE;
  const dir = f4 === 3 ? -1 : 1;
  const r = rigOf(pose, view);
  const hair = hairOf(look.hair, view);
  const hat = hatted(look);
  const skin = look.skin, skinEdge = shade(skin, 0.7);
  const outfit = look.outfit;
  // a jacket is a shade darker than the shirt colour that shows down its front
  const top = outfit === "jacket" ? shade(look.top, 0.74) : look.top, topEdge = shade(top, 0.6), sleeve = shade(top, 0.86);
  const longSleeve = outfit === "hoodie" || outfit === "jacket";
  const low = look.bottom, lowEdge = shade(low, 0.6);
  const shoe = shade(low, 0.45), shoeEdge = shade(low, 0.3);
  const hc = look.hairColor, hcEdge = shade(hc, 0.6);
  const cut = cuts();
  const upper = () => {
    ctx.translate(0, r.hip - r.lift);
    ctx.rotate(r.tilt);
  };
  const paintHair = (p: Path2D) => {
    if (hair.thin) ctx.globalAlpha = 0.62;
    paint(ctx, p, hc, hcEdge);
    ctx.globalAlpha = 1;
  };

  ctx.save();
  ctx.scale(dir, 1);

  if (hair.back || (hair.bun && view === FRONT && !hat)) {
    ctx.save();
    upper();
    ctx.translate(0, HEAD_Y);
    if (hair.back) paintHair(hair.back);
    if (hair.bun && view === FRONT && !hat) paint(ctx, oval(hair.bun.x, hair.bun.y, hair.bun.r, hair.bun.r * 0.92), hc, hcEdge);
    ctx.restore();
  }

  // legs, the far one darker in profile
  const legs = pose.base === 2 && view === BACK ? 0 : 2;
  for (let i = 0; i < legs; i++) {
    const far = view === SIDE && i === 0;
    limb(ctx, [r.hips[i], r.knees[i], r.feet[i]], 0.18, far ? shade(low, 0.82) : low, lowEdge);
    const fx = r.feet[i].x + (view === SIDE ? 0.04 : 0);
    paint(ctx, oval(fx, r.feet[i].y - 0.035, view === SIDE ? 0.125 : 0.1, 0.062), far ? shade(shoe, 0.85) : shoe, shoeEdge);
  }

  ctx.save();
  upper();
  if (pose.base === 2 && view === BACK) {
    const seat = new Path2D();
    seat.roundRect(-0.25, -0.02, 0.5, 0.14, 0.07);
    paint(ctx, seat, low, lowEdge);
  }
  const arm = (i: number, far: boolean) => {
    const s = r.shoulders[i], h = r.hands[i];
    const cloth = far ? shade(top, 0.74) : sleeve;
    if (longSleeve) limb(ctx, [s, h], 0.125, cloth, topEdge);
    else {
      limb(ctx, [s, h], 0.105, far ? shade(skin, 0.9) : skin, skinEdge);
      limb(ctx, [s, { x: (s.x + h.x) / 2, y: (s.y + h.y) / 2 }], 0.135, cloth, topEdge);
    }
    paint(ctx, oval(h.x, h.y, 0.068, 0.068), far ? shade(skin, 0.9) : skin, skinEdge);
    if (look.accessory === "star-lantern" && i === LANTERN_ARM[f4]) lantern(ctx, h, Math.sign(h.x) || 1, view === SIDE);
  };
  if (view === SIDE) arm(0, true);
  const body = view === SIDE ? torsoPath(-0.49, 0.05, 0.15, 0.18, -0.01) : torsoPath(-0.49, 0.05, 0.21, 0.27, 0);
  paint(ctx, body, top, topEdge);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = shade(top, 0.82);
  ctx.fillRect(-0.4, 0, 0.8, 0.1);
  ctx.restore();
  outfitOn(ctx, look, view, body, topEdge);
  shadeAway(ctx, body, dir, cut.torso);
  if (view === FRONT) {
    ctx.beginPath();
    ctx.ellipse(0, -0.48, 0.11, 0.06, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = topEdge;
    ctx.lineWidth = 0.022;
    ctx.stroke();
  }
  if (view === SIDE) arm(1, false);
  else {
    arm(0, false);
    arm(1, false);
  }
  ctx.restore();

  // the head
  ctx.save();
  upper();
  ctx.translate(0, HEAD_Y);
  const head = oval(0, 0, HX, HY);
  if (view === FRONT) {
    paint(ctx, oval(-0.365, 0.08, 0.06, 0.075), skin, skinEdge);
    paint(ctx, oval(0.365, 0.08, 0.06, 0.075), skin, skinEdge);
  } else if (view === SIDE) {
    paint(ctx, oval(0.365, 0.13, 0.034, 0.034), skin, skinEdge);
  }
  paint(ctx, head, skin, skinEdge);
  if (view !== BACK) {
    shadeAway(ctx, head, dir, cut.head);
    face(ctx, view, look, pose.blink);
  }
  ctx.save();
  if (hat) {
    ctx.beginPath();
    ctx.rect(-1, -0.08, 2, 2);
    ctx.clip();
  }
  paintHair(hair.front);
  ctx.restore();
  if (hair.bun && view !== FRONT && !hat) paint(ctx, oval(hair.bun.x, hair.bun.y, hair.bun.r, hair.bun.r * 0.92), hc, hcEdge);
  if (hair.bun && view === BACK && !hat) {
    ctx.strokeStyle = shade(look.top, 0.8);
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.ellipse(0, -0.02, 0.1, 0.03, 0, 0, Math.PI);
    ctx.stroke();
  }
  if (view === SIDE && (hair.ear || hat) && look.accessory !== "headphones") {
    paint(ctx, oval(-0.08, 0.09, 0.055, 0.075), skin, skinEdge);
    ctx.beginPath();
    ctx.arc(-0.075, 0.09, 0.03, -0.4 * Math.PI, 0.5 * Math.PI);
    ctx.strokeStyle = skinEdge;
    ctx.lineWidth = 0.02;
    ctx.stroke();
  }
  accessory(ctx, look, view, colors);
  ctx.restore();
  ctx.restore();

  // a highlight on the head's top left, outside the mirror so the light stays put
  ctx.save();
  ctx.translate(0, r.hip - r.lift);
  ctx.rotate(r.tilt * dir);
  ctx.translate(0, HEAD_Y);
  ctx.beginPath();
  ctx.ellipse(0, -0.02, 0.29, 0.28, 0, Math.PI + 0.5, Math.PI + 1.05);
  ctx.strokeStyle = GLOSS;
  ctx.lineWidth = 0.055;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

// the sprite cache

interface Sprite {
  c: HTMLCanvasElement;
  /** Device pixels per unit. */
  r: number;
  ox: number;
  oy: number;
}

// room for the tallest headwear (rabbit ears) and a star lantern held up in a raised hand
const SPRITE_LEFT = 1.05;
const SPRITE_W = 2.1;
const SPRITE_TOP = 2.4;
const SPRITE_H = 2.6;
const sprites = new Map<string, Sprite>();
let spriteColors: CampusColors | null = null;

function lookKey(l: AvatarLook) {
  return `${l.skin}${l.hair}${l.hairColor}${l.top}${l.bottom}${l.accessory}${l.outfit}`;
}

function spriteOf(look: AvatarLook, f4: number, pose: Pose, res: number, colors: CampusColors): Sprite {
  if (colors !== spriteColors || sprites.size > MAX_SPRITES) {
    sprites.clear();
    spriteColors = colors;
  }
  // scale buckets 25% apart, so zooming reuses sprites
  const b = Math.round(Math.log(Math.max(4, res)) / Math.log(1.25));
  const key = `${lookKey(look)}|${f4}|${pose.base}${pose.k}${pose.arms}${pose.w}${pose.blink ? 1 : 0}|${b}`;
  let sp = sprites.get(key);
  if (sp) return sp;
  const r = 1.25 ** b;
  const c = document.createElement("canvas");
  c.width = Math.ceil(SPRITE_W * r) + 2;
  c.height = Math.ceil(SPRITE_H * r) + 2;
  const ox = SPRITE_LEFT * r + 1, oy = SPRITE_TOP * r + 1;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.translate(ox, oy);
    ctx.scale(r, r);
    figure(ctx, look, f4, pose, colors);
  }
  sprites.set(key, (sp = { c, r, ox, oy }));
  return sp;
}

/** The nearest of the four drawn facings: 0 front (toward the camera), 1 back, 2 right, 3 left. */
function facingOf(yaw: number) {
  const x = Math.sin(yaw), z = Math.cos(yaw);
  if (Math.abs(z) >= Math.abs(x)) return z >= 0 ? 0 : 1;
  return x > 0 ? 2 : 3;
}

function poseOf(p: FlatPerson, t: number, seed: number): Pose {
  const base = p.sitting ? 2 : p.moving ? 1 : 0;
  const cycle = (((t * WALK_HZ + seed * 8) % 1) + 1) % 1;
  const cheer = !p.sitting && !!p.emote && p.emote.age >= 0 && p.emote.age < 1.1;
  const arms = cheer ? 2 : p.hand ? 1 : 0;
  const wave = (((t * 1.6 + seed * 4) % 1) + 1) % 1;
  return {
    base,
    k: base === 1 ? Math.floor(cycle * WALK_FRAMES) % WALK_FRAMES : 0,
    arms,
    w: arms === 1 ? Math.floor(wave * WAVE_FRAMES) % WAVE_FRAMES : 0,
    blink: base !== 1 && (((t + seed * 7.3) % 4.1) + 4.1) % 4.1 < 0.13,
  };
}

// placement, names

function viewerOf(people: FlatPerson[]) {
  for (const p of people) if (p.me) return p;
  return null;
}

function near(p: FlatPerson, me: FlatPerson | null, range: number) {
  if (!me || p.me) return true;
  const dx = p.x - me.x, dz = p.z - me.z;
  return dx * dx + dz * dz < range * range;
}

function hopOf(p: FlatPerson) {
  if (p.sitting || !p.emote || p.emote.age < 0 || p.emote.age >= 0.55) return 0;
  return Math.sin((p.emote.age / 0.55) * Math.PI) * 0.34;
}

/** How tall the figure stands on screen, in units, hat and hop included. */
function tallOf(p: FlatPerson) {
  const l = p.look;
  const crown = hatted(l) ? HAT_TOP[l.accessory] : Math.max(HAIR_TOP[l.hair] ?? 0.43, HAT_TOP[l.accessory] ?? 0);
  return (p.sitting ? -HIP_SIT : -HIP) - HEAD_Y + crown + hopOf(p);
}

/** Screen y of the top of the head; labels hang above it. */
function headY(cam: FlatFrame["cam"], p: FlatPerson) {
  return toScreen(cam, p.x, p.z, tallOf(p) / HEIGHT).y;
}

const nameSize = (s: number) => clamp(Math.round(s * 0.42), 11, 13);
const pillH = (size: number) => size + 8;

const names = new Map<string, { text: string; w: number }>();

/** A name cut to NAME_MAX_W px with an ellipsis, measured once per (size, name); ctx.font must already be set. */
function fitName(ctx: CanvasRenderingContext2D, name: string, size: number) {
  const key = `${size}|${name}`;
  let n = names.get(key);
  if (!n) {
    let text = name;
    let w = ctx.measureText(text).width;
    while (w > NAME_MAX_W && text.length > 1) {
      text = text.slice(0, -1);
      w = ctx.measureText(`${text.trimEnd()}…`).width;
    }
    if (text !== name) text = `${text.trimEnd()}…`;
    if (names.size > 500) names.clear();
    names.set(key, (n = { text, w }));
  }
  return n;
}

function overlaps(rects: number[], x: number, y: number, w: number, h: number) {
  for (let i = 0; i < rects.length; i += 4) {
    if (x < rects[i] + rects[i + 2] && x + w > rects[i] && y < rects[i + 1] + rects[i + 3] && y + h > rects[i + 1]) return true;
  }
  return false;
}

interface Slot extends FlatDrawable {
  p: FlatPerson | null;
  seed: number;
  /** Squared distance to the viewer, for label priority. */
  d: number;
  label: boolean;
  lx: number;
  ly: number;
  lw: number;
  text: string;
}

const slots: Slot[] = [];
const placed: Slot[] = [];
const nameRects: number[] = [];
let frame: FlatFrame | null = null;
let deviceRatio = 1;
const byNear = (a: Slot, b: Slot) => a.d - b.d;

function slotAt(i: number) {
  let sl = slots[i];
  if (!sl) {
    const made: Slot = { z: 0, p: null, seed: 0, d: 0, label: false, lx: 0, ly: 0, lw: 0, text: "", draw: () => drawPerson(made) };
    slots[i] = sl = made;
  }
  return sl;
}

// the radius changes every frame, so the ring is drawn on the context's own path instead of a new Path2D
function ring(ctx: CanvasRenderingContext2D, accent: string, t: number, s: number) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.58 + 0.06 * pulse, 0.25 + 0.025 * pulse, 0, 0, TAU);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.14 + 0.1 * pulse;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(0.06, 1.5 / s);
  ctx.globalAlpha = 0.55 + 0.35 * pulse;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

let groundShadow: [Path2D, Path2D] | null = null;

/** The contact shadow under a person on the ground; the two ovals at full size are built once, a hop draws smaller ones. */
function contactShadow(ctx: CanvasRenderingContext2D, k: number) {
  ctx.fillStyle = GROUND;
  if (k === 1) {
    groundShadow ??= [oval(0.05, 0.02, 0.36, 0.14), oval(0.03, 0.01, 0.22, 0.08)];
    ctx.fill(groundShadow[0]);
    ctx.fillStyle = GROUND_CORE;
    ctx.fill(groundShadow[1]);
    return;
  }
  ctx.beginPath();
  ctx.ellipse(0.05, 0.02, 0.36 * k, 0.14 * k, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = GROUND_CORE;
  ctx.beginPath();
  ctx.ellipse(0.03, 0.01, 0.22 * k, 0.08 * k, 0, 0, TAU);
  ctx.fill();
}

function drawPerson(sl: Slot) {
  const f = frame, p = sl.p;
  if (!f || !p) return;
  const { ctx, cam, colors, state } = f;
  const s = cam.scale, t = state.t;
  const { x: sx, y: sy } = toScreen(cam, p.x, p.z);
  const hop = hopOf(p);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(s, s);
  if (p.me) ring(ctx, colors.accent, t, s);
  if (p.mic === "speaking") ring(ctx, SPEAKING, t * 2.4, s);
  // contact shadow, a touch down-right of the feet, smaller while airborne
  const k = 1 - Math.min(0.4, hop);
  contactShadow(ctx, k);
  ctx.restore();

  const pose = poseOf(p, t, sl.seed);
  const sp = spriteOf(p.look, facingOf(p.facing), pose, s * deviceRatio, colors);
  const still = pose.base === 0;
  const breath = still ? 1 + 0.014 * Math.sin(t * 2.1 + sl.seed * 9) : 1;
  const shift = still ? 0.014 * Math.sin(t * 0.6 + sl.seed * 6) * s : 0;
  const px = s / sp.r;
  ctx.drawImage(sp.c, sx + shift - sp.ox * px, sy - hop * s - sp.oy * px * breath, sp.c.width * px, sp.c.height * px * breath);

  if (sl.label) drawName(f, sl);
}

function drawName(f: FlatFrame, sl: Slot) {
  const p = sl.p;
  if (!p) return;
  const { ctx, cam, colors } = f;
  const size = nameSize(cam.scale);
  const h = pillH(size);
  const label = font(700, size);
  const badge = p.hand ? h + 3 : 0;
  const x = sl.lx, y = sl.ly, px = x + badge;
  ctx.save();
  ctx.font = label;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = p.me ? colors.accent : PILL;
  ctx.beginPath();
  ctx.roundRect(px, y, sl.lw, h, h / 2);
  ctx.fill();
  ctx.fillStyle = p.look.top;
  ctx.beginPath();
  ctx.ellipse(px + 11, y + h / 2, 3.5, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = p.me ? colors.ink : "rgba(255,255,255,0.7)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = p.me ? colors.ink : "#ffffff";
  ctx.fillText(sl.text, px + 20, y + h / 2 + 0.5);
  if (p.hand) {
    ctx.fillStyle = p.me ? colors.paper : colors.accent;
    ctx.beginPath();
    ctx.ellipse(x + h / 2, y + h / 2, h / 2, h / 2, 0, 0, TAU);
    ctx.fill();
    ctx.font = `${Math.round(size * 0.95)}px ${EMOJI_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("✋", x + h / 2, y + h / 2 + 1);
  }
  if (p.mic && p.mic !== "off") drawMic(ctx, px + sl.lw + 3, y, h, p.mic);
  ctx.restore();
}

const SPEAKING = "#22c55e";

/** The microphone badge after a name: dark when on, green while speaking, red and struck through when the host muted it. */
function drawMic(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, mic: "on" | "speaking" | "muted") {
  const cx = x + h / 2, cy = y + h / 2, u = h / 16;
  ctx.fillStyle = mic === "speaking" ? "#16a34a" : mic === "muted" ? "#dc2626" : PILL;
  ctx.beginPath();
  ctx.ellipse(cx, cy, h / 2, h / 2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(1, 1.4 * u);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.roundRect(cx - 2.2 * u, cy - 5.5 * u, 4.4 * u, 7.5 * u, 2.2 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - 0.5 * u, 4.2 * u, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.moveTo(cx, cy + 3.7 * u);
  ctx.lineTo(cx, cy + 6 * u);
  ctx.stroke();
  if (mic === "muted") {
    ctx.beginPath();
    ctx.moveTo(cx - 5 * u, cy - 5 * u);
    ctx.lineTo(cx + 5 * u, cy + 5 * u);
    ctx.stroke();
  }
}

/**
 * Push one drawable per visible person (z = person.z) into `out`; the view sorts and draws them with the world's
 * standing things. Each draw paints the soft contact shadow, the chibi body, and the name pill above the head.
 * Names are placed here, the viewer first and then the nearest; one that would overlap a placed name is left out.
 */
export function standing(f: FlatFrame, out: FlatDrawable[]): void {
  const { ctx, cam, state } = f;
  frame = f;
  const m = ctx.getTransform();
  deviceRatio = Math.hypot(m.a, m.b) || 1;
  const s = cam.scale;
  const me = viewerOf(state.people);
  const mx = s + NAME_MAX_W / 2 + 24;
  const above = s * 2 + 40;
  let n = 0;
  for (const p of state.people) {
    const { x, y } = toScreen(cam, p.x, p.z);
    if (x < -mx || x > cam.w + mx || y < -s || y > cam.h + above) continue;
    const sl = slotAt(n++);
    sl.p = p;
    sl.z = p.z;
    sl.seed = seedOf(p.id);
    sl.d = p.me ? -1 : me ? (p.x - me.x) ** 2 + (p.z - me.z) ** 2 : p.z;
    sl.label = false;
    out.push(sl);
  }
  for (let i = n; i < slots.length; i++) slots[i].p = null;

  const all = s >= 12;
  placed.length = 0;
  for (let i = 0; i < n; i++) if (all || near(slots[i].p as FlatPerson, me, NAME_RANGE)) placed.push(slots[i]);
  placed.sort(byNear);
  nameRects.length = 0;
  const size = nameSize(s);
  const h = pillH(size);
  ctx.save();
  ctx.font = font(700, size);
  for (const sl of placed) {
    const p = sl.p as FlatPerson;
    const { x: sx } = toScreen(cam, p.x, p.z);
    const nm = fitName(ctx, p.name, size);
    const pw = nm.w + 29;
    const badge = (p.hand ? h + 3 : 0) + (p.mic && p.mic !== "off" ? h + 3 : 0);
    const x = Math.round(sx - (pw + badge) / 2);
    const y = Math.round(headY(cam, p) - 5 - h);
    if (overlaps(nameRects, x - 2, y - 1, pw + badge + 4, h + 2)) continue;
    nameRects.push(x - 2, y - 1, pw + badge + 4, h + 2);
    sl.label = true;
    sl.lx = x;
    sl.ly = y;
    sl.lw = pw;
    sl.text = nm.text;
  }
  ctx.restore();
}

// speech and the destination

const wraps = new Map<string, { lines: string[]; w: number }>();

function wrapped(ctx: CanvasRenderingContext2D, text: string, size: number, width: number) {
  const key = `${size}|${width}|${text}`;
  let out = wraps.get(key);
  if (!out) {
    const lines = wrap(ctx, text.trim() || "…", width, 2);
    let w = 0;
    for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
    if (wraps.size > 300) wraps.clear();
    wraps.set(key, (out = { lines, w: Math.min(w, width) }));
  }
  return out;
}

function bubblePath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, tx: number, tipY: number) {
  const tw = 6, by = y + h;
  const cx = clamp(tx, x + r + tw, x + w - r - tw);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, by, r);
  ctx.arcTo(x + w, by, x, by, r);
  ctx.lineTo(cx + tw, by);
  ctx.lineTo(clamp(tx, x + 4, x + w - 4), tipY);
  ctx.lineTo(cx - tw, by);
  ctx.arcTo(x, by, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const talkers: FlatPerson[] = [];
const bubbleRects: number[] = [];
const bubbleOf = new Map<string, number>();
const byAge = (a: FlatPerson, b: FlatPerson) => (a.bubble?.age ?? 0) - (b.bubble?.age ?? 0);

/** Drawn last, above everything: chat bubbles (2 lines at most, a tail at the speaker, fading in and out over 5.5 s; the newest win an overlap) and emotes (rising and fading over 2.2 s with a pop). */
export function drawSpeech(f: FlatFrame): void {
  const { ctx, cam, colors, state } = f;
  const s = cam.scale;
  const me = viewerOf(state.people);
  const mx = cam.w * 0.4 + s;
  const above = s * 2 + 140;
  const lift = 5 + pillH(nameSize(s)) + 3;

  talkers.length = 0;
  for (const p of state.people) {
    if (!p.bubble || p.bubble.age < 0 || p.bubble.age >= BUBBLE_LIFE || !near(p, me, CHAT_RANGE)) continue;
    const { x, y } = toScreen(cam, p.x, p.z);
    if (x < -mx || x > cam.w + mx || y < -s || y > cam.h + above) continue;
    talkers.push(p);
  }
  talkers.sort(byAge);
  bubbleRects.length = 0;
  bubbleOf.clear();

  ctx.save();
  const size = clamp(Math.round(s * 0.44), 12, 14);
  const lh = Math.round(size * 1.3);
  const padX = 11, padY = 7, tail = 7;
  const maxW = Math.min(220, cam.w * 0.62);
  ctx.font = font(600, size);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  for (const p of talkers) {
    const bubble = p.bubble;
    if (!bubble) continue;
    const { x: sx } = toScreen(cam, p.x, p.z);
    const tipY = headY(cam, p) - lift;
    const { lines, w } = wrapped(ctx, bubble.text, size, maxW - padX * 2);
    const bw = Math.max(44, Math.ceil(w) + padX * 2);
    const bh = lines.length * lh + padY * 2;
    const bx = Math.round(clamp(sx - bw / 2, 6, cam.w - 6 - bw));
    const by = Math.round(tipY - tail - bh);
    if (overlaps(bubbleRects, bx - 2, by - 2, bw + 4, bh + tail + 4)) continue;
    bubbleOf.set(p.id, bubbleRects.length);
    bubbleRects.push(bx - 2, by - 2, bw + 4, bh + tail + 4);

    const age = bubble.age;
    ctx.globalAlpha = clamp(Math.min(age / 0.18, (BUBBLE_LIFE - age) / 0.6), 0, 1);
    const k = 0.8 + 0.2 * easeOutBack(Math.min(1, age / 0.22));
    ctx.save();
    ctx.translate(sx, tipY);
    ctx.scale(k, k);
    ctx.translate(-sx, -tipY);
    const r = Math.min(12, bh / 2);
    bubblePath(ctx, bx, by + 2, bw, bh, r, sx, tipY + 2);
    ctx.fillStyle = BUBBLE_SHADOW;
    ctx.fill();
    bubblePath(ctx, bx, by, bw, bh, r, sx, tipY);
    ctx.fillStyle = colors.paper;
    ctx.fill();
    ctx.strokeStyle = BUBBLE_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = colors.ink;
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], bx + padX, by + padY + lh * (i + 0.5) + 0.5, bw - padX * 2);
    ctx.restore();
  }

  const esize = clamp(Math.round(s * 0.95), 20, 32);
  ctx.font = `${esize}px ${EMOJI_FONT}`;
  ctx.textAlign = "center";
  for (const p of state.people) {
    const emote = p.emote;
    if (!emote || emote.age < 0 || emote.age >= EMOTE_LIFE || !near(p, me, EMOTE_RANGE)) continue;
    const { x: sx, y: sy } = toScreen(cam, p.x, p.z);
    if (sx < -esize || sx > cam.w + esize || sy < -s || sy > cam.h + above) continue;
    const age = emote.age;
    const k = age / EMOTE_LIFE;
    const at = bubbleOf.get(p.id);
    // beside the bubble when one is showing, else just above the name
    const ex = at === undefined ? sx : bubbleRects[at] + bubbleRects[at + 2] + esize * 0.3;
    const ey = at === undefined ? headY(cam, p) - lift - esize * 0.5 : bubbleRects[at + 1] + bubbleRects[at + 3] * 0.5;
    const rise = (1 - (1 - k) ** 3) * Math.max(18, s * 0.8);
    const pop = age < 0.3 ? 0.3 + 0.7 * easeOutBack(age / 0.3) : 1;
    ctx.globalAlpha = clamp(Math.min(age / 0.12, (EMOTE_LIFE - age) / 0.5), 0, 1);
    ctx.save();
    ctx.translate(ex, ey - rise);
    ctx.rotate(Math.sin(age * 10) * 0.08 * (1 - k));
    ctx.scale(pop, pop);
    ctx.fillText(emote.emoji, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/** The destination the viewer is walking to (`f.state.target`): an expanding ring on the ground and a bobbing pin, in the accent colour. Nothing when target is null. */
export function drawTarget(f: FlatFrame): void {
  const target = f.state.target;
  if (!target) return;
  const { ctx, cam, colors, state } = f;
  const { x, y } = toScreen(cam, target.x, target.z);
  const s = cam.scale, t = state.t;
  const base = Math.max(6, s * 0.28);
  if (x < -base * 3 || x > cam.w + base * 3 || y < -base * 6 || y > cam.h + base * 3) return;
  const accent = colors.accent;
  const deep = shade(accent, 0.68);

  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.ellipse(x, y, base * 1.1, base * 0.46, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = accent;
  for (let i = 0; i < 2; i++) {
    const k = (t * 0.9 + i * 0.5) % 1;
    const r = base * (0.6 + k * 2);
    ctx.globalAlpha = (1 - k) * 0.85;
    ctx.lineWidth = 1 + 2 * (1 - k);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU);
    ctx.stroke();
  }

  const pr = Math.max(7, s * 0.3);
  const hover = Math.abs(Math.sin(t * 3.2)) * Math.max(3, s * 0.15);
  ctx.globalAlpha = 0.25 * (1 - hover / (pr * 2));
  ctx.fillStyle = GROUND;
  ctx.beginPath();
  ctx.ellipse(x + pr * 0.1, y, pr * 0.6, pr * 0.24, 0, 0, TAU);
  ctx.fill();

  const tipY = y - hover;
  const cy = tipY - pr * 1.9;
  const a = Math.acos(1 / 1.9);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(x, tipY);
  ctx.arc(x, cy, pr, Math.PI / 2 - a, Math.PI / 2 + a, true);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = deep;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.fillStyle = colors.paper;
  ctx.beginPath();
  ctx.ellipse(x, cy, pr * 0.42, pr * 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

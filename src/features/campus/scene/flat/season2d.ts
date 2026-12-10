import type { SeasonKind } from "../look";
import { GOLD, paintBanner, paintBoard, paintPennant, paintScroll, signCanvas } from "../season-signs";
import { toScreen, type FlatDrawable, type FlatFrame, type FlatProp } from "./types";
import {
  ball, behind, box, buntingSpans, cone, cyl, drawThing, edge, face, glow, paint, part, poly, rgba, seeded, seen, setView, shade, thing, worldSpace, Y,
  type Ctx, type Part, type Thing,
} from "./world2d";

/**
 * A season's decor in the 2D view, drawn from the props the 3D builder recorded (`season.ts`): standing pieces sort
 * with people like the rest of the world, the garland hangs under the bunting, and Noel adds light snow. Cheap on
 * purpose: every piece is a cached sprite, the garland a few dozen shapes, the snow a hundred dots.
 */

type SeasonProp = Extract<FlatProp, { kind: "season" }>;
const TAU = Math.PI * 2;
const DARK = "#1f2236";

// read once and kept live: asked every frame
const motion = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;
const still = () => !!motion?.matches;

/** A soft contact shadow under a piece, since the season's pieces are not on the painted ground. */
function shadow(g: Ctx, rx: number, rz: number, dx = 0.25, dz = 0.15) {
  g.fillStyle = rgba(DARK, 0.16);
  g.beginPath();
  g.ellipse(dx, dz, rx, rz, 0, 0, TAU);
  g.fill();
}

/** A five-pointed star path centred on (x, y). */
function star(g: Ctx, x: number, y: number, outer: number, inner: number, rot = 0) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + rot + (i / 10) * TAU, r = i % 2 ? inner : outer;
    if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
}

/** A sign's canvas drawn flat on a south face at depth `z`, from height y0 to y1 and x0 to x1. */
function sign(g: Ctx, c: HTMLCanvasElement, x0: number, x1: number, z: number, y0: number, y1: number) {
  g.drawImage(c, x0, Y(z, y1), x1 - x0, (y1 - y0) * 0.8);
}

// ---- the art of each piece (base at the origin, like world2d's) -----------------------------------------------

const PINE = ["#2f7d4f", "#3b9460", "#2a6e47", "#46a36b"];
const BAUBLES = ["#e5484d", "#f5c542", "#4f8fe8", "#f2f0ea", "#b46ae8"];
const TIERS = [[2.0, 1.9, 0.75], [1.6, 1.7, 1.75], [1.2, 1.5, 2.65], [0.8, 1.3, 3.45]] as const;

function treeArt(g: Ctx, gifts: boolean) {
  shadow(g, 2.3, 1.1);
  cyl(g, 0, 0, 0, 1.1, 0.4, "#b8322a", 1.0);
  g.strokeStyle = GOLD;
  g.lineWidth = 0.06;
  g.beginPath();
  g.ellipse(0, Y(0, 0.36), 1.02, 0.5, 0, 0.05, Math.PI - 0.05);
  g.stroke();
  TIERS.forEach(([r, h, y0], i) => {
    const by = Y(0, y0 + 0.1), ty = Y(0, y0 + h), my = (by + ty) / 2, color = PINE[i];
    const tier = () => {
      g.beginPath();
      g.moveTo(-r, by);
      g.quadraticCurveTo(0, by + r * 0.42, r, by);
      g.quadraticCurveTo(r * 0.4, my, 0.07, ty + 0.05);
      g.quadraticCurveTo(0, ty - 0.06, -0.07, ty + 0.05);
      g.quadraticCurveTo(-r * 0.4, my, -r, by);
      g.closePath();
    };
    tier();
    g.fillStyle = color;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = shade(color, -0.16);
    g.fillRect(0.05, ty - 1, r + 1, by - ty + 2);
    g.fillStyle = shade(color, 0.16);
    g.beginPath();
    g.moveTo(-r * 0.75, by);
    g.quadraticCurveTo(-r * 0.35, my, -0.06, ty + 0.25);
    g.lineTo(-0.25, by + 0.1);
    g.closePath();
    g.fill();
    g.restore();
    tier();
    g.strokeStyle = edge(color);
    g.lineWidth = 0.05;
    g.stroke();
    const n = [6, 5, 4, 2][i];
    for (let j = 0; j < n; j++) {
      const x = -r * 0.72 + (j + 0.5) * ((r * 1.44) / n);
      ball(g, x, by + r * 0.42 * (1 - (x / r) ** 2) - 0.2, 0.12, BAUBLES[(i + j) % BAUBLES.length]);
    }
  });
  star(g, 0, Y(0, 4.98), 0.5, 0.21);
  paint(g, "#ffd34d", "#b8860b", 0.05);
  if (!gifts) return;
  const presents: [number, number, number, number, number, string, string][] = [
    [-2.05, -0.2, 0.5, 0.45, 0.5, "#f5c542", "#b46ae8"], [2.0, 0.15, 0.6, 0.5, 0.6, "#b46ae8", "#f5c542"],
    [-1.5, 1.2, 0.6, 0.5, 0.55, "#e5484d", "#f5c542"], [1.35, 1.3, 0.55, 0.65, 0.5, "#4f8fe8", "#ffffff"], [0.1, 1.9, 0.7, 0.4, 0.6, "#46a36b", "#e5484d"],
  ];
  for (const [x, z, w, h, d, c, ribbon] of presents) {
    box(g, x, z, 0, w, d, h, c);
    face(g, x - 0.05, x + 0.05, z + d / 2, 0, h, ribbon, edge(ribbon));
    g.fillStyle = ribbon;
    g.beginPath();
    g.ellipse(x - 0.09, Y(z, h) - 0.02, 0.1, 0.06, -0.4, 0, TAU);
    g.ellipse(x + 0.09, Y(z, h) - 0.02, 0.1, 0.06, 0.4, 0, TAU);
    g.fill();
  }
}

/** The twinkling lights on a tree, on its front: x, screen y (units) and a colour index. */
const LIGHTS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 40; i++) {
    const t = (i + 0.5) / 40, y = 0.9 + t * 3.75, a = t * TAU * 4.2;
    const tier = [...TIERS].reverse().find(([, , y0]) => y >= y0 + 0.05) ?? TIERS[0];
    const r = tier[0] * (1 - (y - tier[2]) / tier[1]);
    if (Math.cos(a) > -0.1) out.push([Math.sin(a) * r, Y(Math.cos(a) * r * 0.5, y), i % 4]);
  }
  return out;
})();
const LIGHT_COLORS = ["#ffc93c", "#ff5a5a", "#4fd36a", "#4f9dff"];

function snowmanArt(g: Ctx) {
  const snow = "#f7fbff", line = "#b9c3d6", coal = "#2b2340";
  shadow(g, 1.25, 0.6, 0.15, 0.05);
  g.beginPath();
  g.ellipse(0, 0, 1.15, 0.5, 0, 0, TAU);
  paint(g, snow, line);
  for (const [y, r] of [[0.68, 0.75], [1.6, 0.55], [2.3, 0.4]] as const) ball(g, 0, Y(0, y), r, snow);
  for (const y of [1.45, 1.7, 1.95]) {
    g.beginPath();
    g.arc(0, Y(0.4, y), 0.055, 0, TAU);
    g.fillStyle = coal;
    g.fill();
  }
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(s * 0.13, Y(0.3, 2.38), 0.05, 0, TAU);
    g.fillStyle = coal;
    g.fill();
  }
  poly(g, [0, Y(0.3, 2.32), 0.36, Y(0.3, 2.26), 0, Y(0.3, 2.22)]);
  paint(g, "#f08a24", "#b35d10", 0.03);
  g.beginPath();
  g.ellipse(0, Y(0, 2.0), 0.42, 0.13, 0, 0, TAU);
  paint(g, "#e5484d", edge("#e5484d"));
  face(g, 0.12, 0.3, 0.35, 1.55, 1.98, "#e5484d");
  cyl(g, 0, 0, 2.6, 0.48, 0.05, coal);
  cyl(g, 0, 0, 2.62, 0.3, 0.5, coal, 0.3);
  face(g, -0.31, 0.31, 0.3, 2.66, 2.76, "#e5484d");
  g.strokeStyle = "#7a4e2d";
  g.lineWidth = 0.06;
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(s * 0.5, Y(0, 1.7));
    g.lineTo(s * 1.15, Y(0, 2.15));
    g.moveTo(s * 0.98, Y(0, 2.03));
    g.lineTo(s * 1.08, Y(0, 2.32));
  }
  g.stroke();
}

const BLOSSOM: Record<string, string[]> = {
  mai: ["#ffd43b", "#ffc61a", "#ffe066", "#ffb703"],
  peach: ["#f7a1c4", "#f483b0", "#ffc4dc", "#fbd3e6"],
};
function blossomArt(g: Ctx, tone: string, big: boolean, seed: number) {
  const rnd = seeded(seed);
  const petals = BLOSSOM[tone] ?? BLOSSOM.mai;
  const pot = tone === "peach" ? "#9c2f24" : "#2f5fb3", band = tone === "peach" ? GOLD : "#f2f0ea";
  shadow(g, 1.3, 0.6);
  cyl(g, 0, 0, 0, 0.62, 0.85, pot, 0.82);
  g.strokeStyle = band;
  g.lineWidth = 0.07;
  g.beginPath();
  g.ellipse(0, Y(0, 0.78), 0.8, 0.4, 0, 0.1, Math.PI - 0.1);
  g.moveTo(0.7, Y(0, 0.38));
  g.ellipse(0, Y(0, 0.38), 0.7, 0.34, 0, 0.1, Math.PI - 0.1);
  g.stroke();
  g.beginPath();
  g.ellipse(0, Y(0, 0.85), 0.74, 0.36, 0, 0, TAU);
  paint(g, "#5a3d2b", "#3b281b", 0.04);
  const tips: [number, number, number][] = big
    ? [[-0.55, 2.6, -0.9], [1.15, 3.15, -0.2], [0.15, 3.85, 0.1], [-1.2, 3.0, 0.3], [-0.25, 3.35, 0.95], [0.75, 2.55, 0.85]]
    : [[-0.2, 2.6, -0.75], [0.9, 2.9, -0.15], [0.05, 3.35, 0.2], [-0.95, 2.75, 0.2], [0.45, 2.45, 0.7]];
  const wood = "#6b4a35";
  g.lineCap = "round";
  g.strokeStyle = shade(wood, -0.3);
  g.lineWidth = 0.2;
  g.beginPath();
  g.moveTo(0, Y(0, 0.85));
  g.quadraticCurveTo(-0.1, Y(0, 1.6), 0.12, Y(0, 2.1));
  g.stroke();
  g.strokeStyle = wood;
  g.lineWidth = 0.13;
  g.stroke();
  for (const [x, y, z] of tips) {
    g.beginPath();
    g.moveTo(0.12, Y(0, 2.1));
    g.quadraticCurveTo((0.12 + x) / 2 - 0.1, (Y(0, 2.1) + Y(z, y)) / 2, x, Y(z, y));
    g.strokeStyle = wood;
    g.lineWidth = 0.07;
    g.stroke();
  }
  // a soft haze of colour under each cluster, so the crown reads as full from afar
  g.fillStyle = rgba(petals[2], 0.45);
  g.beginPath();
  for (const [x, y, z] of tips) {
    g.moveTo(x + 0.62, Y(z, y));
    g.ellipse(x, Y(z, y), 0.62, 0.5, 0, 0, TAU);
  }
  g.fill();
  for (const [x, y, z] of tips) {
    const cy = Y(z, y);
    for (let i = 0; i < (big ? 30 : 24); i++) {
      const a = rnd() * TAU, d = 0.08 + rnd() * 0.55;
      const px = x + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.75;
      const green = rnd() < 0.1;
      const c = green ? "#7cb342" : petals[Math.floor(rnd() * petals.length)];
      g.beginPath();
      g.arc(px, py, green ? 0.08 : 0.12 + rnd() * 0.07, 0, TAU);
      paint(g, c, edge(c), 0.025);
    }
  }
  if (!big) return;
  for (const [x, y, z] of [[-0.9, 2.55, 0.55], [0.85, 2.6, 0.6], [0.3, 3.2, 0.7], [-0.4, 3.0, 0.8]] as const) {
    g.beginPath();
    g.rect(x - 0.1, Y(z, y) - 0.12, 0.2, 0.24);
    paint(g, "#d62f26", "#8f1d16", 0.03);
    g.beginPath();
    g.arc(x, Y(z, y) - 0.02, 0.04, 0, TAU);
    g.fillStyle = GOLD;
    g.fill();
  }
}

/** A red lantern hanging from (x, y), `s` its size; drawn into sprites and along the garland. */
function lantern(g: Ctx, x: number, y: number, s: number, body = "#d62f26", cap = GOLD) {
  g.strokeStyle = "#3a2a1f";
  g.lineWidth = 0.025 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y + 0.14 * s);
  g.stroke();
  g.beginPath();
  g.rect(x - 0.12 * s, y + 0.12 * s, 0.24 * s, 0.07 * s);
  paint(g, cap, edge(cap), 0.025 * s);
  g.beginPath();
  g.ellipse(x, y + 0.42 * s, 0.24 * s, 0.26 * s, 0, 0, TAU);
  const grad = g.createRadialGradient(x - 0.08 * s, y + 0.34 * s, 0.02 * s, x, y + 0.42 * s, 0.26 * s);
  grad.addColorStop(0, shade(body, 0.35));
  grad.addColorStop(1, body);
  paint(g, grad, edge(body), 0.03 * s);
  g.beginPath();
  g.rect(x - 0.11 * s, y + 0.65 * s, 0.22 * s, 0.06 * s);
  paint(g, cap, edge(cap), 0.025 * s);
  g.strokeStyle = body;
  g.lineWidth = 0.05 * s;
  g.beginPath();
  g.moveTo(x, y + 0.71 * s);
  g.lineTo(x, y + 0.92 * s);
  g.stroke();
}

function coupletArt(g: Ctx, text: string[]) {
  const post = "#7a1f1a";
  shadow(g, 3.2, 0.5, 0.2, 0.1);
  for (const s of [-1, 1]) {
    box(g, s * 2.7, 0, 0, 0.5, 0.5, 0.3, "#cfc3a5");
    box(g, s * 2.7, 0, 0.3, 0.22, 0.22, 4.2, post);
    const scroll = signCanvas(`scroll|${text[s < 0 ? 1 : 2]}`, 150, 572, (c, w, h) => paintScroll(c, w, h, text[s < 0 ? 1 : 2] ?? ""));
    sign(g, scroll, s * 2.7 - 0.38, s * 2.7 + 0.38, 0.15, 1.19, 4.09);
    for (const y of [1.15, 4.12]) {
      g.beginPath();
      g.rect(s * 2.7 - 0.44, Y(0.16, y) - 0.05, 0.88, 0.1);
      paint(g, "#a8762e", edge("#a8762e"), 0.03);
    }
  }
  box(g, 0, 0, 4.49, 6.2, 0.34, 0.26, post);
  box(g, 0, 0, 4.75, 6.6, 0.5, 0.1, GOLD);
  const top = signCanvas(`top|${text[0]}`, 640, 116, (c, w, h) => paintBanner(c, w, h, text[0] ?? ""));
  sign(g, top, -2.05, 2.05, 0.17, 3.73, 4.47);
  for (const s of [-1, 1]) lantern(g, s * 2.05, Y(0.1, 4.45), 0.85);
}

function lionArt(g: Ctx) {
  const red = "#e0362c", yellow = "#f6c343", white = "#fff6dc", green = "#3fae5a";
  shadow(g, 1.6, 0.9, 0.2, -0.2);
  box(g, 0, -0.9, 0, 1.7, 1.4, 0.75, red);
  for (const z of [-0.45, -0.9, -1.35]) face(g, -0.85, 0.85, z + 0.7, 0.62, 0.72, yellow);
  box(g, 0, 0.25, 0, 1.9, 1.4, 0.5, "#8e2a1f");
  face(g, -0.95, 0.95, 0.95, 0.44, 0.52, yellow);
  const hy = Y(0.25, 1.42);
  for (const s of [-1, 1]) {
    poly(g, [s * 0.62, hy - 0.45, s * 1.05, hy - 0.95, s * 0.95, hy - 0.35]);
    paint(g, green, edge(green));
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    ball(g, Math.cos(a) * 1.0, hy + Math.sin(a) * 0.72, 0.13, i % 2 ? white : yellow);
  }
  g.beginPath();
  g.ellipse(0, hy, 0.98, 0.78, 0, 0, TAU);
  const grad = g.createRadialGradient(-0.3, hy - 0.3, 0.1, 0, hy, 1.0);
  grad.addColorStop(0, shade(red, 0.25));
  grad.addColorStop(1, shade(red, -0.1));
  paint(g, grad, edge(red));
  poly(g, [-0.13, hy - 0.62, 0.13, hy - 0.62, 0.04, hy - 1.05]);
  paint(g, yellow, edge(yellow));
  g.beginPath();
  g.ellipse(0, hy - 0.45, 0.55, 0.26, 0, 0, TAU);
  paint(g, yellow, edge(yellow));
  g.beginPath();
  g.arc(0, hy - 0.47, 0.11, 0, TAU);
  paint(g, "#dfe6ee", "#8f98a6", 0.03);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 0.34, hy - 0.14, 0.2, 0.18, 0, 0, TAU);
    paint(g, white, "#b9b1a0", 0.04);
    g.beginPath();
    g.arc(s * 0.34 + 0.02, hy - 0.12, 0.09, 0, TAU);
    g.fillStyle = "#1f1a2e";
    g.fill();
    ball(g, s * 0.66, hy + 0.2, 0.22, green);
    for (let i = 0; i < 3; i++) ball(g, s * (0.2 + i * 0.13), hy - 0.33 - (i === 1 ? 0.03 : 0), 0.08, white);
  }
  ball(g, 0, hy + 0.12, 0.18, "#f48fb1");
  g.beginPath();
  g.ellipse(0, hy + 0.48, 0.58, 0.24, 0, 0, TAU);
  paint(g, yellow, edge(yellow));
  g.beginPath();
  g.rect(-0.32, hy + 0.32, 0.64, 0.07);
  paint(g, white, "#b9b1a0", 0.02);
  g.strokeStyle = white;
  g.lineWidth = 0.08;
  g.beginPath();
  for (const x of [-0.22, 0, 0.22]) {
    g.moveTo(x, hy + 0.7);
    g.lineTo(x + 0.03, hy + 1.05);
  }
  g.stroke();
}

function drumArt(g: Ctx) {
  shadow(g, 1.0, 0.55);
  g.strokeStyle = "#7a4e2d";
  g.lineWidth = 0.09;
  g.beginPath();
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
    g.moveTo(x * 1.2, Y(z * 1.2, 0));
    g.lineTo(x * 0.8, Y(z * 0.8, 0.6));
  }
  g.stroke();
  cyl(g, 0, 0, 0.55, 0.82, 0.9, "#c0392b");
  g.strokeStyle = GOLD;
  g.lineWidth = 0.07;
  g.beginPath();
  g.ellipse(0, Y(0, 0.57), 0.82, 0.82, 0, 0.05, Math.PI - 0.05);
  g.stroke();
  g.beginPath();
  g.arc(0, Y(0, 1.45), 0.79, 0, TAU);
  paint(g, "#f3e3c3", "#b8a27a", 0.04);
  g.beginPath();
  g.arc(0, Y(0, 1.45), 0.4, 0, TAU);
  g.strokeStyle = "#d62f26";
  g.lineWidth = 0.04;
  g.stroke();
  g.strokeStyle = "#a8762e";
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(-0.5, Y(0, 1.45) - 0.3);
  g.lineTo(0.35, Y(0, 1.45) + 0.25);
  g.moveTo(0.5, Y(0, 1.45) - 0.3);
  g.lineTo(-0.35, Y(0, 1.45) + 0.25);
  g.stroke();
}

const STAR_TONES = ["#e5372b", "#f5b82e"];
function starPoleArt(g: Ctx, tone: number) {
  shadow(g, 0.5, 0.25);
  cyl(g, 0, 0, 0, 0.22, 0.15, "#cfc3a5", 0.18);
  cyl(g, 0, 0, 0.15, 0.05, 2.9, "#c9b458", 0.04);
  const y = Y(0, 3.32), c = STAR_TONES[tone % 2];
  g.strokeStyle = STAR_TONES[(tone + 1) % 2];
  g.lineWidth = 0.05;
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(s * 0.33, y + 0.3);
    g.lineTo(s * 0.34, y + 0.62);
  }
  g.stroke();
  star(g, 0, y, 0.58, 0.25, 0.1);
  paint(g, c, edge(c), 0.05);
  star(g, -0.02, y - 0.01, 0.3, 0.13, 0.1);
  g.fillStyle = "#fff1b0";
  g.fill();
}

function countdownArt(g: Ctx, text: string[]) {
  const wood = "#8e5b3d";
  shadow(g, 2.3, 0.45, 0.2, 0.1);
  for (const s of [-1, 1]) {
    box(g, s * 1.85, 0, 0, 0.5, 0.6, 0.1, wood);
    box(g, s * 1.85, 0, 0.1, 0.16, 0.16, 3.0, wood);
  }
  box(g, 0, 0, 0.83, 3.9, 0.14, 2.45, wood);
  const board = signCanvas(`board|${text.join("|")}`, 700, 420, (c, w, h) => paintBoard(c, w, h, text));
  sign(g, board, -1.78, 1.78, 0.08, 0.99, 3.11);
  box(g, 0, 0.12, 0.75, 3.6, 0.24, 0.06, wood);
  const cy = Y(0, 3.62);
  for (const s of [-1, 1]) ball(g, s * 0.22, cy - 0.3, 0.11, GOLD);
  g.beginPath();
  g.arc(0, cy, 0.34, 0, TAU);
  paint(g, "#e5484d", edge("#e5484d"));
  g.beginPath();
  g.arc(0, cy, 0.26, 0, TAU);
  paint(g, "#fff8e7", "#c9bfa6", 0.03);
  g.strokeStyle = "#2b2340";
  g.lineWidth = 0.035;
  g.beginPath();
  g.moveTo(0, cy);
  g.lineTo(0, cy - 0.17);
  g.moveTo(0, cy);
  g.lineTo(0.12, cy + 0.02);
  g.stroke();
}

function bannerArt(g: Ctx, tone: number, text: string) {
  shadow(g, 0.5, 0.25);
  cyl(g, 0, 0, 0, 0.24, 0.16, "#cfc3a5", 0.2);
  cyl(g, 0, 0, 0.16, 0.06, 4.2, "#e8e2d4", 0.05);
  ball(g, 0, Y(0, 4.42), 0.12, GOLD);
  g.beginPath();
  g.rect(-0.53, Y(0.07, 4.05) - 0.03, 1.06, 0.06);
  paint(g, "#e8e2d4", edge("#e8e2d4"), 0.02);
  const c = signCanvas(`pennant|${tone}|${text}`, 150, 440, (ctx, w, h) => paintPennant(ctx, w, h, text, tone));
  sign(g, c, -0.46, 0.46, 0.1, 1.33, 4.03);
}

function pencilArt(g: Ctx) {
  shadow(g, 0.75, 0.35);
  cyl(g, 0, 0, 0, 0.7, 0.2, "#cfc3a5", 0.6);
  cyl(g, 0, 0, 0.2, 0.36, 0.35, "#f28da0");
  cyl(g, 0, 0, 0.53, 0.375, 0.26, "#cfd6df");
  cyl(g, 0, 0, 0.79, 0.36, 2.4, "#f6c22b");
  g.strokeStyle = rgba("#a87f12", 0.6);
  g.lineWidth = 0.03;
  g.beginPath();
  for (const x of [-0.18, 0.18]) {
    g.moveTo(x, Y(0, 0.85));
    g.lineTo(x, Y(0, 3.15));
  }
  g.stroke();
  cone(g, 0, 0, 3.19, 0.36, 0.62, "#f0c9a0", 6);
  cone(g, 0, 0, 3.62, 0.13, 0.22, "#3b3b48", 6);
}

function booksArt(g: Ctx) {
  shadow(g, 0.95, 0.5);
  const stack: [number, number, string, number][] = [[0.0, 1.35, "#d9483b", 0.15], [0.33, 1.2, "#3f7fe0", -0.2], [0.63, 1.05, "#3fae73", 0.35]];
  for (const [y, w, c, yaw] of stack) {
    box(g, 0, 0, y, w, w * 0.72, 0.3, c, yaw);
    box(g, 0.05, 0, y + 0.03, w - 0.1, w * 0.72 - 0.05, 0.24, "#fff8e7", yaw);
  }
  ball(g, 0.1, Y(0.05, 1.12), 0.18, "#e5484d");
  poly(g, [0.12, Y(0.05, 1.3), 0.28, Y(0.05, 1.42), 0.18, Y(0.05, 1.3)]);
  paint(g, "#6cbf5a", edge("#6cbf5a"), 0.02);
}

// ---- parts and things, kept per props array -------------------------------------------------------------------

function partOf(p: SeasonProp): Part {
  const tone = p.tone ?? "", text = p.text ?? [];
  switch (p.item) {
    case "xmas-tree": {
      const gifts = p.s > 0.8;
      return part(`s|tree|${gifts}`, -2.5, -4.75, 2.5, gifts ? 2.4 : 1.2, (g) => treeArt(g, gifts), 1.2);
    }
    case "snowman": return part("s|snowman", -1.4, -3.2, 1.4, 0.7, snowmanArt);
    case "mai-tree": return part("s|mai", -2.0, -3.9, 2.0, 1.2, (g) => blossomArt(g, "mai", true, 11));
    case "blossom-pot": {
      const seed = Math.round(p.x * 7 + p.z * 3);
      return part(`s|pot|${tone}|${seed}`, -1.7, -3.4, 1.7, 1.0, (g) => blossomArt(g, tone, false, seed));
    }
    case "couplet": return part(`s|couplet|${text.join("|")}`, -3.5, -4.25, 3.5, 0.7, (g) => coupletArt(g, text));
    case "lion": return part("s|lion", -1.7, -2.55, 1.7, 1.4, lionArt);
    case "drum": return part("s|drum", -1.2, -2.1, 1.2, 0.9, drumArt);
    case "star-pole": return part(`s|star|${tone}`, -0.85, -3.25, 0.85, 0.4, (g) => starPoleArt(g, Number(tone)));
    case "countdown": return part(`s|board|${text.join("|")}`, -2.4, -3.35, 2.4, 0.6, (g) => countdownArt(g, text));
    case "banner-pole": return part(`s|banner|${tone}|${text[0] ?? ""}`, -0.75, -3.75, 0.75, 0.4, (g) => bannerArt(g, Number(tone), text[0] ?? ""));
    case "pencil": return part("s|pencil", -0.9, -3.15, 0.9, 0.6, pencilArt);
    case "books": return part("s|books", -1.1, -1.4, 1.1, 0.8, booksArt);
  }
}

const thingsCache = new WeakMap<FlatProp[], { things: Thing[]; season: SeasonKind | null }>();
function seasonOf(props: FlatProp[]) {
  let d = thingsCache.get(props);
  if (d) return d;
  const things: Thing[] = [];
  let season: SeasonKind | null = null;
  for (const p of props) {
    if (p.kind === "festive") season = p.season;
    if (p.kind !== "season") continue;
    const th = thing(p.x, p.z, p.z, [partOf(p)], { sc: p.s, tall: p.item === "xmas-tree" || p.item === "mai-tree" || p.item === "couplet" });
    if (p.item === "xmas-tree") th.anim = (f) => treeLights(f, p.x, p.z, p.s);
    things.push(th);
  }
  d = { things, season };
  thingsCache.set(props, d);
  return d;
}

/** The tree's lights blink in turn, a few times a second; still for reduced motion. */
function treeLights(f: FlatFrame, x: number, z: number, s: number) {
  const { ctx, cam } = f, o = toScreen(cam, x, z), k = cam.scale * s;
  const tick = still() ? 0 : Math.floor(f.state.t * 4);
  const r = Math.max(1.2, 0.07 * k);
  for (let i = 0; i < LIGHTS.length; i++) {
    const [lx, ly, c] = LIGHTS[i];
    const on = Math.sin(tick * 0.9 + i * 2.1) > -0.3;
    ctx.globalAlpha = on ? 1 : 0.35;
    ctx.fillStyle = LIGHT_COLORS[c];
    ctx.beginPath();
    ctx.arc(o.x + lx * k, o.y + ly * k, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Pushes the season's pieces into `out`, sorted with people by their base like world2d's things. */
export function seasonStanding(f: FlatFrame, props: FlatProp[], out: FlatDrawable[]): void {
  const { things } = seasonOf(props);
  if (!things.length) return;
  setView(f.cam, 0.5);
  const me = f.state.people.find((p) => p.me) ?? null;
  for (const th of things) {
    if (!seen(th.x + (th.l + th.r) / 2, th.z + (th.t + th.b) / 2, Math.max(th.r - th.l, th.b - th.t) / 2)) continue;
    const fade = th.tall && behind(me, th);
    out.push({ z: th.key, draw: () => drawThing(f, th, fade) });
  }
}

// ---- the garland and the snow, above everything ---------------------------------------------------------------

const PAPER = ["#ff8a65", "#ffd54f", "#f48fb1", "#81d4fa", "#aed581"];
const BULBS = ["#ffc93c", "#ff5a5a", "#4fd36a", "#4f9dff", "#ff9f1c"];

/** Lanterns or lights along the bunting strings, then snow at Noel. Call after the world's sky. */
export function seasonSky(f: FlatFrame, props: FlatProp[]): void {
  const { season } = seasonOf(props);
  if (!season) return;
  const { ctx, cam, state } = f;
  const calm = still(), t = calm ? 0 : state.t;
  const spans = buntingSpans(props, state.area);
  if (season !== "exam" && spans.length) {
    setView(cam, 4);
    worldSpace(ctx, cam);
    const per = season === "noel" ? 12 : season === "tet" ? 3 : 4;
    const lights: [number, number, string][] = [];
    const bulbs: number[][] = BULBS.flatMap(() => [[], []]);
    let n = 0;
    for (let s = 0; s < spans.length; s += 6) {
      const ax = spans[s], ay = Y(spans[s + 1], spans[s + 2]), bx = spans[s + 3], by = Y(spans[s + 4], spans[s + 5]);
      if (!seen((ax + bx) / 2, (ay + by) / 2, Math.hypot(bx - ax, by - ay) / 2 + 2)) { n += per; continue; }
      const mx = (ax + bx) / 2, my = (ay + by) / 2 + 1.1;
      for (let j = 0; j < per; j++, n++) {
        const u = (j + 0.5) / per, v = 1 - u;
        const px = v * v * ax + 2 * v * u * mx + u * u * bx, py = v * v * ay + 2 * v * u * my + u * u * by;
        if (season === "noel") {
          // gathered per colour and state, then painted in one path each
          const on = calm || Math.sin(Math.floor(t * 4) * 0.9 + n * 2.1) > -0.3;
          bulbs[(n % BULBS.length) * 2 + (on ? 0 : 1)].push(px, py + 0.16);
          if (on && n % 2 === 0) lights.push([px, py + 0.16, BULBS[n % BULBS.length]]);
          continue;
        }
        ctx.save();
        ctx.translate(px, py + 0.04);
        ctx.rotate(Math.sin(t * 1.3 + n * 0.7) * 0.12);
        if (season === "tet") lantern(ctx, 0, 0, 1.25);
        else if (n % 2 === 0) lantern(ctx, 0, 0, 1.1, PAPER[(n / 2) % PAPER.length], "#7a5a2a");
        else {
          ctx.strokeStyle = "#3a2a1f";
          ctx.lineWidth = 0.02;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 0.16);
          ctx.stroke();
          const c = STAR_TONES[n % 2];
          star(ctx, 0, 0.5, 0.36, 0.15);
          paint(ctx, c, edge(c), 0.03);
        }
        lights.push([px, py + 0.6, season === "tet" ? "#ff8a65" : "#ffd54f"]);
        ctx.restore();
      }
    }
    bulbs.forEach((pts, i) => {
      if (!pts.length) return;
      const c = BULBS[i >> 1];
      ctx.globalAlpha = i % 2 ? 0.45 : 1;
      ctx.beginPath();
      for (let j = 0; j < pts.length; j += 2) {
        ctx.moveTo(pts[j] + 0.12, pts[j + 1]);
        ctx.arc(pts[j], pts[j + 1], 0.12, 0, TAU);
      }
      paint(ctx, c, edge(c), 0.03);
    });
    ctx.globalAlpha = 1;
    // a little warm light round each lantern
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = season === "noel" ? 0.35 : 0.18;
    for (const [x, y, c] of lights) {
      const s = season === "noel" ? 0.55 : 1.4;
      ctx.drawImage(glow(c), x - s / 2, y - s / 2, s, s);
    }
    ctx.restore();
  }
  if (season === "noel" && state.area === "plaza" && !calm) snow(ctx, cam.w, cam.h, state.t);
}

const FLAKES = (() => {
  const rnd = seeded(7);
  return Array.from({ length: 110 }, () => [rnd(), rnd(), 0.6 + rnd() * 0.8, rnd() * TAU] as const);
})();
/** Light snow in screen space: dots that drift down and sway, wrapping round the view. */
function snow(ctx: Ctx, w: number, h: number, t: number) {
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  for (const [sx, sy, k, ph] of FLAKES) {
    const x = (((sx * w + Math.sin(t * 0.6 + ph) * 14 + t * 6) % w) + w) % w;
    const y = (sy * h + t * 26 * k) % h;
    const r = 1.1 + k * 1.3;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
}


/**
 * The words on a season's signs, painted on a canvas: the 3D world packs them into one texture (`season.ts`), the 2D
 * view draws the same canvases into its sprites (`flat/season2d.ts`). No three.js here.
 */

const FONT = `"Be Vietnam Pro", "Plus Jakarta Sans Variable", system-ui, sans-serif`;
const font = (weight: number, px: number) => `${weight} ${Math.round(px)}px ${FONT}`;

/** Writes `text` centred in a box, shrunk until it fits `maxW`. */
function fit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, weight = 800) {
  let px = size;
  ctx.font = font(weight, px);
  while (px > 10 && ctx.measureText(text).width > maxW) ctx.font = font(weight, (px -= 2));
  ctx.fillText(text, x, y);
}

export const RED = "#c8261d", GOLD = "#f6cf5c";

/** A vertical scroll of the câu đối: red paper, a gold frame, one word per line. */
export function paintScroll(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, bg = RED, ink = GOLD) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(2, w * 0.04);
  ctx.strokeRect(w * 0.08, w * 0.08, w * 0.84, h - w * 0.16);
  const words = text.split(/\s+/).filter(Boolean);
  const step = (h - w * 0.5) / Math.max(1, words.length);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  words.forEach((word, i) => fit(ctx, word, w / 2, w * 0.25 + step * (i + 0.5), w * 0.76, Math.min(step * 0.62, w * 0.42)));
}

/** A banner with one line of words. */
export function paintBanner(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, bg = RED, ink = GOLD) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(2, h * 0.05);
  ctx.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fit(ctx, text, w / 2, h * 0.53, w - h * 0.6, h * 0.5);
}

/** The exam countdown: a chalkboard with a title, the days left in yellow chalk and a cheer. */
export function paintBoard(ctx: CanvasRenderingContext2D, w: number, h: number, lines: string[]) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#2f5f52");
  g.addColorStop(1, "#244a40");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let i = 0; i < 5; i++) ctx.fillRect(w * (0.1 + i * 0.17), h * 0.05, w * 0.12, h * 0.9);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  fit(ctx, lines[0] ?? "", w / 2, h * 0.2, w * 0.86, h * 0.13, 700);
  ctx.fillStyle = "#ffe27a";
  fit(ctx, lines[1] ?? "", w / 2, h * 0.5, w * 0.86, h * 0.3, 800);
  ctx.fillStyle = "#ffc2d6";
  fit(ctx, lines[2] ?? "", w / 2, h * 0.8, w * 0.86, h * 0.11, 700);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.66);
  ctx.lineTo(w * 0.7, h * 0.66);
  ctx.stroke();
}

/** Exam banners: red or blue cloth, one word per line, a swallowtail cut out at the bottom. */
export const BANNER_TONES = [{ bg: "#d6372d", ink: "#ffe08a" }, { bg: "#2f6fd6", ink: "#ffffff" }];
export function paintPennant(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, tone: number) {
  const t = BANNER_TONES[tone % 2];
  const cut = w * 0.45;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w / 2, h - cut);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = t.bg;
  ctx.fill();
  ctx.strokeStyle = t.ink;
  ctx.lineWidth = Math.max(2, w * 0.05);
  ctx.strokeRect(w * 0.1, w * 0.1, w * 0.8, h - cut - w * 0.15);
  const words = text.split(/\s+/).filter(Boolean);
  const step = (h - cut - w * 0.4) / Math.max(1, words.length);
  ctx.fillStyle = t.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  words.forEach((word, i) => fit(ctx, word.toLocaleUpperCase("vi"), w / 2, w * 0.2 + step * (i + 0.5), w * 0.74, Math.min(step * 0.55, w * 0.32)));
}

const canvases = new Map<string, HTMLCanvasElement>();
/** A sign painted once at `w`×`h` pixels and kept by `key`, for the 2D view. */
export function signCanvas(key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  let c = canvases.get(key);
  if (c) return c;
  if (canvases.size > 32) canvases.clear();
  c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) paint(ctx, w, h);
  canvases.set(key, c);
  return c;
}

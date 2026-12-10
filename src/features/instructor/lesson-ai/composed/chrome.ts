import type { LayoutDecor, LayoutVariant } from "@/shared/types/lesson-style";
import { decorRect, PAGE_H } from "./geometry";
import type { ChromeDark } from "../frame-context";

// the spots a frame style may put a piece on, in cqw of the page: the four corners and the middle of the top and bottom bands
const SPOTS: Record<keyof ChromeDark, [number, number]> = { tl: [12, 3.7], tr: [88, 3.7], bl: [12, PAGE_H - 2.2], br: [92, PAGE_H - 2.2], tm: [50, 1.5], bm: [50, PAGE_H - 1.5] };

const DARK_ROLES = new Set<string>(["brand", "deep"]);
const POLYGON = /^[0-9. ,-]+$/;

/** A shape that is dark all over: a brand or deep fill, fading only into another dark role; a line, a free path, a pattern, a glyph and a motif are not counted. */
const darkShape = (decor: LayoutDecor) =>
  decor.fill !== undefined && DARK_ROLES.has(decor.fill) && !decor.pattern && (!decor.gradient || DARK_ROLES.has(decor.gradient.to)) && (decor.opacity ?? 1) >= 0.6 && !["line", "path", "glyph", "motif"].includes(decor.shape);

/** Whether a point of the page lies in a polygon given in its box's own 0–100 coordinates (ray casting). */
function inPolygon(x: number, y: number, box: { x: number; y: number; w: number; h: number }, points: string | undefined) {
  if (!points || !POLYGON.test(points)) return false;
  const corners = points.trim().split(/\s+/).map((pair) => pair.split(",").map(Number)).filter((pair) => pair.length === 2 && pair.every(Number.isFinite));
  const px = ((x - box.x) / box.w) * 100;
  const py = ((y - box.y) / box.h) * 100;
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [xi, yi] = corners[i];
    const [xj, yj] = corners[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Which pieces of the page frame sit on something dark: a brand or deep page, or a mostly opaque brand or deep shape under
 * them. Those take white instead of the palette's ink, so the frame stays readable on every layout.
 */
export function chromeDark(variant: LayoutVariant): ChromeDark | undefined {
  const page = variant.background === "brand" || variant.background === "deep";
  const shapes = (variant.decor ?? [])
    .filter(darkShape)
    .map((decor) => ({ decor, box: decorRect(decor.at, decor.bleed) }));
  const dark = Object.fromEntries((Object.keys(SPOTS) as (keyof ChromeDark)[]).map((spot) => {
    const [x, y] = SPOTS[spot];
    const covered = shapes.some(({ decor, box }) => {
      if (decor.shape === "polygon") return inPolygon(x, y, box, decor.points);
      if (decor.shape !== "circle") return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
      const radius = Math.min(box.w, box.h) / 2;
      return (x - (box.x + box.w / 2)) ** 2 + (y - (box.y + box.h / 2)) ** 2 <= radius * radius;
    });
    return [spot, page || covered];
  })) as unknown as ChromeDark;
  return Object.values(dark).some(Boolean) ? dark : undefined;
}

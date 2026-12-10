import type { CSSProperties } from "react";
import type { GridCell, TypeStep } from "@/shared/types/lesson-style";
import metricsJson from "./data/layout-metrics.json";

/** `cinx/contracts/lesson-style/layout-metrics.json`, the numbers every renderer of a layout set shares. */
interface Metrics {
  grid: { cols: number; rows: number; left: number; right: number; top: number; bottom: number; gutter: number };
  /** the grid new sets count on; a set without `grid` counts 12 × 6, which `resolve.ts` scales onto this one */
  fineGrid: { cols: number; rows: number };
  steps: Record<TypeStep, { size: number; lineHeight: number; weight: number }>;
  defaultStep: Record<string, TypeStep>;
  minScale: number;
  codeLineHeight: number;
  itemPadding: Record<string, number>;
  markerWidth: Record<string, number>;
  gap: Record<"tight" | "normal" | "loose", number>;
  /** a glyph: weight, and the share of its box height its type fills (`$comment` in the file says how it is drawn) */
  glyph: { perPage: number; weight: number; fill: number };
  /** a pattern: lengths as fractions of the page height; spacing is multiplied by the pattern's scale */
  pattern: { spacing: number; stroke: number; dot: number; defaultScale: number };
  /** a region's emphasis: strokes, handle and underline as fractions of the page height (`width` of the underline is of the region) */
  emphasis: { stroke: number; outset: number; handle: number; underline: { height: number; width: number; gap: number } };
}
export const METRICS = metricsJson as Metrics;

/** The page is 16:9, so its height is 56.25 container-width units (cqw), and a fraction of the page height is that times 56.25. */
export const PAGE_H = (100 * 9) / 16;
export const fromHeight = (fraction: number) => fraction * PAGE_H;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Every cell the drawing reads is on the fine grid (24 × 12); the resolver scales a 12 × 6 set's cells before they get here. */
const { cols: COLS, rows: ROWS } = METRICS.fineGrid;

const GRID = (() => {
  const g = METRICS.grid;
  const left = g.left * 100;
  const top = g.top * PAGE_H;
  const width = 100 - (g.left + g.right) * 100;
  const height = PAGE_H - (g.top + g.bottom) * PAGE_H;
  const gutter = g.gutter * PAGE_H;
  return { left, top, width, height, gutter, cw: (width - (COLS - 1) * gutter) / COLS, ch: (height - (ROWS - 1) * gutter) / ROWS };
})();

/** A grid cell as a rectangle of the page, in cqw. */
export function cellRect(at: GridCell): Rect {
  const col = Math.min(Math.max(at.col, 1), COLS);
  const row = Math.min(Math.max(at.row, 1), ROWS);
  const colSpan = Math.min(at.colSpan, COLS - col + 1);
  const rowSpan = Math.min(at.rowSpan, ROWS - row + 1);
  return {
    x: GRID.left + (col - 1) * (GRID.cw + GRID.gutter),
    y: GRID.top + (row - 1) * (GRID.ch + GRID.gutter),
    w: colSpan * GRID.cw + (colSpan - 1) * GRID.gutter,
    h: rowSpan * GRID.ch + (rowSpan - 1) * GRID.gutter,
  };
}

/** A decor shape's rectangle: its cell, stretched to the page edge on the sides it touches when it bleeds. */
export function decorRect(at: GridCell, bleed: boolean | undefined): Rect {
  const box = cellRect(at);
  if (!bleed) return box;
  const left = at.col <= 1 ? 0 : box.x;
  const top = at.row <= 1 ? 0 : box.y;
  const right = at.col + at.colSpan - 1 >= COLS ? 100 : box.x + box.w;
  const bottom = at.row + at.rowSpan - 1 >= ROWS ? PAGE_H : box.y + box.h;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export const stepOf = (role: string, step: TypeStep | undefined) => METRICS.steps[step ?? METRICS.defaultStep[role] ?? "body"];

const TRACKING: Record<TypeStep, string> = { display: "-0.035em", h1: "-0.03em", h2: "-0.02em", body: "0", caption: "0" };

/** Type of a step; the size is scaled by the region's `--fit` while it shrinks to fit (never below `minScale`). */
export function typeStyle(step: TypeStep, scale = 1, weight?: number): CSSProperties {
  const s = METRICS.steps[step];
  return {
    fontSize: `calc(${(fromHeight(s.size) * scale).toFixed(3)}cqw * var(--fit, 1))`,
    lineHeight: s.lineHeight,
    fontWeight: weight ?? s.weight,
    letterSpacing: TRACKING[step],
  };
}

/** Cap of a grid tile's height, as a fraction of the page height. */
export const TILE_CAP = 0.34;

/** Size in cqw of a step, before fitting: for the code block, which takes a length. */
export const stepSize = (step: TypeStep) => fromHeight(METRICS.steps[step].size);

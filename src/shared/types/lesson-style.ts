/**
 * How an AI lesson looks: the shape of `cinx/contracts/lesson-style/style-spec.schema.json` (spec ai-lesson-styles),
 * mirrored by hand. Data chosen from a closed catalogue, never code (BR-AIS-06). The values that go with it (default,
 * faces, variants) are in `features/instructor/lesson-ai/style/spec.ts`.
 */
import type { SceneKind } from "@/shared/api/endpoints/lesson-draft-api";

export type LessonStyleFont = "jakarta" | "bevietnam" | "noto-sans" | "noto-serif";
export type Backdrop = "dots" | "grid" | "glow" | "none" | "paper";

export interface LessonStylePalette {
  bg: string;
  ink: string;
  muted: string;
  brand: string;
  deep: string;
  soft: string;
  accent: string;
  accentInk: string;
  surface: string;
  line: string;
  codeBg: string;
  keyword: string;
  string: string;
  number: string;
}

export const LAYOUTS = {
  title: ["split", "centred"],
  bullets: ["list", "spotlight"],
  code: ["wide", "beside"],
  compare: ["columns", "table"],
  takeaway: ["card", "tiles"],
} as const satisfies Record<SceneKind, readonly string[]>;

export type SceneLayout = (typeof LAYOUTS)[SceneKind][number];
export type StyleLayouts = { [K in SceneKind]: (typeof LAYOUTS)[K][number] };

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TemplateText {
  role: "title" | "subtitle" | "body" | "footer" | "slideNumber";
  box: Box;
  font?: LessonStyleFont;
  /** a fraction of the slide's height */
  size?: number;
  color?: string;
  bold?: boolean;
  align?: "left" | "center" | "right";
}

export interface TemplateShape {
  type: "rect" | "roundRect" | "ellipse" | "line" | "image";
  box: Box;
  fill?: string;
  stroke?: string;
  imageKey?: string;
}

export interface TemplateLayout {
  index: number;
  name: string;
  background?: { color?: string; imageKey?: string } | null;
  texts: TemplateText[];
  shapes: TemplateShape[];
}

export interface StyleTemplate {
  templateId: string;
  /** width over height */
  aspect: number;
  layouts: TemplateLayout[];
  mapping: Record<SceneKind, number>;
  sourceKey?: string;
}

/** A cell rectangle on the set's page grid (24 × 12 for new sets, 12 × 6 when the set has no `grid`) inside the safe margins, counted from 1. */
export interface GridCell {
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
}

export type TypeStep = "display" | "h1" | "h2" | "body" | "caption";
export type Surface = "none" | "card" | "tint" | "outline" | "brand" | "deep" | "accent";
export type RegionRole = "heading" | "subtitle" | "lines" | "code" | "notice" | "columns" | "logo" | "illustration" | "quote" | "label";
export type RegionAlign = "start" | "center" | "end";
export type ItemMarker = "none" | "number" | "dot" | "icon";

export interface LayoutItems {
  flow: "stack" | "grid";
  /** grid only, 1 to 4 */
  columns?: number;
  marker?: ItemMarker;
  surface?: Surface;
  gap?: "tight" | "normal" | "loose";
}

export interface LayoutRegion {
  role: RegionRole;
  at: GridCell;
  step?: TypeStep;
  align?: RegionAlign;
  valign?: RegionAlign;
  surface?: Surface;
  tone?: "default" | "brand" | "muted";
  items?: LayoutItems;
  /** stacking order 0 to 5, higher on top; decor sits under every region */
  layer?: number;
  /** degrees, -12 to 12, around the region's centre */
  rotate?: number;
  /** marks the region as the page's focal point, in the accent role above its surface (BR-AIS-36) */
  emphasis?: RegionEmphasis;
}

export type RegionEmphasis = "frame" | "selected" | "underline";

export type DecorFill = "brand" | "accent" | "soft" | "line" | "deep" | "surface";

/** Where a glyph's text comes from: the scene's two-digit number, the first word of its heading, or `text` (up to three characters). */
export interface DecorGlyph {
  source: "sceneNumber" | "headingWord" | "literal";
  text?: string;
}

/** A repeating pattern in the fill role instead of a flat fill; `scale` 1 fine to 4 coarse, 2 when absent. */
export interface DecorPattern {
  kind: "grid" | "dots" | "stripes" | "diagonal";
  scale?: 1 | 2 | 3 | 4;
}

export interface LayoutDecor {
  shape: "rect" | "circle" | "line" | "band" | "polygon" | "path" | "glyph" | "motif";
  at: GridCell;
  /** extends to the page edge past the safe margin on the sides it touches */
  bleed?: boolean;
  /** every shape but a motif, which keeps its own roles */
  fill?: DecorFill;
  /** glyph only: large type used as a shape */
  glyph?: DecorGlyph;
  /** rect, band and polygon: replaces the flat fill */
  pattern?: DecorPattern;
  opacity?: number;
  /** polygon: "x,y x,y …" in the shape's own 0–100 box */
  points?: string;
  /** path: SVG path data in the shape's own 0–100 box */
  d?: string;
  /** a linear gradient from `fill` to another palette role; `angle` in CSS degrees (0 up, 90 right), 180 when absent */
  gradient?: { to: DecorFill | "bg"; angle?: number };
  /** degrees, -45 to 45 */
  rotate?: number;
}

export type PageBackground = "bg" | "surface" | "soft" | "brand" | "deep";

export interface LayoutVariant {
  id: string;
  name: string;
  background?: PageBackground;
  regions: LayoutRegion[];
  decor?: LayoutDecor[];
  /** when the variant suits a scene, in one line: what the scene writer reads to pick it (BR-AIS-18) */
  useWhen?: string;
}

/** A layout set CozX made for a course or a lesson (UC-AIS-07): two to six variants per scene kind. */
export interface LayoutSet {
  id: string;
  name: string;
  /** the grid its cells count on; absent means 12 × 6 (sets made before the 24 × 12 grid) */
  grid?: { cols: 12 | 24; rows: 6 | 12 };
  variants: Record<SceneKind, LayoutVariant[]>;
}

/** The palette roles an illustration's fill and stroke name, or `none`. */
export type IllustrationColour = "none" | "brand" | "accent" | "soft" | "deep" | "surface" | "line" | "ink" | "muted";
export type IllustrationTag = "path" | "circle" | "rect" | "line" | "polyline" | "polygon" | "ellipse";

/** The attributes `illustration.schema.json` allows on a node: numbers in the 0–100 box, `d` and `points` as text, colours as roles. */
export interface IllustrationAttrs {
  d?: string;
  points?: string;
  cx?: number; cy?: number; r?: number; rx?: number; ry?: number;
  x?: number; y?: number; width?: number; height?: number;
  x1?: number; y1?: number; x2?: number; y2?: number;
  fill?: IllustrationColour;
  stroke?: IllustrationColour;
  strokeWidth?: number;
  opacity?: number;
  /** round line caps and joins */
  round?: boolean;
}

/** A scene's illustration (`illustration.schema.json`, UC-AIS-09): SVG node data in a 0–100 box, palette roles only, no text. */
export interface Illustration {
  /** what it shows, in a few words (alt text) */
  idea?: string;
  /** width over height of its box; 1 when absent */
  aspect?: number;
  nodes: [IllustrationTag, IllustrationAttrs][];
}

/** The course's art direction (UC-AIS-10, BR-AIS-33): the idea every layout set of the course follows. Palette and font stay in their own fields. */
export interface ArtDirection {
  /** one sentence */
  concept: string;
  type?: string;
  colour?: string;
  avoid?: string[];
  /** the course motif, drawn by decor `motif`; absent when it failed its check */
  motif?: Illustration | null;
  /** how each page part is drawn for the whole course (`components.json`, UC-AIS-11); absent parts draw their default */
  components?: StyleComponents | null;
  /** PROTOTYPE (phase 5b preview): each frame slot on its own, over the frame style's own slots */
  frameKnobs?: FrameKnobs | null;
  /** PROTOTYPE (phase 5b preview): a card built from knobs instead of the card style */
  cardKnobs?: CardKnobs | null;
}

export type FrameCorner = "tl" | "tr" | "bl" | "br";
export interface FrameKnobs {
  logo?: FrameCorner;
  mark?: "plain" | "tab";
  lesson?: FrameCorner | "none";
  progress?: "segments" | "line" | "dots" | "none";
  progressAt?: "top" | "bottom";
  pageNumber?: "fraction" | "large" | "pill" | "number";
  pageAt?: FrameCorner;
}
export interface CardKnobs {
  fill?: "surface" | "tint" | "none";
  border?: "none" | "thin" | "firm";
  edge?: "none" | "top" | "left";
  shadow?: "none" | "soft" | "hard";
  corner?: "square" | "style" | "round";
}

export type FrameStyle = "classic" | "ledger" | "margin" | "tab" | "minimal";
export type CodeStyle = "card" | "terminal" | "numbered" | "paper" | "slab";
export type CardStyle = "soft" | "flat" | "outline" | "offset" | "tab";
export type ListStyle = "plain" | "numerals" | "dash" | "check" | "rows";
export type HeadingStyle = "plain" | "underline" | "bar" | "kicker" | "number";

export interface StyleComponents {
  frame?: FrameStyle;
  code?: CodeStyle;
  card?: CardStyle;
  list?: ListStyle;
  heading?: HeadingStyle;
}

export interface LessonStyle {
  version: 1;
  family: "A";
  name: string;
  logo?: { light?: string; dark?: string } | null;
  palette: LessonStylePalette;
  font: LessonStyleFont;
  corner: number;
  backdrop: Backdrop;
  layouts: StyleLayouts;
  template?: StyleTemplate | null;
  /** null or absent draws family A; ignored when `template` is set */
  layoutSet?: LayoutSet | null;
  /** icons on lines and columns; absent means enabled */
  icons?: { enabled: boolean };
  artDirection?: ArtDirection | null;
}


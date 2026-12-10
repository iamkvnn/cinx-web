import type { CSSProperties } from "react";
import type { PageBackground, Surface, TypeStep } from "@/shared/types/lesson-style";
import { alpha, type Look } from "../style/looks";
import { PART_NUMBERS } from "../style/components";
import { fromHeight, METRICS } from "./geometry";

/** What text and marks sit on, and the colours they take from it: the schema's `$defs.surface` rule, once. */
export interface Ground {
  ink: string;
  muted: string;
  /** a region's `tone` is read only on a light page or card; brand, deep, accent and tint surfaces ignore it */
  toneAllowed: boolean;
  /** number, dot and icon markers: brand on light grounds, white on brand and deep, accentInk on accent */
  mark: string;
  /** a brand or deep surface (or page): an outline on it is white */
  onDark: boolean;
}

const WHITE = "#FFFFFF";

export function pageFill(look: Look, role: PageBackground | undefined) {
  const { C } = look;
  return role === "surface" ? C.surface : role === "soft" ? C.soft : role === "brand" ? C.brand : role === "deep" ? C.deep : C.bg;
}

const lightGround = (look: Look): Ground => ({ ink: look.C.ink, muted: look.C.muted, toneAllowed: true, mark: look.C.brand, onDark: false });
const darkGround = (): Ground => ({ ink: WHITE, muted: alpha(WHITE, 0.8), toneAllowed: false, mark: WHITE, onDark: true });

/** The ground a page background role gives: ink on bg, surface and soft; white on brand and deep. */
export function pageGround(look: Look, role: PageBackground | undefined): Ground {
  return role === "brand" || role === "deep" ? darkGround() : lightGround(look);
}

/** The ground a surface makes for what is on it; `none` and `outline` leave the ground they sit on. */
export function groundOf(look: Look, surface: Surface | undefined, parent: Ground): Ground {
  const { C } = look;
  switch (surface) {
    case "card": return lightGround(look);
    case "tint": return { ink: C.ink, muted: C.ink, toneAllowed: false, mark: C.brand, onDark: false };
    case "brand":
    case "deep": return darkGround();
    case "accent": return { ink: C.accentInk, muted: C.accentInk, toneAllowed: false, mark: C.accentInk, onDark: false };
    default: return parent;
  }
}

/** Text colour of a region's `tone` on its ground: brand only on display, h1 and h2 (brand on the page is checked at 3:1), muted anywhere allowed. */
export function toneColor(look: Look, ground: Ground, tone: "default" | "brand" | "muted" | undefined, step: TypeStep) {
  if (!ground.toneAllowed || !tone || tone === "default") return ground.ink;
  if (tone === "brand") return step === "display" || step === "h1" || step === "h2" ? look.C.brand : ground.ink;
  return ground.muted;
}

/** Fill and border a surface draws: a card is the surface colour with a thin line, an outline only a brand (on a dark page, white) border. */
export function surfaceStyle(look: Look, surface: Surface | undefined, parent: Ground): CSSProperties {
  const { C } = look;
  switch (surface) {
    case "card": return cardStyle(look, parent);
    case "tint": return { background: C.soft };
    case "outline": return { border: `0.13cqw solid ${parent.onDark ? WHITE : C.brand}` };
    case "brand": return { background: C.brand };
    case "deep": return { background: C.deep };
    case "accent": return { background: C.accent };
    default: return {};
  }
}

/** A card in the course's card style (`components.json` › card); on a dark page an outline card keeps its fill so its ink text stays readable. */
function cardStyle(look: Look, parent: Ground): CSSProperties {
  const { C } = look;
  const n = PART_NUMBERS.card;
  const thin = `${fromHeight(n.border)}cqw solid`;
  const knobs = look.style.artDirection?.cardKnobs;
  if (knobs) return knobbedCard(look, parent, knobs);
  switch (look.parts.card) {
    case "flat": return { background: C.surface, borderRadius: 0 };
    case "outline": return { background: parent.onDark ? C.surface : "transparent", border: `${thin} ${C.ink}` };
    case "offset": return { background: C.surface, border: `${fromHeight(n.firm)}cqw solid ${C.ink}`, boxShadow: `${fromHeight(n.offset)}cqw ${fromHeight(n.offset)}cqw 0 ${parent.onDark ? C.accent : C.ink}`, borderRadius: look.r(0.4) };
    case "tab": return { background: C.surface, border: `${thin} ${C.line}`, borderTop: `${fromHeight(n.strip)}cqw solid ${C.brand}` };
    default: return { background: C.surface, border: `0.1cqw solid ${C.line}` };
  }
}

/** PROTOTYPE (phase 5b): a card from its knobs; a card with no fill on a dark page keeps the surface so its ink text reads. */
function knobbedCard(look: Look, parent: Ground, k: NonNullable<NonNullable<Look["style"]["artDirection"]>["cardKnobs"]>): CSSProperties {
  const { C } = look;
  const n = PART_NUMBERS.card;
  const fill = k.fill === "none" && !parent.onDark ? "transparent" : k.fill === "tint" ? C.soft : C.surface;
  const width = k.border === "firm" ? n.firm : n.border;
  const colour = k.border === "firm" ? C.ink : C.line;
  const out: CSSProperties = { background: fill };
  if (k.border && k.border !== "none") out.border = `${fromHeight(width)}cqw solid ${colour}`;
  const strip = `${fromHeight(n.strip)}cqw solid ${C.brand}`;
  if (k.edge === "top") out.borderTop = strip;
  if (k.edge === "left") out.borderLeft = strip;
  const off = fromHeight(n.offset);
  if (k.shadow === "hard") out.boxShadow = `${off}cqw ${off}cqw 0 ${parent.onDark ? C.accent : C.ink}`;
  if (k.shadow === "soft") out.boxShadow = look.shadow(0.35);
  out.borderRadius = k.corner === "square" ? 0 : k.corner === "round" ? look.r(fromHeight(0.045)) : look.r(fromHeight(0.022));
  return out;
}

export const paddingOf = (surface: Surface | undefined) => fromHeight(METRICS.itemPadding[surface ?? "none"] ?? 0);

/** Corner radius of a region, item or rounded shape: 0.022 of the page height times the style's corner scale. */
export const radiusOf = (look: Look) => look.r(fromHeight(0.022));

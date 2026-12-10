/**
 * The look of a campus character: a chibi person. Shared by the 3D avatar, the 2D sprite, the look sheet and the
 * campus service (which accepts only these values). No three.js here, so the 2D view and the UI can import it freely.
 */

import { pick } from "./rand";

export type HairStyle = "short" | "bob" | "long" | "bun" | "curly" | "spiky" | "buzz";
/** A season the campus dresses up for; a season's code starts with its kind (`tet-2027`, `trung-thu-2027`). */
export type SeasonKind = "noel" | "tet" | "exam" | "trung-thu";
export const SEASON_KINDS: readonly SeasonKind[] = ["noel", "tet", "exam", "trung-thu"];

/** Accessories a season unlocks, with the season each belongs to (the campus service lists the same ids). */
export const SEASONAL = {
  "santa-hat": "noel",
  antlers: "noel",
  // khăn đóng, the turban worn with the áo dài at Tết
  "tet-turban": "tet",
  // a sprig of hoa mai (yellow apricot blossom) pinned in the hair
  "mai-blossom": "tet",
  "grad-cap": "exam",
  pencil: "exam",
  // đèn ông sao, held on its stick
  "star-lantern": "trung-thu",
  "rabbit-ears": "trung-thu",
} as const satisfies Record<string, SeasonKind>;
export type SeasonalAccessory = keyof typeof SEASONAL;
export const SEASONAL_ACCESSORIES = Object.keys(SEASONAL) as SeasonalAccessory[];
export const isSeasonal = (a: string): a is SeasonalAccessory => a in SEASONAL;

/** The kind of a season code, or null for a code the web does not know. */
export function seasonKindOf(code: string | null | undefined): SeasonKind | null {
  const kind = code?.replace(/-\d{4}$/, "");
  return SEASON_KINDS.find((k) => k === kind) ?? null;
}

export type Accessory = "none" | "cap" | "beanie" | "glasses" | "headphones" | "sprout" | SeasonalAccessory;

/** How the top is cut; a look stored before outfits existed wears `tee`. */
export type Outfit = "tee" | "hoodie" | "jacket" | "stripes" | "overalls";
export const OUTFITS: readonly Outfit[] = ["tee", "hoodie", "jacket", "stripes", "overalls"];

export interface AvatarLook {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  /** Shirt or jacket. */
  top: string;
  /** Trousers or skirt. */
  bottom: string;
  accessory: Accessory;
  outfit: Outfit;
}

export const SKIN_TONES = ["#f9dcc4", "#f1c27d", "#e0ac69", "#c68642", "#a5694f", "#7a4a33"] as const;
export const HAIR_STYLES: readonly HairStyle[] = ["short", "bob", "long", "bun", "curly", "spiky", "buzz"];
export const HAIR_COLORS = ["#2b2027", "#4a3226", "#8a5a3b", "#c9925a", "#e8c77d", "#b8452f", "#6b5fd6"] as const;
export const TOP_COLORS = ["#ec6a5c", "#f4b942", "#55b86a", "#4f8fe8", "#8b6cf0", "#f08fc0", "#3fb8b0", "#f2f0ea"] as const;
export const BOTTOM_COLORS = ["#2f3a56", "#4b5563", "#7c5a3a", "#1f2937", "#3f6f8f", "#e9e2d0"] as const;
/** The everyday accessories anyone may wear; seasonal ones are unlocked (`SEASONAL`). */
export const ACCESSORIES: readonly Accessory[] = ["none", "cap", "beanie", "glasses", "headphones", "sprout"];
const ANY_ACCESSORY: readonly Accessory[] = [...ACCESSORIES, ...SEASONAL_ACCESSORIES];

export const DEFAULT_LOOK: AvatarLook = { skin: SKIN_TONES[1], hair: "short", hairColor: HAIR_COLORS[1], top: TOP_COLORS[3], bottom: BOTTOM_COLORS[0], accessory: "none", outfit: "tee" };

export function randomLook(): AvatarLook {
  return { skin: pick(SKIN_TONES), hair: pick(HAIR_STYLES), hairColor: pick(HAIR_COLORS), top: pick(TOP_COLORS), bottom: pick(BOTTOM_COLORS), accessory: Math.random() < 0.55 ? "none" : pick(ACCESSORIES), outfit: pick(OUTFITS) };
}

/**
 * Any stored or received look made valid: unknown values fall back to the default, and a look from the first
 * character set (`shape`, `color`, `hat`) carries its colour and hat over. Seasonal accessories pass: the server
 * decides who may wear them.
 */
export function normalizeLook(raw: unknown): AvatarLook {
  const r = (raw ?? {}) as Partial<AvatarLook> & { color?: string; hat?: string };
  const one = <T extends string>(v: unknown, xs: readonly T[], d: T) => (xs.includes(v as T) ? (v as T) : d);
  return {
    skin: one(r.skin, SKIN_TONES, DEFAULT_LOOK.skin),
    hair: one(r.hair, HAIR_STYLES, DEFAULT_LOOK.hair),
    hairColor: one(r.hairColor, HAIR_COLORS, DEFAULT_LOOK.hairColor),
    top: one(r.top ?? r.color, TOP_COLORS, DEFAULT_LOOK.top),
    bottom: one(r.bottom, BOTTOM_COLORS, DEFAULT_LOOK.bottom),
    accessory: one(r.accessory ?? r.hat, ANY_ACCESSORY, DEFAULT_LOOK.accessory),
    outfit: one(r.outfit, OUTFITS, DEFAULT_LOOK.outfit),
  };
}

import type { SceneKind } from "@/shared/api/endpoints/lesson-draft-api";
import { LAYOUTS, type LessonStyle, type LessonStyleFont, type SceneLayout } from "@/shared/types/lesson-style";

export * from "@/shared/types/lesson-style";

/** The Cinx default (`contracts/lesson-style/examples/default.json`): what a build without a style draws. */
export const DEFAULT_STYLE: LessonStyle = {
  version: 1,
  family: "A",
  name: "Cinx",
  logo: null,
  palette: {
    bg: "#F4F8F7", ink: "#0E1B1A", muted: "#5A6B69", brand: "#0F766E", deep: "#0B3F3B", soft: "#D3F3EC", accent: "#F59E0B",
    accentInk: "#231400", surface: "#FFFFFF", line: "#DFE8E5", codeBg: "#0F201F", keyword: "#5EEAD4", string: "#FCD34D", number: "#FDA4AF",
  },
  font: "jakarta",
  corner: 1,
  backdrop: "dots",
  layouts: { title: "split", bullets: "list", code: "wide", compare: "columns", takeaway: "card" },
  template: null,
};

export const FONT_FAMILY: Record<LessonStyleFont, string> = {
  jakarta: '"Plus Jakarta Sans Variable", sans-serif',
  bevietnam: '"Be Vietnam Pro", sans-serif',
  "noto-sans": '"Noto Sans Variable", sans-serif',
  "noto-serif": '"Noto Serif Variable", serif',
};

/** The faces a style can name, each at the weights the scenes use: what a page asks the browser to load first. */
export const FONT_FACES: Record<LessonStyleFont, string[]> = {
  jakarta: [500, 600, 700, 800].map((weight) => `${weight} 16px "Plus Jakarta Sans Variable"`),
  bevietnam: [500, 600, 700].map((weight) => `${weight} 16px "Be Vietnam Pro"`),
  "noto-sans": [500, 600, 700, 800].map((weight) => `${weight} 16px "Noto Sans Variable"`),
  "noto-serif": [500, 600, 700, 800].map((weight) => `${weight} 16px "Noto Serif Variable"`),
};
export const MONO_FAMILY = '"JetBrains Mono Variable", monospace';

/** `slot-N` of `LessonScene.layout` as its number, 1 to 6 (BR-AIS-30), or null for any other text. */
export function slotOf(layout: string | null | undefined) {
  const found = /^slot-([1-6])$/.exec(layout ?? "");
  return found ? Number(found[1]) : null;
}

/** The family-A variant a scene draws (no layout set applies): a slot reads as its position in the kind's two variants, wrapping; a name of its kind as itself; else the style's default for the kind. */
export function layoutOf(kind: SceneKind, own: string | null | undefined, style: LessonStyle): SceneLayout {
  const allowed = LAYOUTS[kind] as readonly SceneLayout[];
  const slot = slotOf(own);
  if (slot) return allowed[(slot - 1) % allowed.length];
  return (own && (allowed as readonly string[]).includes(own) ? own : style.layouts[kind]) as SceneLayout;
}

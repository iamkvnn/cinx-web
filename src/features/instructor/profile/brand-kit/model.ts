import type { TFunction } from "i18next";
import type { BrandKit, BrandTemplate, BrandTemplateWarning } from "@/shared/api/endpoints/brand-kit-api";
import type { Scene, SceneKind } from "@/features/instructor/lesson-ai/model";
import { DEFAULT_STYLE, type LessonStyle, type StyleTemplate, type TemplateLayout } from "@/features/instructor/lesson-ai/style/spec";

export const DEFAULT_BRAND = DEFAULT_STYLE.palette.brand;
export const DEFAULT_ACCENT = DEFAULT_STYLE.palette.accent;
export const NAME_MAX = 60;
export const MAX_TEMPLATES = 3;
export const KINDS: SceneKind[] = ["title", "bullets", "code", "compare", "takeaway"];
export const HEX = /^#[0-9A-Fa-f]{6}$/;

/** What the form holds: the kit's own fields, a logo as an object key or as a local preview URL until it is saved. */
export interface KitDraft {
  displayName: string;
  logoLight: string | null;
  logoDark: string | null;
  brandColor: string;
  accentColor: string;
}

export const draftOf = (kit: BrandKit): KitDraft => ({
  displayName: kit.displayName ?? "",
  logoLight: kit.logoLightKey,
  logoDark: kit.logoDarkKey,
  brandColor: kit.brandColor ?? DEFAULT_BRAND,
  accentColor: kit.accentColor ?? DEFAULT_ACCENT,
});

export const sameDraft = (a: KitDraft, b: KitDraft) =>
  a.displayName.trim() === b.displayName.trim() && a.logoLight === b.logoLight && a.logoDark === b.logoDark
  && a.brandColor.toLowerCase() === b.brandColor.toLowerCase() && a.accentColor.toLowerCase() === b.accentColor.toLowerCase();

function mix(hex: string, into: string, share: number) {
  const a = Number.parseInt(hex.slice(1), 16);
  const b = Number.parseInt(into.slice(1), 16);
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * share + ((b >> shift) & 255) * (1 - share));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, "0")).join("")}`;
}

/** The kit as a style for the preview: the Cinx default with the kit's name, logo and colours (the server derives the real one). */
export function kitStyle(draft: KitDraft, fallbackName: string): LessonStyle {
  const brand = HEX.test(draft.brandColor) ? draft.brandColor : DEFAULT_BRAND;
  const accent = HEX.test(draft.accentColor) ? draft.accentColor : DEFAULT_ACCENT;
  return {
    ...DEFAULT_STYLE,
    name: draft.displayName.trim() || fallbackName,
    logo: draft.logoLight || draft.logoDark ? { light: draft.logoLight ?? undefined, dark: draft.logoDark ?? undefined } : null,
    palette: { ...DEFAULT_STYLE.palette, brand, accent, deep: mix(brand, "#000000", 0.4), soft: mix(brand, "#FFFFFF", 0.16) },
  };
}

/** A template's layouts as the scene library draws them (their shape is the style contract's `TemplateLayout`); null until the file has been read. */
export function styleTemplate(template: BrandTemplate, mapping = template.mapping): StyleTemplate | null {
  if (!template.layouts?.length || !mapping || !template.aspect) return null;
  return { templateId: template.id, aspect: template.aspect, layouts: template.layouts as TemplateLayout[], mapping };
}

export const layoutsOf = (template: BrandTemplate) => (template.layouts ?? []) as TemplateLayout[];

/** The sample lesson of the previews: five small scenes, one per kind, in the viewer's language. */
export function sampleScenes(t: TFunction): Record<SceneKind, Scene> {
  const base: Pick<Scene, "narration" | "seconds" | "sources" | "origin"> = { narration: "", seconds: 20, sources: [], origin: "instructor" };
  return {
    title: { ...base, id: "sample-title", kind: "title", heading: t("studio:brandKit.sample.title"), lines: [t("studio:brandKit.sample.titleLine")], code: null, columns: null },
    bullets: { ...base, id: "sample-bullets", kind: "bullets", heading: t("studio:brandKit.sample.bulletsHeading"), lines: [t("studio:brandKit.sample.bullet1"), t("studio:brandKit.sample.bullet2"), t("studio:brandKit.sample.bullet3")], code: null, columns: null },
    code: { ...base, id: "sample-code", kind: "code", heading: t("studio:brandKit.sample.codeHeading"), lines: [t("studio:brandKit.sample.codeLine")], code: "SELECT ho_ten, diem\nFROM bai_nop\nWHERE diem >= 8\nORDER BY diem DESC;", columns: null },
    compare: {
      ...base, id: "sample-compare", kind: "compare", heading: t("studio:brandKit.sample.compareHeading"), lines: [], code: null,
      columns: [
        { title: t("studio:brandKit.sample.colA"), items: [t("studio:brandKit.sample.colA1"), t("studio:brandKit.sample.colA2")] },
        { title: t("studio:brandKit.sample.colB"), items: [t("studio:brandKit.sample.colB1"), t("studio:brandKit.sample.colB2")] },
      ],
    },
    takeaway: { ...base, id: "sample-takeaway", kind: "takeaway", heading: t("studio:brandKit.sample.takeawayHeading"), lines: [t("studio:brandKit.sample.take1"), t("studio:brandKit.sample.take2"), t("studio:brandKit.sample.take3")], code: null, columns: null },
  };
}

/** Warning codes in the order the list names them; an unknown code from a newer worker is shown as it is. */
export const WARNING_KEYS: Record<BrandTemplateWarning, string> = {
  SMARTART: "smartart", CHART: "chart", TABLE: "table", EFFECTS: "effects", UNSUPPORTED_IMAGE: "unsupportedImage",
  GROUP_FLATTENED: "groupFlattened", UNSUPPORTED_SHAPE: "unsupportedShape", STATIC_TEXT: "staticText",
  ROTATION_IGNORED: "rotationIgnored", TRUNCATED: "truncated", TOO_MANY_LAYOUTS: "tooManyLayouts",
  TOO_MANY_IMAGES: "tooManyImages", UNSUPPORTED_OBJECT: "unsupportedObject",
};

export function warningText(t: TFunction, warnings: BrandTemplateWarning[] | null | undefined) {
  const list = (warnings ?? []).map((code) => (code in WARNING_KEYS ? t(`studio:brandKit.warning.${WARNING_KEYS[code]}`) : String(code)));
  return list.length ? t("studio:brandKit.lost", { list: list.join(", ") }) : "";
}

export function fontsText(t: TFunction, fonts: BrandTemplate["replacedFonts"]) {
  return fonts?.length ? t("studio:brandKit.fonts", { list: fonts.map((font) => `${font.from} → ${font.to}`).join(", ") }) : "";
}

import type { CSSProperties } from "react";
import { partsOf } from "./components";
import { FONT_FAMILY, MONO_FAMILY, type LessonStyle, type LessonStylePalette } from "./spec";

/** "#RRGGBB" at an opacity. */
export function alpha(hex: string, opacity: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${opacity})`;
}

function luminance(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const isDark = (hex: string) => luminance(hex) < 0.18;

function mix(hex: string, into: string, share: number) {
  const a = Number.parseInt(hex.slice(1), 16);
  const b = Number.parseInt(into.slice(1), 16);
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * share + ((b >> shift) & 255) * (1 - share));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The reading PDF's version of a style (BR-AIS-19): a dark page becomes a light one for print, keeping the brand and the
 * accent; a light style is left as it is.
 */
export function printable(style: LessonStyle): LessonStyle {
  const p = style.palette;
  if (!isDark(p.bg)) return style;
  const light: LessonStylePalette = {
    ...p,
    bg: "#FFFFFF", surface: "#FFFFFF", ink: "#14161A", muted: "#555B66", line: "#E3E6EA",
    soft: mix(p.brand, "#FFFFFF", 0.14), deep: isDark(p.deep) ? p.deep : mix(p.brand, "#000000", 0.55),
  };
  return { ...style, palette: light, backdrop: style.backdrop === "glow" ? "none" : style.backdrop };
}

/** Everything a scene reads, worked out once from the style. Sizes are in container units (cqw) of a 16:9 frame. */
export function looks(style: LessonStyle) {
  const C = style.palette;
  const dark = isDark(C.bg);
  const r = (cqw: number) => `${(cqw * style.corner).toFixed(2)}cqw`;
  const pill = style.corner < 0.6 ? r(1.1) : "999px";
  const onSoft = dark ? C.ink : C.deep;
  const shadow = (strength: number) => `0 1.9cqw 4.7cqw -2.3cqw ${alpha(dark ? "#000000" : C.deep, strength)}`;
  const sans = FONT_FAMILY[style.font];
  const codeText = "#E8EEF0";
  const card: CSSProperties = { background: C.surface, border: `1px solid ${C.line}`, boxShadow: shadow(0.35) };
  return { style, C, dark, r, pill, onSoft, shadow, sans, mono: MONO_FAMILY, codeText, card, parts: partsOf(style) };
}

export type Look = ReturnType<typeof looks>;

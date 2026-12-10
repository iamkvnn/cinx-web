import { localeOf } from "@/shared/i18n";

const locale = (lang: string) => (localeOf(lang));

/** 86 MB · 1,8 MB (one decimal under 10 MB). */
export function formatMb(bytes: number, lang: string) {
  const mb = bytes / 1_048_576;
  return mb.toLocaleString(locale(lang), { maximumFractionDigits: mb >= 10 ? 0 : 1 });
}

/** A file's size with its unit: 22 KB under 1 MB, else 1,8 MB. */
export function formatSize(bytes: number, lang: string) {
  return bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${formatMb(bytes, lang)} MB`;
}

/** 690.000 (no currency sign: the field says ₫). */
export function formatMoney(value: number, lang: string) {
  return Math.round(value).toLocaleString(locale(lang));
}

/** "690.000" or "690000" → 690000; null when there is no digit. */
export function parseMoney(text: string) {
  const digits = text.replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

/** The digits of what was typed, shown with thousands separators as they type. */
export function groupDigits(text: string, lang: string) {
  const value = parseMoney(text);
  return value === null ? "" : formatMoney(value, lang);
}

/** Splits minutes into hours and minutes for "{h} giờ {m} phút". */
export function hoursMinutes(minutes: number) {
  const total = Math.max(0, Math.round(minutes));
  return { h: Math.floor(total / 60), m: total % 60 };
}

/** Percent of the original saved by a discount, rounded; null when there is none. */
export function discountPercent(price: number | null, discounted: number | null) {
  if (!price || discounted === null || discounted <= 0 || discounted >= price) return null;
  return Math.round(((price - discounted) / price) * 100);
}

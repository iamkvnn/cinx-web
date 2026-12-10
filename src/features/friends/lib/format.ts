import type { TFunction } from "i18next";
import { serverDate } from "@/shared/lib/server-date";
import { localeOf } from "@/shared/i18n";

/** "2 giờ trước" under a week, then "12/10/2026" (docs/ux-writing.md › Time). */
export function agoLabel(iso: string | undefined, now: Date, t: TFunction, language: string) {
  const at = serverDate(iso);
  if (Number.isNaN(at.getTime())) return "";
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return t("common:notifications.ago.now");
  if (minutes < 60) return t("common:notifications.ago.minutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("common:notifications.ago.hours", { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t("common:notifications.ago.days", { n: days });
  return dayLabel(iso, language);
}

/** "12/10/2026" on the reader's calendar. */
export function dayLabel(iso: string | undefined, language: string) {
  const at = serverDate(iso);
  if (Number.isNaN(at.getTime())) return "";
  return at.toLocaleDateString(localeOf(language), { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Lower case without diacritics, so "binh" finds "Bình" and "duc" finds "Đức". */
export function searchable(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").replaceAll("Đ", "D").toLowerCase().trim();
}

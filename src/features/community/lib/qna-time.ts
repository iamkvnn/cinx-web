import type { TFunction } from "i18next";
import { serverTime } from "@/shared/lib/server-date";
import { localeOf } from "@/shared/i18n";

/** "3 giờ trước" under a week, otherwise the date; learning sends zone-less UTC times (`serverTime`). */
export function ago(t: TFunction, lang: string, iso?: string) {
  const at = serverTime(iso);
  if (Number.isNaN(at)) return "";
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (minutes < 1) return t("common:notifications.ago.now");
  if (minutes < 60) return t("common:notifications.ago.minutes", { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("common:notifications.ago.hours", { n: hours });
  const days = Math.round(hours / 24);
  if (days < 7) return t("common:notifications.ago.days", { n: days });
  return new Date(at).toLocaleDateString(localeOf(lang));
}

/** The exact time, for the tooltip behind a relative one. */
export function exactTime(lang: string, iso?: string) {
  const at = serverTime(iso);
  return Number.isNaN(at) ? undefined : new Date(at).toLocaleString(localeOf(lang));
}

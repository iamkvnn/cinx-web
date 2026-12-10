import { serverTime } from "@/shared/lib/server-date";
import { localeOf } from "@/shared/i18n";

/** The time of day of a backend timestamp, in the viewer's language. */
export function hhmm(iso: string | null | undefined, language: string) {
  const at = serverTime(iso);
  return Number.isNaN(at) ? "" : new Date(at).toLocaleTimeString(localeOf(language), { hour: "2-digit", minute: "2-digit", hour12: false });
}

import { localeOf } from "@/shared/i18n";

export function formatDate(value: string | undefined, language: string) {
  return value ? new Date(value).toLocaleDateString(localeOf(language), { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
}

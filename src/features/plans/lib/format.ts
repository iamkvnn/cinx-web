import i18n, { localeOf } from "@/shared/i18n";

/** dd/MM/yyyy in vi, MM/dd/yyyy in en; empty when there is no (valid) date. */
export function formatPlanDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(localeOf(i18n.language), { day: "2-digit", month: "2-digit", year: "numeric" });
}

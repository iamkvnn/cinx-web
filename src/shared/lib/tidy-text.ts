import { localeOf } from "@/shared/i18n";

const UUID = /\b([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const VND = /(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*VND\b/g;

/** Backend text made readable: an id cut to its first 8 characters, "70,000.00 VND" shown as "70.000 ₫". */
export function tidyText(text: string, lang = "vi") {
  const locale = localeOf(lang);
  return text
    .replace(UUID, "$1")
    .replace(VND, (_, amount: string) => `${Math.round(Number(amount.replaceAll(",", ""))).toLocaleString(locale)} ₫`);
}

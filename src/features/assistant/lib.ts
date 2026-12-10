import i18n, { localeOf } from "@/shared/i18n";

/** 252_000 → "04:12"; an hour or more → "1:04:12", as the tutor cites it. */
export function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "[04:12]" or "[1:04:12]" in an answer, the way the tutor's instructions cite a moment. */
export const TIMESTAMP = /\[(?:(\d+):)?(\d{1,2}):(\d{2})\]/g;

export function timestampSeconds(match: RegExpMatchArray) {
  return Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

/**
 * The tutor ends an answer with a question that checks understanding (its instructions say so);
 * when the last paragraph is a question it is drawn as the pop card, otherwise nothing is split.
 */
export function splitCheckQuestion(text: string): { body: string; check: string | null } {
  const trimmed = text.trimEnd();
  const cut = trimmed.lastIndexOf("\n\n");
  if (cut < 0) return { body: trimmed, check: null };
  const last = trimmed.slice(cut + 2).trim();
  if (!last.endsWith("?") || last.includes("\n")) return { body: trimmed, check: null };
  return { body: trimmed.slice(0, cut), check: last };
}

/** "01/11": the day credits come back. */
export function shortDate(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(localeOf(i18n.language), { day: "2-digit", month: "2-digit" });
}

import type { ReviewAnswer } from "@/shared/types/review";
import { daysUntil } from "../review-data";
import type { ReviewOutcome } from "./use-review-session";
import { localeOf } from "@/shared/i18n";

/** Leitner intervals in days, box 1 to 5 (LEITNER_V1). */
export const INTERVALS = [1, 3, 7, 14, 30] as const;

export function whenLabel(answer: ReviewAnswer, t: (key: string, o?: Record<string, unknown>) => string) {
  if (answer.graduated || !answer.nextDueOn) return t("v2.when.never");
  const days = daysUntil(answer.nextDueOn);
  return days <= 1 ? t("v2.when.tomorrow") : t("v2.when.days", { count: days });
}

/** The visit's answers by the day they come back, soonest first; graduated ones are left out. */
export function byReturnDay(outcomes: ReviewOutcome[]) {
  const days = new Map<string, number>();
  for (const o of outcomes) if (o.answer.nextDueOn && !o.answer.graduated) days.set(o.answer.nextDueOn, (days.get(o.answer.nextDueOn) ?? 0) + 1);
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, count]) => ({ day, count }));
}

/** "Ngày mai", else the weekday and date ("Th 7 · 7/11"). */
export function dayName(iso: string, language: string, tomorrow: string) {
  if (daysUntil(iso) <= 1) return tomorrow;
  const d = new Date(`${iso}T00:00:00`);
  const weekday = d.toLocaleDateString(localeOf(language), { weekday: "short" });
  return `${weekday} · ${d.getDate()}/${d.getMonth() + 1}`;
}

import type { UserStreakResponse } from "@/shared/types";

export type Milestone = 7 | 30 | 100;

/** A streak moment waiting to be shown: a milestone reached and not yet celebrated, or a streak just lost. */
export type PendingMoment = { kind: "level"; from: 3 | 7 | 30; to: Milestone } | { kind: "lost"; days: number };

const FROM: Record<Milestone, 3 | 7 | 30> = { 7: 3, 30: 7, 100: 30 };

/** The moment the server's streak asks for; the highest milestone reached wins, and a milestone beats a loss. */
export function pendingMoment(streak: UserStreakResponse | null | undefined): PendingMoment | null {
  if (!streak) return null;
  const current = streak.currentStreak ?? 0;
  const to = ([100, 30, 7] as const).find((m) => current >= m);
  if (to && to > (streak.celebratedMilestone ?? 0)) return { kind: "level", from: FROM[to], to };
  if (streak.lostStreak) return { kind: "lost", days: streak.lostStreak };
  return null;
}

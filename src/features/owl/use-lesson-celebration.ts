import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { OwlWardrobeApi, StreakApi } from "@/shared/api/endpoints/learning-api";
import type { OwlWardrobeResponse, UserStreakResponse } from "@/shared/types";
import { STREAK_MILESTONES } from "@/shared/ui/learn/owl-skins";
import { owlKeys } from "./api";
import { useOwlCelebration } from "./celebration/store";

const STREAK_KEY = ["learning", "streak"] as const;
// a season item granted by this completion carries a fresh unlockedAt (UTC, no zone in the payload)
const FRESH_GRANT_MS = 10 * 60_000;

/**
 * Called when a lesson turns complete: refreshes the streak (the nav kept it for 5 minutes) and the wardrobe, then
 * queues the celebration — a milestone when the best streak crossed 3/7/30/100, with the item the lesson opened if any,
 * `extended` when the current streak went up, and `relit` when it was lost (0, with a best above 0) and now runs again.
 */
export function useLessonCelebration() {
  const queryClient = useQueryClient();
  const celebrate = useOwlCelebration((s) => s.celebrate);
  return useCallback(async () => {
    const before = queryClient.getQueryData<UserStreakResponse | null>(STREAK_KEY);
    const [streak, wardrobe] = await Promise.all([
      StreakApi.getMyStreak().then((r) => r.data ?? null).catch(() => null),
      OwlWardrobeApi.getMine().then((r) => r.data ?? null).catch(() => null),
    ]);
    if (streak) queryClient.setQueryData(STREAK_KEY, streak);
    if (wardrobe) queryClient.setQueryData<OwlWardrobeResponse>(owlKeys.wardrobe, wardrobe);
    const oldBest = before?.highestStreak ?? (streak?.highestStreak ?? 0) - 1, newBest = streak?.highestStreak ?? 0;
    const crossed = STREAK_MILESTONES.some((m) => oldBest < m && newBest >= m);
    const unlocked = wardrobe?.items.find((i) => i.unlocked && (
      (i.unlockRule === "STREAK" && (i.streakDays ?? 0) > oldBest && (i.streakDays ?? 0) <= newBest)
      || (i.unlockRule === "SEASON" && !!i.unlockedAt && Date.now() - Date.parse(`${i.unlockedAt}Z`) < FRESH_GRANT_MS))) ?? null;
    const extended = before?.currentStreak != null && (streak?.currentStreak ?? 0) > before.currentStreak;
    const relit = before?.currentStreak === 0 && (before.highestStreak ?? 0) > 0 && (streak?.currentStreak ?? 0) >= 1;
    celebrate({ kind: crossed ? "milestone" : "lesson", streak: streak?.currentStreak ?? null, extended, relit, outfit: wardrobe?.equipped ?? null, unlocked });
  }, [queryClient, celebrate]);
}

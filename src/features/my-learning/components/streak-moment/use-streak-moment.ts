import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { StreakApi } from "@/shared/api/endpoints/learning-api";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { myLearningKeys, useStreak } from "../../lib/my-learning-data";
import { pendingMoment, type PendingMoment } from "./pending";

/** Where a moment is: the chip shows the old count, its flame is out, the new count shows, or it is over. */
export type MomentPhase = "before" | "out" | "after" | "done";

/**
 * Records on the account that the moment was shown; the returned `apply` puts the answer into the cached streak. A
 * moment calls it when it ends: the cache update re-renders the whole page, which would stall the moment's frames.
 */
export function useMarkStreakSeen() {
  const queryClient = useQueryClient();
  return useCallback((moment: PendingMoment) => {
    const answer = StreakApi.markSeen(moment.kind === "level" ? { milestone: moment.to } : { lost: true })
      .then((res) => res.data ?? null)
      // not recorded: it shows again on the next visit
      .catch(() => null);
    return { apply: async () => { const data = await answer; if (data) queryClient.setQueryData(myLearningKeys.streak, data); } };
  }, [queryClient]);
}

/**
 * The streak moment this visit plays, taken once from the server's streak (plan overflow-moments, step 8). With effects
 * off it is only recorded as seen. `chipDays` is what the chip shows while it plays.
 */
export function useStreakMoment(streak: number | null) {
  const { data } = useStreak();
  const still = useDecorativeMotionOff();
  const markSeen = useMarkStreakSeen();
  const pending = pendingMoment(data);
  const [moment, setMoment] = useState<PendingMoment | null>(null);
  const [phase, setPhase] = useState<MomentPhase>("before");
  // taken during render, so the chip never shows the new count before the moment
  if (pending && !moment) setMoment(pending);

  useEffect(() => {
    if (moment && still) void markSeen(moment).apply();
  }, [moment, still, markSeen]);

  const playing = moment != null && !still && phase !== "done";
  const before = moment == null ? null : moment.kind === "level" ? moment.from : moment.days;
  const chipDays = playing && (phase === "before" || phase === "out") ? before : streak;
  return { moment: playing ? moment : null, phase, setPhase, chipDays, flameOut: playing && phase === "out" };
}

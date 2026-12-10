import { lazy, Suspense, useCallback, useState } from "react";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";

// the Rive runtime loads only where a flame shows
const FlameRive = lazy(() => import("./FlameRive"));

/** The tier a day count shows: the milestones 3/7/30/100, the grey flame of a lost streak at 0. */
function flameTier(days: number) {
  return days <= 0 ? 0 : days < 3 ? 1 : days < 7 ? 3 : days < 30 ? 7 : days < 100 ? 30 : 100;
}

/**
 * The streak flame with a face (plan moments): its look follows `days`; a new `flare` number plays the bounce. The
 * tier's still shows while the free-plan splash plays, and always when decorative motion is off. Size it with a 4:5
 * box (the artboard is 120×150, the flame stands on the bottom edge).
 */
export function StreakFlame({ days, flare = 0, className }: { days: number; flare?: number; className?: string }) {
  const still = useDecorativeMotionOff();
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  return (
    <span aria-hidden className={cn("relative inline-block shrink-0", className)}>
      <img src={`/rive/flame/flame-${flameTier(days)}.png`} alt="" className={cn("absolute inset-0 size-full", ready && !still && "invisible")} />
      {still ? null : (
        <span className={cn("absolute inset-0", !ready && "invisible")}>
          <Suspense fallback={null}><FlameRive days={days} flare={flare} onReady={onReady} /></Suspense>
        </span>
      )}
    </span>
  );
}

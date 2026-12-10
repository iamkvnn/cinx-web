import { useEffect, useRef } from "react";

/**
 * Opened from a line of a list, a workspace lands on `target` once, a beat after it is `ready`.
 * Marked inside the timer: a strict-mode remount clears the first timer, and the second run must schedule again.
 */
export function useLandOnce<T>(target: T | null | undefined, ready: boolean, land: (target: T) => void) {
  const landed = useRef(false);
  useEffect(() => {
    if (landed.current || !target || !ready) return;
    const id = window.setTimeout(() => {
      landed.current = true;
      land(target);
    }, 120);
    return () => window.clearTimeout(id);
  }, [target, ready, land]);
}

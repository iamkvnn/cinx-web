import { useEffect, useState } from "react";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";

/** Counts from 0 up to `target` over `duration` ms each time `key` changes; reduced motion gets the number at once. */
export function useCountUp(target: number | null, key: string | null, duration = 900) {
  const reduced = useReducedMotion();
  const still = target === null || reduced || !key;
  const [frame, setFrame] = useState<{ key: string; value: number } | null>(null);
  useEffect(() => {
    if (still) return;
    let id = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setFrame({ key: key!, value: target! * (1 - Math.pow(1 - p, 3)) });
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [still, target, key, duration]);
  if (still) return target;
  return frame && frame.key === key ? frame.value : 0;
}

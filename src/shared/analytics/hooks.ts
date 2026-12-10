import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnalyticsApi } from "@/shared/api/endpoints/analytics-api";
import { useAnalyticsContext } from "./context";
import { trackOnce } from "./tracker";

export const EXPERIMENTS_KEY = ["reporting", "experiments", "me"] as const;
const SEEN_RATIO = 0.5;
const SEEN_MS = 1_000;

/**
 * The learner's variant of an experiment, assigned by the server. Undefined while it loads, so the surface waits
 * instead of flashing one variant and then the other; control when signed out, failed, or not running.
 */
export function useExperiment(key: string): string | undefined {
  const signedIn = useAnalyticsContext((s) => s.signedIn);
  const assignments = useQuery({
    queryKey: EXPERIMENTS_KEY,
    queryFn: async ({ signal }) => (await AnalyticsApi.assignments(signal)).data ?? [],
    enabled: signedIn,
    staleTime: 30 * 60_000,
    retry: 1,
  });
  if (!signedIn || assignments.isError) return "control";
  if (assignments.isPending) return undefined;
  return assignments.data.find((a) => a.experimentKey === key)?.variant ?? "control";
}

/**
 * Calls `onSeen` once, after the element has been at least half on screen for one second without a break. Returns
 * the ref to put on that element; a callback ref, so an element that appears later is still observed.
 */
export function useExposure(onSeen: () => void, enabled = true): (element: Element | null) => void {
  const callback = useRef(onSeen);
  const [element, setElement] = useState<Element | null>(null);
  useEffect(() => {
    callback.current = onSeen;
  }, [onSeen]);

  useEffect(() => {
    if (!enabled || !element || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= SEEN_RATIO) {
        timer ??= setTimeout(() => {
          observer.disconnect();
          callback.current();
        }, SEEN_MS);
      } else if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
    }, { threshold: [0, SEEN_RATIO] });
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [element, enabled]);

  return setElement;
}

/** Records the learner's first sight of an experiment's surface; the server keeps only the first per experiment. */
export function useExperimentExposure(key: string, variant: string | undefined, enabled = true) {
  return useExposure(() => {
    if (variant) trackOnce(`exp:${key}`, "experiment_exposed", { experimentKey: key, variant });
  }, enabled && variant !== undefined);
}

import { useEffect, useRef, useState } from "react";

const SEEN_RATIO = 0.5;
const SEEN_MS = 1_000;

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


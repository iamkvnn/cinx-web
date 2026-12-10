import { useLayoutEffect, useRef, useState } from "react";

/** Width and height of an element, kept current. */
export function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box] as const;
}

/** A pane size remembered on this device. */
export function readSizes<T extends object>(key: string): Partial<T> {
  try { return JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<T>; } catch { return {}; }
}

export function writeSizes(key: string, sizes: object) {
  try { localStorage.setItem(key, JSON.stringify(sizes)); } catch { /* no storage */ }
}

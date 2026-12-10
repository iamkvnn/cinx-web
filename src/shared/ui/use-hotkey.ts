import { useEffect, useRef } from "react";

const isMac = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

/** The label for the `mod` key in a shortcut hint: ⌘ on Apple devices, Ctrl elsewhere. */
export const modKeyLabel = isMac ? "⌘" : "Ctrl";

function typing(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[cmdk-root]")) return false;
  return target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName);
}

/**
 * Runs `fn` on a key combo such as "mod+k" (mod is ⌘ on Apple, Ctrl elsewhere; shift and alt are supported).
 * Ignored while typing in a field, except inside the command palette's own input. `guard.inside` also ignores a key
 * pressed within a matching element (a dialog); `guard.open` ignores it while any matching element is on the page.
 */
export function useHotkey(combo: string, fn: (event: KeyboardEvent) => void, enabled = true, guard?: { inside?: string; open?: string }) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });

  const inside = guard?.inside;
  const open = guard?.open;
  useEffect(() => {
    if (!enabled) return;
    const parts = combo.toLowerCase().split("+");
    const key = parts[parts.length - 1];
    // a symbol such as "/" may need Shift on another keyboard layout
    const symbol = key.toLowerCase() === key.toUpperCase();
    const want = { mod: parts.includes("mod"), shift: parts.includes("shift"), alt: parts.includes("alt") };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key || event.repeat) return;
      const mod = isMac ? event.metaKey : event.ctrlKey;
      if (mod !== want.mod || (event.shiftKey !== want.shift && !(symbol && !want.shift)) || event.altKey !== want.alt) return;
      if (typing(event.target)) return;
      if (inside && event.target instanceof Element && event.target.closest(inside)) return;
      if (open && document.querySelector(open)) return;
      event.preventDefault();
      latest.current(event);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [combo, enabled, inside, open]);
}

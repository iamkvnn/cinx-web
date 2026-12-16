import { useEffect, useRef, type KeyboardEvent } from "react";

const FOCUSABLE = "button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), video";

/**
 * CourseDialog's modal rules for panels that slide in: scroll lock, focus inside on open,
 * Tab kept inside, Esc closes, focus back to the opener on close.
 */
export function useModalFocus(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    // the composer when there is one (spec: focus to the composer), else the first control
    (panel?.querySelector<HTMLElement>("textarea:not(:disabled)") ?? panel?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    // on the document, so Esc still works once a click has moved focus off the panel
    const onEscape = (event: globalThis.KeyboardEvent) => event.key === "Escape" && close.current();
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("keydown", onEscape);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [open]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Tab" || !panelRef.current) return;
    const focusable = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return { panelRef, onKeyDown };
}

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/shared/lib/utils";

interface CourseDialogProps {
  labelledBy: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

const FOCUSABLE = "button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), video";

/** The course page's modal frame: portal, scrim click and Esc close, scroll lock, the app behind made inert, focus trap, focus back to the opener. */
export function CourseDialog({ labelledBy, onClose, className, children }: CourseDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // the app behind the modal is unreachable by keyboard and assistive tech while it is open; a frame later, so the
    // whole-app style pass does not land on the frame that opens the dialog
    const app = document.getElementById("root");
    const hide = requestAnimationFrame(() => app?.setAttribute("inert", ""));
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    // on the document, so Esc still works once a click has moved focus off the panel
    const onEscape = (event: globalThis.KeyboardEvent) => event.key === "Escape" && close.current();
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("keydown", onEscape);
      cancelAnimationFrame(hide);
      app?.removeAttribute("inert");
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Tab" || !panelRef.current) return;
    const focusable = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-50 grid grid-cols-1 place-items-center bg-[rgba(8,7,24,.72)] p-4 font-learn"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onKeyDown={onKeyDown}
        className={cn("max-h-[calc(100dvh-32px)] max-w-full overflow-y-auto", className)}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

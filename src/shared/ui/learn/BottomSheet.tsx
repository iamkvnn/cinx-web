import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { useModalFocus } from "./use-modal-focus";

type Detent = "half" | "full";

interface BottomSheetProps {
  open: boolean;
  /** ⌄ in the content, Esc, or a swipe down on the grab handle. */
  onClose: () => void;
  /** The dialog's accessible name. */
  label: string;
  /**
   * Heights the sheet can rest at, the first one being where it opens. With "half" it opens at about 55dvh,
   * the handle drags it up to full, and down closes it. Without the prop it is always full.
   */
  detents?: Detent[];
  children: ReactNode;
}

const HALF = 0.55;
const TOP_GAP = 48;

/** Full-screen sheet for small screens: covers the page to 48px from the top and slides up. Children stay mounted while closed. */
export function BottomSheet({ open, onClose, label, detents, children }: BottomSheetProps) {
  const { t } = useTranslation("common");
  const { panelRef, onKeyDown } = useModalFocus(open, onClose);
  const dragFrom = useRef<number | null>(null);
  const resizable = !!detents?.includes("half");
  const [detent, setDetent] = useState<Detent>(detents?.[0] ?? "full");
  // pixels the handle has been dragged from the resting height while a finger is down; up is negative
  const [drag, setDrag] = useState<{ dy: number; from: number } | null>(null);

  // each opening starts at the first detent again
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && resizable) setDetent(detents?.[0] ?? "full");
  }

  function onPointerUp(event: PointerEvent) {
    // a drag of 80px or more down the handle closes, like a native sheet
    if (dragFrom.current !== null && event.clientY - dragFrom.current > 80) onClose();
    dragFrom.current = null;
  }

  function startDrag(event: PointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragFrom.current = event.clientY;
    setDrag({ dy: 0, from: panelRef.current?.offsetHeight ?? 0 });
  }

  function moveDrag(event: PointerEvent) {
    if (dragFrom.current === null) return;
    const dy = event.clientY - dragFrom.current;
    setDrag((d) => (d ? { ...d, dy } : d));
  }

  function endDrag(event: PointerEvent) {
    const dy = dragFrom.current === null ? 0 : event.clientY - dragFrom.current;
    dragFrom.current = null;
    setDrag(null);
    if (Math.abs(dy) < 6) return setDetent((d) => (d === "half" ? "full" : "half"));
    if (detent === "half") {
      if (dy < -60) setDetent("full");
      else if (dy > 80) onClose();
    } else if (dy > 80) {
      if (detents?.includes("half")) setDetent("half");
      else onClose();
    }
  }

  function onHandleKey(event: KeyboardEvent) {
    if (event.key === "ArrowUp") setDetent("full");
    else if (event.key === "ArrowDown") {
      if (detent === "full") setDetent("half");
      else onClose();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  const full = typeof window === "undefined" ? 0 : window.innerHeight - TOP_GAP;
  const resting = detent === "half" ? `${HALF * 100}dvh` : `calc(100dvh - ${TOP_GAP}px)`;
  const height = drag ? `${Math.min(full, Math.max(0, drag.from - drag.dy))}px` : resting;

  // closed, the content stays mounted (hidden) so what it holds survives closing and reopening
  return createPortal(
    <div role="presentation" hidden={!open} className="fixed inset-0 z-overlay bg-scrim font-learn" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onKeyDown={onKeyDown}
        style={resizable ? { height } : undefined}
        className={cn(
          "absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-xl bg-canvas animate-sheet-up",
          resizable ? !drag && "transition-[height] duration-slow ease-standard motion-reduce:transition-none" : "top-12",
        )}
      >
        {resizable ? (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label={t("ux.sheet.handle")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={detent === "half" ? 50 : 100}
            tabIndex={0}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onHandleKey}
            className="grid h-5 shrink-0 cursor-grab touch-none place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40"
          >
            <span aria-hidden className="h-1 w-10 rounded-full bg-line-strong" />
          </div>
        ) : (
          <div
            aria-hidden
            onPointerDown={(e) => { dragFrom.current = e.clientY; }}
            onPointerUp={onPointerUp}
            className="grid h-5 shrink-0 cursor-grab touch-none place-items-center"
          >
            <span className="h-1 w-10 rounded-full bg-line-strong" />
          </div>
        )}
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

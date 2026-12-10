import { useEffect, useRef, useState, type ComponentType, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Tooltip } from "./Tooltip";

export interface SwipeAction {
  label: string;
  /** A lucide icon component. */
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: "brand" | "danger" | "neutral";
  onAction: () => void;
}

interface SwipeRowProps {
  /** Revealed by swiping right; a full swipe runs the first one. */
  leading?: SwipeAction[];
  /** Revealed by swiping left; a full swipe runs the first one. */
  trailing?: SwipeAction[];
  /** Classes for the row's own surface (it must stay opaque: it covers the actions). */
  className?: string;
  children: ReactNode;
}

const BUTTON = 72;
const FULL = 0.55;

const TONE = {
  brand: "bg-brand text-on-brand",
  danger: "bg-bad text-on-brand",
  neutral: "bg-line-strong text-fg",
} as const;

/**
 * A row with actions behind it. Touch: swipe to reveal, swipe all the way to run the first action. Mouse and
 * pen: no swipe; the actions are small icon buttons at the row's end on hover and focus. Keyboard: those same
 * buttons, reached by Tab (on a touch screen they appear only while focused).
 */
export function SwipeRow({ leading = [], trailing = [], className, children }: SwipeRowProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; base: number; locked: boolean } | null>(null);
  const moved = useRef(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const leadingWidth = leading.length * BUTTON;
  const trailingWidth = trailing.length * BUTTON;
  const open = offset !== 0;

  // tapping elsewhere puts an opened row back
  useEffect(() => {
    if (!open || dragging) return;
    const close = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOffset(0);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open, dragging]);

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== "touch") return;
    moved.current = false;
    start.current = { x: event.clientX, y: event.clientY, base: offset, locked: false };
  }

  function onPointerMove(event: PointerEvent) {
    const s = start.current;
    if (!s) return;
    const dx = event.clientX - s.x;
    if (!s.locked) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(event.clientY - s.y)) return;
      s.locked = true;
      moved.current = true;
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const width = rootRef.current?.offsetWidth ?? 0;
    setOffset(Math.min(leadingWidth ? width : 0, Math.max(trailingWidth ? -width : 0, s.base + dx)));
  }

  function end() {
    const s = start.current;
    start.current = null;
    if (!s?.locked) return;
    setDragging(false);
    const width = rootRef.current?.offsetWidth ?? 1;
    if (offset < 0) {
      if (-offset > width * FULL) {
        trailing[0]?.onAction();
        setOffset(0);
      } else setOffset(-offset > trailingWidth / 2 ? -trailingWidth : 0);
    } else if (offset > width * FULL) {
      leading[0]?.onAction();
      setOffset(0);
    } else setOffset(offset > leadingWidth / 2 ? leadingWidth : 0);
  }

  function run(action: SwipeAction) {
    setOffset(0);
    action.onAction();
  }

  const hidden = !open;
  return (
    <div ref={rootRef} className="group/swipe relative overflow-hidden">
      {/* the touch layer: sits behind the row, shown only on the side being pulled open (no bleed at rounded corners), out of reach of mouse and keyboard users who have the buttons below */}
      {(leading.length > 0 || trailing.length > 0) && (
        <>
          <div data-audit-skip aria-hidden={hidden} inert={hidden} className={cn("absolute inset-y-0 left-0 flex pointer-fine:hidden", offset <= 0 && "invisible")}>
            {leading.map((a) => (
              <ActionTile key={a.label} action={a} onRun={run} />
            ))}
          </div>
          <div data-audit-skip aria-hidden={hidden} inert={hidden} className={cn("absolute inset-y-0 right-0 flex pointer-fine:hidden", offset >= 0 && "invisible")}>
            {trailing.map((a) => (
              <ActionTile key={a.label} action={a} onRun={run} />
            ))}
          </div>
        </>
      )}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onClickCapture={(event) => {
          if (moved.current) {
            event.preventDefault();
            event.stopPropagation();
            moved.current = false;
          }
        }}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
        className={cn("relative touch-pan-y bg-surface", !dragging && "transition-transform duration-base ease-standard motion-reduce:transition-none", className)}
      >
        {children}
        {/* revealed on hover: the overlap audit measures it while it is invisible */}
        <div data-audit-skip className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-md bg-surface p-0.5 opacity-0 shadow-sm transition-opacity duration-fast pointer-coarse:pointer-events-none focus-within:opacity-100 pointer-fine:group-hover/swipe:opacity-100">
            {[...trailing, ...leading].map((action) => (
              <Tooltip key={action.label} content={action.label}>
                <button
                  type="button"
                  aria-label={action.label}
                  onClick={() => action.onAction()}
                  className={cn(
                    "grid size-8 cursor-pointer place-items-center rounded-sm text-fg-muted transition-colors duration-fast hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                    action.tone === "danger" && "hover:bg-bad-subtle hover:text-bad-strong",
                    action.tone === "brand" && "hover:bg-brand-subtle hover:text-brand",
                  )}
                >
                  <action.icon aria-hidden className="size-4" />
                </button>
              </Tooltip>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ActionTile({ action, onRun }: { action: SwipeAction; onRun: (action: SwipeAction) => void }) {
  return (
    <button
      type="button"
      onClick={() => onRun(action)}
      className={cn("flex flex-col items-center justify-center gap-1 text-xs font-semibold focus-visible:outline-none", TONE[action.tone])}
      style={{ width: BUTTON }}
    >
      <action.icon aria-hidden className="size-5" />
      {action.label}
    </button>
  );
}

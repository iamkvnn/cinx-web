import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/shared/lib/utils";

interface SplitterProps {
  orientation: "vertical" | "horizontal";
  /** The size it controls, in px. */
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  /** +1 when dragging right/down grows the size, -1 when it shrinks it. */
  direction?: 1 | -1;
  label: string;
  className?: string;
}

/** A pane divider: drag it, or focus it and use the arrow keys (Shift for bigger steps, Home/End for the ends). */
export function Splitter({ orientation, value, min, max, onChange, direction = 1, label, className }: SplitterProps) {
  const start = useRef<{ at: number; size: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const clamp = useCallback((n: number) => Math.round(Math.min(max, Math.max(min, n))), [min, max]);
  const vertical = orientation === "vertical";

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { at: vertical ? e.clientX : e.clientY, size: value };
    setDragging(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    const delta = (vertical ? e.clientX : e.clientY) - start.current.at;
    onChange(clamp(start.current.size + delta * direction));
  };
  const up = () => { start.current = null; setDragging(false); };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 64 : 16;
    const grow = vertical ? "ArrowRight" : "ArrowDown";
    const shrink = vertical ? "ArrowLeft" : "ArrowUp";
    if (e.key === grow) onChange(clamp(value + step * direction));
    else if (e.key === shrink) onChange(clamp(value - step * direction));
    else if (e.key === "Home") onChange(min);
    else if (e.key === "End") onChange(max);
    else return;
    e.preventDefault();
  };

  return (
    <div
      role="separator"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className={cn(
        "group relative flex shrink-0 touch-none items-center justify-center outline-none",
        vertical ? "w-2 cursor-col-resize" : "h-2 cursor-row-resize",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "rounded-full bg-line transition-[background-color,transform] duration-fast ease-standard group-hover:bg-brand/50 group-focus-visible:bg-brand",
          vertical ? "h-10 w-1 group-hover:scale-y-150" : "h-1 w-10 group-hover:scale-x-150",
          dragging && "bg-brand",
        )}
      />
    </div>
  );
}

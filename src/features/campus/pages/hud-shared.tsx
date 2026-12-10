import { useRef, useState } from "react";
import { cn } from "@/shared/lib/utils";

/** A thumb stick for touch screens; hidden where a mouse is the main pointer. */
export function Joystick({ onMove, className }: { onMove: (x: number, y: number) => void; className?: string }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const origin = useRef<{ x: number; y: number } | null>(null);
  const R = 46;
  const move = (cx: number, cy: number) => {
    if (!origin.current) return;
    let dx = cx - origin.current.x, dy = cy - origin.current.y;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
    setKnob({ x: dx, y: dy });
    onMove(dx / R, -dy / R);
  };
  const end = () => {
    origin.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      aria-hidden
      className={cn("absolute hidden size-32 touch-none rounded-full bg-white/30 ring-2 ring-white/60 backdrop-blur pointer-coarse:block", className)}
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => move(e.clientX, e.clientY)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span className="absolute left-1/2 top-1/2 size-14 rounded-full bg-surface shadow-md" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
    </div>
  );
}

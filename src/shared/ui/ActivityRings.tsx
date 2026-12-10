import { useEffect, useState } from "react";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";

type Tone = "brand" | "ok" | "warn";

export interface ActivityRing {
  value: number;
  goal: number;
  tone: Tone;
  /** What the ring counts ("Minutes"); listed in the accessible name. */
  label: string;
}

interface ActivityRingsProps {
  /** Outermost first. */
  rings: ActivityRing[];
  /** Side in px. */
  size?: number;
  /** Ring thickness in px. */
  stroke?: number;
  className?: string;
}

const TONE: Record<Tone, { track: string; fill: string; over: string }> = {
  brand: { track: "stroke-brand-subtle", fill: "stroke-brand", over: "stroke-brand-depth" },
  ok: { track: "stroke-ok-subtle", fill: "stroke-ok", over: "stroke-ok-strong" },
  warn: { track: "stroke-warn-subtle", fill: "stroke-warn", over: "stroke-warn-strong" },
};

/** Concentric goal rings, Apple Fitness style. A ring past its goal laps itself in a darker tone, up to two laps. */
export function ActivityRings({ rings, size = 120, stroke = 12, className }: ActivityRingsProps) {
  const reduced = useReducedMotion();
  const [filled, setFilled] = useState(reduced);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setFilled(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const gap = Math.max(2, Math.round(stroke / 4));
  const name = rings.map((r) => `${r.label}: ${r.value}/${r.goal}`).join(", ");
  const mid = size / 2;

  return (
    <svg role="img" aria-label={name} viewBox={`0 0 ${size} ${size}`} width={size} height={size} className={cn("shrink-0 -rotate-90", className)}>
      {rings.map((ring, index) => {
        const radius = mid - stroke / 2 - index * (stroke + gap);
        if (radius <= stroke / 2) return null;
        const tone = TONE[ring.tone];
        const circumference = 2 * Math.PI * radius;
        const progress = ring.goal > 0 ? Math.min(ring.value / ring.goal, 2) : 0;
        const first = filled ? Math.min(progress, 1) : 0;
        const second = filled ? Math.max(progress - 1, 0) : 0;
        const dash = (share: number) => ({
          strokeDasharray: circumference,
          strokeDashoffset: circumference * (1 - share),
          transition: reduced ? "none" : "stroke-dashoffset 900ms var(--ease-standard)",
          // a lap of zero would still print a round cap
          opacity: share > 0 ? 1 : 0,
        });
        return (
          <g key={index} fill="none" strokeWidth={stroke} strokeLinecap="round">
            <circle cx={mid} cy={mid} r={radius} className={tone.track} />
            <circle cx={mid} cy={mid} r={radius} className={tone.fill} style={dash(first)} />
            {progress > 1 ? <circle cx={mid} cy={mid} r={radius} className={tone.over} style={dash(second)} /> : null}
          </g>
        );
      })}
    </svg>
  );
}

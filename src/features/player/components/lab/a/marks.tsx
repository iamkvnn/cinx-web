import type { CSSProperties } from "react";
import { Bug, Check, CircleDashed, FileWarning, Hourglass, MemoryStick, X, type LucideIcon } from "lucide-react";
import type { LabCaseStatus } from "@/shared/types/lab";
import { cn } from "@/shared/lib/utils";
import { useCountUp } from "./motion";
import { short } from "./format";

const ICON: Record<LabCaseStatus, LucideIcon> = { PASSED: Check, WRONG_ANSWER: X, TIME_LIMIT: Hourglass, MEMORY_LIMIT: MemoryStick, RUNTIME_ERROR: Bug, OUTPUT_LIMIT: FileWarning };

const DOT = {
  sm: "size-4 [&_svg]:size-2.5",
  md: "size-6 [&_svg]:size-3.5",
  lg: "size-16 [&_svg]:size-7",
};

/** A case's verdict as a solid disc: lime with a check when it passed, red with the reason's icon when not. */
export function StatusDot({ status, size = "md", className, style }: { status: LabCaseStatus | "pending"; size?: keyof typeof DOT; className?: string; style?: CSSProperties }) {
  if (status === "pending") {
    return <span aria-hidden style={style} className={cn("grid shrink-0 place-items-center rounded-full text-fg-subtle", DOT[size], className)}><CircleDashed /></span>;
  }
  const Icon = ICON[status];
  return (
    <span aria-hidden style={style} className={cn("grid shrink-0 place-items-center rounded-full", status === "PASSED" ? "bg-pop text-on-pop" : "bg-bad text-white", DOT[size], className)}>
      <Icon strokeWidth={3} />
    </span>
  );
}

const R = 27;
const C = 2 * Math.PI * R;

interface ScoreRingProps {
  value: number;
  max: number;
  /** Where the pass line sits on the ring; none for a run on the sample cases. */
  pass?: number;
  tone: "ok" | "brand";
  /** Changes when a new result lands, so the arc and the number play once. */
  playKey: string;
  label: string;
}

/** The result as a ring that fills to the score, the number counting up inside it and a tick at the pass line. */
export function ScoreRing({ value, max, pass, tone, playKey, label }: ScoreRingProps) {
  const shown = useCountUp(value, playKey) ?? value;
  const frac = Math.max(0, Math.min(1, value / max));
  return (
    <span role="img" aria-label={label} className="relative grid size-16 shrink-0 place-items-center">
      <svg aria-hidden viewBox="0 0 64 64" className="absolute inset-0 size-full">
        <circle cx="32" cy="32" r={R} fill="none" strokeWidth="6" className="stroke-line" />
        <circle
          key={playKey}
          cx="32" cy="32" r={R} fill="none" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 32 32)"
          className={cn("laba-arc", tone === "ok" ? "stroke-ok" : "stroke-brand")}
          style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac), "--c": C } as CSSProperties}
        />
        {pass !== undefined ? (
          <g transform={`rotate(${(pass / max) * 360} 32 32)`}><line x1="32" y1="2" x2="32" y2="10" strokeWidth="2.5" strokeLinecap="round" className="stroke-fg" /></g>
        ) : null}
      </svg>
      <span className="relative flex flex-col items-center font-extrabold tabular-nums leading-none tracking-tight text-fg">
        <span className="text-lg">{short(Number.isInteger(value) ? Math.round(shown) : Math.round(shown * 10) / 10)}</span>
        <span className="mt-0.5 text-xs font-bold text-fg-subtle">/{max}</span>
      </span>
    </span>
  );
}

/** While the attempt is queued or running: the same ring, an arc going round (still under reduced motion). */
export function WaitRing({ label }: { label: string }) {
  return (
    <span role="img" aria-label={label} className="relative grid size-16 shrink-0 place-items-center">
      <svg aria-hidden viewBox="0 0 64 64" className="absolute inset-0 size-full animate-spin motion-reduce:animate-none">
        <circle cx="32" cy="32" r={R} fill="none" strokeWidth="6" className="stroke-line" />
        <circle cx="32" cy="32" r={R} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-brand" style={{ strokeDasharray: `${C * 0.25} ${C}` }} />
      </svg>
    </span>
  );
}

/** A bar from 0 to 100 with a tick where the pass score sits. */
export function ScoreMeter({ value, pass, tone, className }: { value: number; pass: number; tone: "ok" | "brand"; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block h-1.5 w-full rounded-full bg-soft", className)}>
      <span className={cn("absolute inset-y-0 left-0 rounded-full", tone === "ok" ? "bg-ok" : "bg-brand")} style={{ width: `${Math.min(100, value)}%` }} />
      <span className="absolute -inset-y-1 w-0.5 rounded-full bg-fg/70" style={{ left: `calc(${pass}% - 1px)` }} />
    </span>
  );
}

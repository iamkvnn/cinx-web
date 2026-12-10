import { cn } from "@/shared/lib/utils";

const OK = "var(--color-ok)";
const WARN = "var(--color-warn)";
const BRAND = "var(--color-brand)";
const BAD = "var(--color-bad)";
const RING = "var(--color-line-strong)";
const TRACK = "var(--color-line)";

export type CircleState = "ok" | "part" | "todo" | "err";

/** The 18px checklist circle: tick, amber pie, empty ring or red ring. Colour lives only in these glyphs. */
export function StatusCircle({ state, fraction = 0.5, className }: { state: CircleState; fraction?: number; className?: string }) {
  return (
    <svg viewBox="0 0 18 18" width={18} height={18} aria-hidden className={cn("shrink-0", className)}>
      {state === "ok" ? (
        <>
          <circle cx="9" cy="9" r="9" fill={OK} />
          <path d="M5.2 9.3l2.6 2.6 5-5.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : state === "part" ? (
        <>
          <circle cx="9" cy="9" r="8.25" fill="none" stroke={WARN} strokeWidth="1.5" />
          {/* a pie: a 9-wide stroke on a 4.5 radius circle, dashed to the fraction of its circumference */}
          <circle cx="9" cy="9" r="4.5" fill="none" stroke={WARN} strokeWidth="9" strokeDasharray={`${Math.max(0, Math.min(1, fraction)) * 28.27} 28.27`} transform="rotate(-90 9 9)" />
        </>
      ) : (
        <circle cx="9" cy="9" r="8.25" fill="none" stroke={state === "err" ? BAD : RING} strokeWidth="1.5" />
      )}
    </svg>
  );
}

export type DotState = "ok" | "none" | "unknown" | "uploading";

/** The 14px lesson dot: green with content, amber ring without, grey while readiness loads, progress ring uploading. */
export function LessonDot({ state, percent = 0, label }: { state: DotState; percent?: number; label: string }) {
  return (
    <svg viewBox="0 0 14 14" width={14} height={14} role="img" aria-label={label} className="shrink-0">
      <title>{label}</title>
      {state === "ok" ? (
        <circle cx="7" cy="7" r="4" fill={OK} />
      ) : state === "none" ? (
        <circle cx="7" cy="7" r="3.5" fill="none" stroke={WARN} strokeWidth="1.5" />
      ) : state === "unknown" ? (
        <circle cx="7" cy="7" r="3.5" fill="none" stroke={RING} strokeWidth="1.5" />
      ) : (
        <>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke={TRACK} strokeWidth="2" />
          <circle cx="7" cy="7" r="5.5" fill="none" stroke={BRAND} strokeWidth="2" strokeLinecap="round" strokeDasharray={`${(Math.min(100, percent) / 100) * 34.56} 34.56`} transform="rotate(-90 7 7)" />
        </>
      )}
    </svg>
  );
}

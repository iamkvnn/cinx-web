import type { CSSProperties } from "react";
import { cn } from "@/shared/lib/utils";
import { RollingNumber } from "@/shared/ui/RollingNumber";

interface ProgressRingProps {
  /** 0–100 */
  value: number;
  /** px */
  size?: number;
  /** ring colour; a CSS colour value */
  color?: string;
  /** track colour */
  track?: string;
  /** centre colour (the hole) */
  hole?: string;
  /** centre text; also the aria-label */
  label: string;
  className?: string;
  textClassName?: string;
}

/** A conic progress ring with the value in the middle (posters, tiles, the week card). */
export function ProgressRing({ value, size = 64, color = "var(--color-brand)", track = "var(--color-soft)", hole = "var(--color-surface)", label, className, textClassName }: ProgressRingProps) {
  const pct = Math.max(0, Math.min(100, value));
  const style: CSSProperties = {
    width: size,
    height: size,
    background: `conic-gradient(${color} ${pct}%, ${track} 0)`,
  };
  const inset = Math.max(4, Math.round(size / 11));
  return (
    <span role="img" aria-label={label} className={cn("relative grid shrink-0 place-items-center rounded-full", className)} style={style}>
      <span aria-hidden className="absolute rounded-full" style={{ inset, background: hole }} />
      <b aria-hidden className={cn("relative text-[13.5px] font-extrabold leading-none", textClassName)}><RollingNumber value={Math.round(pct)} format={(n) => `${n}%`} /></b>
    </span>
  );
}

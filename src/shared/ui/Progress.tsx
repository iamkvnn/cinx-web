import { cn } from "@/shared/lib/utils";

interface ProgressProps {
  value: number;
  max?: number;
  /** Read out with the value; required, because a bar alone says nothing to a screen reader. */
  label: string;
  /** brand while in progress, pop for done or streak, ok for a passed target. */
  tone?: "brand" | "pop" | "ok";
  size?: "sm" | "md";
  /** "16/28 bài" or "57%" printed at the right of the bar. */
  valueText?: string;
  className?: string;
}

const fill = { brand: "bg-brand", pop: "bg-pop", ok: "bg-ok" } as const;

/** A course, path or goal progress bar. */
export function Progress({ value, max = 100, label, tone = "brand", size = "md", valueText, className }: ProgressProps) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        className={cn("min-w-0 flex-1 overflow-hidden rounded-full bg-soft", size === "sm" ? "h-1.5" : "h-2")}
      >
        <div className={cn("h-full rounded-full transition-[width] duration-slow ease-standard", fill[tone])} style={{ width: `${percent}%` }} />
      </div>
      {valueText ? <span className="shrink-0 text-sm font-semibold tabular-nums text-fg-muted">{valueText}</span> : null}
    </div>
  );
}

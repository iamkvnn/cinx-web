import * as React from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

interface ChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  /** A toggle (filter, kind, template) when set; a plain action chip when left undefined. */
  pressed?: boolean;
  count?: number;
  size?: "sm" | "md";
  /** Adds an ✕ that removes an applied filter; the chip itself then shows it as on. */
  onRemove?: () => void;
}

const base = [
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-semibold",
  "transition-colors duration-fast ease-standard [&_svg]:size-3.5",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-50",
].join(" ");
const sizes = { sm: "h-7 px-2.5 text-xs", md: "h-8 px-3 text-sm" } as const;
const on = "bg-brand text-on-brand";
const off = "bg-surface text-fg-muted shadow-xs hover:text-fg";

/** Filter, kind and template chips; the studio's former `chip()` and the learner's topic pills. */
export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(({ pressed, count, size = "md", onRemove, className, children, ...props }, ref) => {
  const { t } = useTranslation("common");
  if (onRemove) {
    return (
      <span className={cn(base, sizes[size], on, "pr-1", className)}>
        {children}
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("chip.remove")}
          className="-my-1 grid size-6 place-items-center rounded-full hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X aria-hidden />
        </button>
      </span>
    );
  }
  return (
    <button ref={ref} type="button" aria-pressed={pressed} className={cn(base, sizes[size], pressed ? on : off, className)} {...props}>
      {children}
      {count !== undefined ? <span className={cn("tabular-nums", pressed ? "text-on-brand/80" : "text-fg-subtle")}>{count}</span> : null}
    </button>
  );
});
Chip.displayName = "Chip";

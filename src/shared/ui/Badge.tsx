import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/lib/utils";

/** Status and count pills. `bad` is for work that is actually late, not for everything waiting (diagnosis U8). */
const badgeVariants = cva("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm font-semibold tabular-nums [&_svg]:size-3.5", {
  variants: {
    tone: {
      neutral: "bg-soft text-fg-muted",
      brand: "bg-brand-subtle text-brand",
      ok: "bg-ok-subtle text-ok-strong",
      warn: "bg-warn-subtle text-warn-strong",
      bad: "bg-bad-subtle text-bad-strong",
      ai: "bg-ai-subtle text-ai",
      pop: "bg-pop-subtle text-on-pop",
      solid: "bg-ink text-white",
    },
    size: {
      sm: "h-5 px-1.5 text-xs",
      md: "h-6 px-2 text-xs",
    },
  },
  defaultVariants: { tone: "neutral", size: "md" },
});

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...props} />;
}

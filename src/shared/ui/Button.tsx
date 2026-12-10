import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/**
 * The one button. Learner and studio share it; the studio scope (html[data-area=studio]) makes its type and
 * radius denser. `tactile` is the learner's pressed-edge primary; the studio's former `btn()` looks map to
 * primary, secondary, soft, ok, danger, dangerSoft and ghost.
 */
const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold",
    "transition-[background-color,box-shadow,color,transform] duration-fast ease-standard",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    "[&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand shadow-xs hover:bg-brand-hover",
        tactile: "tactile bg-brand font-bold text-on-brand hover:bg-brand-hover",
        secondary: "bg-surface text-fg shadow-xs hover:bg-soft",
        soft: "bg-brand-subtle text-brand hover:bg-brand/15",
        ghost: "text-fg-muted hover:bg-soft hover:text-fg",
        ok: "bg-ok-strong text-white hover:bg-ok-strong/90",
        danger: "bg-bad-strong text-white hover:bg-bad-strong/90",
        dangerSoft: "bg-bad-subtle text-bad-strong hover:bg-bad/10",
        link: "h-auto min-h-6 min-w-6 px-0 text-brand underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 rounded-sm px-3 text-sm [&_svg]:size-3.5",
        md: "h-10 rounded-md px-4 text-base [&_svg]:size-4",
        lg: "h-12 rounded-md px-5 text-lg [&_svg]:size-5",
        icon: "size-10 rounded-md [&_svg]:size-4",
        iconSm: "size-8 rounded-sm [&_svg]:size-3.5",
      },
    },
    compoundVariants: [{ variant: "link", class: "h-auto min-h-6 px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "content">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Disables the button and shows a spinner in front of the label. */
  loading?: boolean;
  content?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, disabled, children, content, ...props }, ref) => {
    const contentToRender = children || content;

    if (asChild) {
      return (
        <Slot ref={ref} className={cn(buttonVariants({ variant, size }), className)} aria-disabled={disabled || loading || undefined} {...props}>
          {contentToRender}
        </Slot>
      );
    }

    return (
      <button ref={ref} type="button" className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
        {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {contentToRender}
      </button>
    );
  },
);
Button.displayName = "Button";

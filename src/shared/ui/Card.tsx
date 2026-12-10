import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/shared/lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Lift on hover; for a card that is a link or a button as a whole. */
  interactive?: boolean;
  padding?: "none" | "sm" | "md";
  /** Render the child (a Link, an article) with the card's look. */
  asChild?: boolean;
}

const pad = { none: "", sm: "p-3", md: "p-4 sm:p-5" } as const;

/** A surface with a hairline: the panel every list, form and summary sits on. */
export const Card = React.forwardRef<HTMLDivElement, CardProps>(({ interactive, padding = "md", asChild, className, ...props }, ref) => {
  const Comp = asChild ? Slot : "div";
  return (
    <Comp
      ref={ref}
      className={cn(
        "rounded-lg bg-surface shadow-sm",
        pad[padding],
        interactive && "transition-shadow duration-fast ease-standard hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
        className,
      )}
      {...props}
    />
  );
});
Card.displayName = "Card";

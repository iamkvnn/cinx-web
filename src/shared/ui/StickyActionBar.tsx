import { useEffect, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

interface StickyActionBarProps {
  children: ReactNode;
  /** `bottom` pins to the viewport (buy, save, submit); `inline` sticks inside its scrolling parent. */
  position?: "bottom" | "inline";
  className?: string;
}

/**
 * The primary action that must stay in reach while the page scrolls. At the bottom of the viewport it lifts
 * the assistant button above itself (body[data-fab-lift], see globals.css), so the two never overlap.
 */
export function StickyActionBar({ children, position = "bottom", className }: StickyActionBarProps) {
  useEffect(() => {
    if (position !== "bottom") return;
    document.body.dataset.fabLift = "";
    return () => {
      delete document.body.dataset.fabLift;
    };
  }, [position]);

  return (
    <div
      data-pinned-bar={position === "bottom" ? "" : undefined}
      className={cn(
        "z-sticky flex items-center gap-3 bg-surface/95 px-4 py-3 shadow-md backdrop-blur",
        position === "bottom" ? "fixed inset-x-0 bottom-(--bottom-offset) pb-safe sm:pb-3" : "sticky bottom-0 rounded-lg",
        className,
      )}
    >
      {children}
    </div>
  );
}

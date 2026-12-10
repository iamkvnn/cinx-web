import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

/** A key in a shortcut hint ("⌘K", "Esc"); purely visual, so the shortcut also needs a labelled control. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-xs bg-soft px-1 font-code text-xs font-medium text-fg-muted shadow-xs", className)}>
      {children}
    </kbd>
  );
}

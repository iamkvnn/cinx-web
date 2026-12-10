import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Kbd as StudioKbd } from "../../ui/StudioBits";

/** The studio's key cap at the editor's 12px floor (ui-spec § A11y: the preview's 10.5px labels are built at 12px). */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <StudioKbd className={cn("h-[22px] min-w-[22px] text-xs", className)}>{children}</StudioKbd>;
}

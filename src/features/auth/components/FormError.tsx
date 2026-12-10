import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/** A failure of the whole form (a wrong password, a lock), above the submit button; the field errors stay on their fields. */
export function FormError({ children, shake }: { children: ReactNode; shake?: number }) {
  return (
    // a new `shake` count remounts the box, which replays the nudge
    <p key={shake} role="alert" className={cn("m-0 flex items-start gap-2 rounded-md bg-bad-subtle px-3 py-2.5 text-sm font-medium text-bad-strong", shake ? "au-shake" : undefined)}>
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

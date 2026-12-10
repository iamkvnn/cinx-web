import { useRef, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { useCollapsingTitle } from "./use-collapsing-title";

interface PageHeaderProps {
  title: ReactNode;
  /** A short uppercase line above the title (area · page). */
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Buttons; they wrap under the title on a phone. */
  actions?: ReactNode;
  className?: string;
  /** Hands a string title to the nav (`useCollapsedTitle`) while this heading is scrolled out of view. */
  collapse?: boolean;
}

/** The page's h1 and its actions. Hero art, when a page has any, goes below it, never in place of the action. */
export function PageHeader({ title, eyebrow, description, actions, className, collapse }: PageHeaderProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useCollapsingTitle(heading, collapse && typeof title === "string" ? title : null);
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}>
      <div className="grid min-w-0 gap-1">
        {eyebrow ? <p className="m-0 text-xs font-bold uppercase tracking-wide text-fg-subtle">{eyebrow}</p> : null}
        <h1 ref={heading} className="m-0 text-balance text-2xl font-extrabold text-fg sm:text-3xl">{title}</h1>
        {description ? <p className="m-0 max-w-prose text-base text-fg-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

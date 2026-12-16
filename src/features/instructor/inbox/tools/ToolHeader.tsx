import { useEffect, useRef, type ReactNode } from "react";
import type { InboxKind } from "@/shared/types";
import { KindTile, ProgressBar } from "../../ui/StudioBits";

interface ToolHeaderProps {
  kind: InboxKind;
  title: string;
  subtitle?: ReactNode;
  /** "1/4 đã chấm · còn ~9 phút" with its bar */
  progress?: { label: string; value: number };
  /** right side controls (the certificates' segmented filter) */
  aside?: ReactNode;
  /** focus moves to the heading when the group opens (ui-spec § A11y) */
  focusKey: string;
}

/** The header of every tool: kind tile, the group title as the zone's h2, the course line and the progress. */
export function ToolHeader({ kind, title, subtitle, progress, aside, focusKey }: ToolHeaderProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // only when the group was opened from the queue (or on load), never while the instructor types in the search
  useEffect(() => {
    const active = document.activeElement;
    if (!active || active === document.body || active.hasAttribute("data-queue-card")) headingRef.current?.focus({ preventScroll: true });
  }, [focusKey]);

  return (
    <div className="flex flex-wrap items-center gap-3.5 bg-surface px-[22px] py-3.5 shadow-[0_1px_0_var(--color-line)]">
      <KindTile kind={kind} size={38} />
      <div className="min-w-0 flex-1">
        <h2 ref={headingRef} tabIndex={-1} className="m-0 truncate text-base font-extrabold leading-snug outline-none">{title}</h2>
        {subtitle ? <p className="m-0 text-[12.5px] font-medium text-fg-subtle">{subtitle}</p> : null}
      </div>
      {progress ? (
        <div className="text-right text-xs font-bold text-fg-muted max-sm:w-full max-sm:text-left">
          {progress.label}
          <ProgressBar value={progress.value} className="mt-1.5 w-[180px] max-sm:w-full" />
        </div>
      ) : null}
      {aside}
    </div>
  );
}

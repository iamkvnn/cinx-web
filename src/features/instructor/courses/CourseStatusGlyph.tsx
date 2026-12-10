import { useTranslation } from "react-i18next";
import type { CourseLifecycle } from "@/shared/types";
import { cn } from "@/shared/lib/utils";

interface CourseStatusGlyphProps {
  lifecycle: CourseLifecycle;
  /** draws the word after the glyph */
  withLabel?: boolean;
  className?: string;
}

const OK = "var(--color-ok)";
const BAD = "var(--color-bad)";
const BRAND = "var(--color-brand)";
const MUTED = "var(--color-fg-subtle)";

/** The 14px shapes (kr-base): dashed = draft, half = in review, check = live, ! = needs changes, box = archived. */
function Shape({ lifecycle }: { lifecycle: CourseLifecycle }) {
  switch (lifecycle) {
    case "DRAFT":
      return <circle cx="7" cy="7" r="5.5" fill="none" stroke={MUTED} strokeWidth="1.5" strokeDasharray="2.2 2" />;
    case "IN_REVIEW":
      return (
        <>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke={BRAND} strokeWidth="1.5" />
          <path d="M7 3.2a3.8 3.8 0 0 1 0 7.6z" fill={BRAND} />
        </>
      );
    case "LIVE":
      return (
        <>
          <circle cx="7" cy="7" r="6.2" fill={OK} />
          <path d="M4.4 7.2l1.8 1.8 3.4-3.6" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "NEEDS_FIX":
      return (
        <>
          <circle cx="7" cy="7" r="6.2" fill={BAD} />
          <path d="M7 3.8v3.8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="7" cy="10" r="1" fill="#fff" />
        </>
      );
    default:
      return (
        <>
          <rect x="1.8" y="2.5" width="10.4" height="3" rx="1" fill="none" stroke={MUTED} strokeWidth="1.4" />
          <path d="M2.8 5.5v5a1 1 0 0 0 1 1h6.4a1 1 0 0 0 1-1v-5M5.6 8h2.8" fill="none" stroke={MUTED} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
  }
}

/** The bare shape, hidden from assistive tech: for places where the text next to it says the state. */
export function LifecycleGlyph({ lifecycle }: { lifecycle: CourseLifecycle }) {
  return (
    <svg viewBox="0 0 14 14" width={14} height={14} aria-hidden className="shrink-0">
      <Shape lifecycle={lifecycle} />
    </svg>
  );
}

/**
 * The course's lifecycle as a small glyph (Linear's grammar, D83): the shape carries the state and colour lives only
 * inside these 14px. With the label the word follows in the body colour.
 */
export function CourseStatusGlyph({ lifecycle, withLabel = false, className }: CourseStatusGlyphProps) {
  const { t } = useTranslation("studio");
  const word = t(`courses.lifecycle.${lifecycle}`);
  const svg = (
    <svg viewBox="0 0 14 14" width={14} height={14} aria-hidden={withLabel ? true : undefined} role={withLabel ? undefined : "img"} aria-label={withLabel ? undefined : word} className="shrink-0">
      <Shape lifecycle={lifecycle} />
    </svg>
  );
  if (!withLabel) return svg;
  return (
    <span className={cn("inline-flex items-center gap-[7px] whitespace-nowrap text-[13px] font-semibold text-fg", className)}>
      {svg}
      {word}
    </span>
  );
}

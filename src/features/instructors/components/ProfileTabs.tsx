import { useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { InstructorTab } from "../lib/instructorUrl";

interface ProfileTabsProps {
  value: InstructorTab;
  courseCount: number;
  onChange: (tab: InstructorTab) => void;
}

const TABS: InstructorTab[] = ["courses", "about"];

/** Khoá học / Giới thiệu. Arrow keys move between the tabs; the panel it controls has id `instructor-panel`. */
export function ProfileTabs({ value, courseCount, onChange }: ProfileTabsProps) {
  const { t } = useTranslation("instructors");
  const refs = useRef<Record<InstructorTab, HTMLButtonElement | null>>({ courses: null, about: null });

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, tab: InstructorTab) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    onChange(next);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label={t("tabs.label")} className="flex gap-1 shadow-[0_1px_0_var(--color-line)]">
      {TABS.map((tab) => {
        const selected = tab === value;
        return (
          <button
            key={tab}
            ref={(node) => { refs.current[tab] = node; }}
            id={`instructor-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls="instructor-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab)}
            onKeyDown={(event) => onKeyDown(event, tab)}
            className={cn(
              "relative inline-flex h-12 items-center gap-2 px-4 text-[15px] font-bold",
              selected ? "text-fg after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-[3px] after:bg-brand" : "text-fg-muted hover:text-fg",
            )}
          >
            {t(`tabs.${tab}`)}
            {tab === "courses" && courseCount > 0 ? <small className="text-[13px] font-bold text-fg-subtle">{formatNumber(courseCount)}</small> : null}
          </button>
        );
      })}
    </div>
  );
}

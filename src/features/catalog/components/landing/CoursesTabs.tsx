import { useRef, type KeyboardEvent } from "react";
import type { CategoryResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";

interface CoursesTabsProps {
  categories: CategoryResponse[];
  /** "all" or a category id. */
  value: string;
  onChange: (value: string) => void;
  allLabel: string;
}

/** Controlled topic tabs; the parent owns the selection, so a late categories load never resets it. */
export function CoursesTabs({ categories, value, onChange, allLabel }: CoursesTabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabs = [{ id: "all", name: allLabel }, ...categories.filter((c) => c.id && c.name).map((c) => ({ id: c.id!, name: c.name! }))];

  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((tab, index) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              "h-10 shrink-0 whitespace-nowrap rounded-xl px-4 text-sm font-bold transition",
              selected ? "bg-brand text-on-brand shadow-[0_3px_0_var(--color-brand-depth)]" : "bg-surface text-fg-muted shadow-[0_0_0_1px_var(--color-line)] hover:text-fg",
            )}
          >
            {tab.name}
          </button>
        );
      })}
    </div>
  );
}

import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { Topic } from "./onboarding-data";

interface TopicPillsProps {
  topics: Topic[];
  selected: string[];
  onToggle: (id: string) => void;
}

/** The topics as toggle pills; the tick and the ring show a pick beside the colour. */
export function TopicPills({ topics, selected, onToggle }: TopicPillsProps) {
  const { t } = useTranslation("onboarding");
  return (
    <div role="group" aria-label={t("interests.groupLabel")} className="flex flex-wrap gap-2.5">
      {topics.map((topic) => {
        const on = selected.includes(topic.id);
        return (
          <button
            key={topic.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(topic.id)}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14.5px] font-bold",
              on ? "bg-brand-subtle text-brand shadow-[inset_0_0_0_2px_var(--color-brand)]" : "bg-surface shadow-[inset_0_0_0_1.5px_var(--color-line)] hover:bg-soft",
            )}
          >
            {on ? <Check aria-hidden className="size-4" /> : null}
            {topic.name}
            <small className={cn("text-[12.5px] font-semibold", on ? "text-brand" : "text-fg-subtle")}>{formatNumber(topic.courseCount)}</small>
          </button>
        );
      })}
    </div>
  );
}

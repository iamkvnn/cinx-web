import { useId } from "react";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { LearningProfileAnswers } from "@/shared/types";
import { GOALS, LANGUAGES, LEVELS, MINUTES } from "../lib/learning-profile";

/** The four profile questions as single-choice pills; picking the chosen pill again clears it, since every answer is optional. */
export function LearningProfileFields({ value, onChange, large = false }: {
  value: LearningProfileAnswers;
  onChange: (next: LearningProfileAnswers) => void;
  /** the onboarding page's bigger pills */
  large?: boolean;
}) {
  const { t } = useTranslation("profile");
  return (
    <div className="grid gap-6">
      <Choice label={t("learning.goal.label")} large={large} selected={value.goal ?? null} onSelect={(goal) => onChange({ ...value, goal })}
        options={GOALS.map((goal) => ({ value: goal, label: t(`learning.goal.${goal}`) }))} />
      <Choice label={t("learning.level.label")} large={large} selected={value.level ?? null} onSelect={(level) => onChange({ ...value, level })}
        options={LEVELS.map((level) => ({ value: level, label: t(`learning.level.${level}`) }))} />
      <Choice label={t("learning.minutes.label")} large={large} selected={value.minutesPerDay ?? null} onSelect={(minutesPerDay) => onChange({ ...value, minutesPerDay })}
        options={MINUTES.map((minutes) => ({ value: minutes, label: t("learning.minutes.value", { count: minutes }) }))} />
      <Choice label={t("learning.language.label")} large={large} selected={value.contentLanguage ?? null} onSelect={(contentLanguage) => onChange({ ...value, contentLanguage })}
        options={LANGUAGES.map((language) => ({ value: language, label: t(`learning.language.${language}`) }))} />
    </div>
  );
}

function Choice<T extends string | number>({ label, options, selected, onSelect, large }: {
  label: string;
  options: { value: T; label: string }[];
  selected: T | null;
  onSelect: (value: T | null) => void;
  large: boolean;
}) {
  const labelId = useId();
  return (
    <div>
      <b id={labelId} className={cn("mb-2.5 block font-bold text-fg", large ? "text-[15px]" : "text-sm")}>{label}</b>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = selected === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onSelect(on ? null : option.value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full font-bold",
                large ? "h-11 px-4 text-[14.5px]" : "h-9 px-3.5 text-[13px]",
                on ? "bg-brand-subtle text-brand shadow-[inset_0_0_0_2px_var(--color-brand)]" : "bg-surface shadow-[inset_0_0_0_1.5px_var(--color-line)] hover:bg-soft",
              )}
            >
              {on ? <Check aria-hidden className="size-4" /> : null}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

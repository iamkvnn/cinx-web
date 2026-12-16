import { useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { clamp, parseDecimal, roundHalf, score } from "../../lib/studio-format";

interface ScoreStepperProps {
  value: number;
  min: number;
  max: number;
  /** the accessible name (the criterion) */
  label: string;
  onChange: (value: number) => void;
  tone?: "default" | "bonus" | "penalty";
}

const STEP = 0.5;

/** − value + on the 0.5 grid; the value is a spinbutton you can also type into (↑/↓, PageUp/PageDown, Home/End, Enter). */
export function ScoreStepper({ value, min, max, label, onChange, tone = "default" }: ScoreStepperProps) {
  const { t, i18n } = useTranslation("studio");
  const set = (v: number) => onChange(clamp(roundHalf(v), min, max));
  const [typed, setTyped] = useState<string | null>(null);
  const commit = () => {
    const parsed = typed === null ? null : parseDecimal(typed);
    if (parsed !== null) set(parsed);
    setTyped(null);
  };

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") return commit();
    if (event.key === "Escape") return setTyped(null);
    const moves: Record<string, number> = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP, PageUp: 1, PageDown: -1 };
    if (event.key in moves) set(value + moves[event.key]);
    else if (event.key === "Home") set(min);
    else if (event.key === "End") set(max);
    else return;
    event.preventDefault();
  }

  const side = "grid place-items-center bg-soft text-sm font-bold text-fg-muted hover:text-fg disabled:opacity-40";
  return (
    <span className="inline-grid h-7 grid-cols-[24px_40px_24px] overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_var(--color-line)]">
      <button type="button" tabIndex={-1} aria-hidden onClick={() => set(value - STEP)} disabled={value <= min} className={side}>−</button>
      <input
        role="spinbutton"
        inputMode="decimal"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={t("grade.points", { v: score(value, i18n.language) })}
        value={typed ?? score(value, i18n.language)}
        onChange={(e) => setTyped(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={cn(
          "w-full min-w-0 border-0 bg-surface p-0 text-center text-[13px] font-extrabold tabular-nums outline-none focus-visible:bg-brand-subtle",
          tone === "bonus" ? "text-ok-strong" : tone === "penalty" ? "text-bad" : "text-ink",
        )}
      />
      <button type="button" tabIndex={-1} aria-hidden onClick={() => set(value + STEP)} disabled={value >= max} className={side}>+</button>
    </span>
  );
}

import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { clamp, roundHalf, score } from "../../lib/studio-format";

const QUICK = [5, 6, 7, 8, 9, 10];
const STEP = 0.5;

interface EssayScoreProps {
  /** null until the instructor gives a score */
  value: number | null;
  /** the accessible name ("Điểm câu 5") */
  label: string;
  onChange: (value: number) => void;
  /** the quick keys on their own line (the tool's score sheet) */
  stacked?: boolean;
}

/**
 * One essay's score, 0–10 on the 0,5 grid: ScoreStepper's − value + (a spinbutton: ↑/↓, PageUp/PageDown, Home/End)
 * that starts empty, and the quick keys 5–10 (qe-essay .stp, .qk).
 */
export function EssayScore({ value, label, onChange, stacked = false }: EssayScoreProps) {
  const { t, i18n } = useTranslation("studio");
  const set = (v: number) => onChange(clamp(roundHalf(v), 0, 10));
  const base = value ?? 0;

  function onKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    const moves: Record<string, number> = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP, PageUp: 1, PageDown: -1 };
    if (event.key in moves) set(value === null ? (moves[event.key] > 0 ? moves[event.key] : 0) : base + moves[event.key]);
    else if (event.key === "Home") set(0);
    else if (event.key === "End") set(10);
    else return;
    event.preventDefault();
  }

  const side = "grid place-items-center bg-soft text-base font-bold text-fg-muted hover:text-fg disabled:opacity-40";
  const stepper = (
    <span className="inline-flex items-center gap-2">
      <span className="inline-grid h-8 grid-cols-[32px_52px_32px] overflow-hidden rounded-[9px] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <button type="button" tabIndex={-1} aria-hidden onClick={() => set(base - STEP)} disabled={value === null || value <= 0} className={side}>−</button>
        <span
          role="spinbutton"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={10}
          aria-valuenow={value ?? undefined}
          aria-valuetext={value === null ? "–" : t("grade.points", { v: score(value, i18n.language) })}
          onKeyDown={onKeyDown}
          className="grid place-items-center border-x border-line text-[15px] font-extrabold tabular-nums text-ink outline-none focus-visible:bg-brand-subtle"
        >
          {value === null ? "–" : score(value, i18n.language)}
        </span>
        <button type="button" tabIndex={-1} aria-hidden onClick={() => set(value === null ? STEP : base + STEP)} disabled={value !== null && value >= 10} className={side}>+</button>
      </span>
      <span className="text-xs font-medium text-fg-subtle">{t("quizEssay.outOf")}</span>
    </span>
  );
  const keys = (
    <span role="group" aria-label={label} className="inline-flex flex-wrap gap-1">
      {QUICK.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          onClick={() => set(n)}
          className={cn(
            "inline-grid h-7 min-w-[30px] place-items-center rounded-[7px] px-1.5 text-xs font-bold tabular-nums",
            value === n ? "bg-brand text-on-brand" : "text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-fg",
          )}
        >
          {n}
        </button>
      ))}
    </span>
  );

  if (stacked) {
    return (
      <span className="grid gap-2">
        {stepper}
        {keys}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2.5">
      {stepper}
      <span className="flex-1" />
      {keys}
    </span>
  );
}

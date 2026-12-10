import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { Cycle } from "../lib/plans";

interface CycleSwitchProps {
  value: Cycle;
  onChange: (cycle: Cycle) => void;
  /** The largest yearly saving in percent, shown as a short "−17%" chip on the yearly option; hidden at 0. */
  savingPercent: number;
}

/** Theo tháng / Theo năm as two toggle buttons. */
export function CycleSwitch({ value, onChange, savingPercent }: CycleSwitchProps) {
  const { t } = useTranslation("plans");
  const option = (cycle: Cycle, label: string, chip?: string, chipLabel?: string) => (
    <button
      type="button"
      aria-pressed={value === cycle}
      onClick={() => onChange(cycle)}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[11px] px-[18px] text-[14.5px] font-bold",
        // phones: the two options share the row
        "max-sm:flex-1",
        value === cycle ? "bg-surface text-fg shadow-[0_1px_2px_rgba(20,19,43,.08),0_0_0_1px_var(--color-line)]" : "text-fg-muted hover:text-fg",
      )}
    >
      {label}
      {chip ? (
        <em aria-hidden={chipLabel ? true : undefined} className="inline-flex h-[22px] items-center rounded-full bg-pop-subtle px-2 text-xs font-extrabold not-italic tabular-nums text-on-pop">
          {chip}
        </em>
      ) : null}
      {chip && chipLabel ? <span className="sr-only">{chipLabel}</span> : null}
    </button>
  );
  return (
    <div role="group" aria-label={t("cycle.label")} className="inline-flex gap-1 rounded-[14px] bg-soft p-1 max-sm:flex max-sm:w-full">
      {option("month", t("cycle.month"))}
      {option("year", t("cycle.year"), savingPercent > 0 ? t("cycle.savePct", { p: savingPercent }) : undefined, t("cycle.savePctLabel", { p: savingPercent }))}
    </div>
  );
}

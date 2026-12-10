import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { InfoTip } from "./Tip";

interface FieldProps {
  id: string;
  label: ReactNode;
  /** small text after the label ("₫", "tick các đáp án đúng") */
  note?: ReactNode;
  hint?: ReactNode;
  /** replaces the hint, in red; linked to the control by aria-describedby={`${id}-d`} */
  error?: ReactNode;
  /** "23/255", right-aligned on the label row */
  counter?: ReactNode;
  /** what the field is for, behind an ⓘ beside the label */
  info?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A labelled control with a hint or an error under it (ui-spec § A11y: visible label, error linked by aria-describedby). */
export function Field({ id, label, note, hint, error, counter, info, className, children }: FieldProps) {
  return (
    <div className={cn("mb-5 grid gap-1.5", className)}>
      <div className="flex min-h-5 flex-wrap items-center gap-x-1">
        <label htmlFor={id} className="text-sm font-medium leading-snug">{label}</label>
        {note ? <small className="min-w-0 text-xs font-normal text-fg-subtle">{note}</small> : null}
        {info ? <InfoTip text={info} label={typeof label === "string" ? label : ""} /> : null}
        {counter ? <small className="ml-auto text-xs font-normal tabular-nums text-fg-subtle">{counter}</small> : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-d`} role="alert" className="m-0 text-xs font-medium leading-snug text-bad-strong">{error}</p>
      ) : hint ? (
        <p id={`${id}-d`} className="m-0 text-xs font-medium leading-snug text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

interface SwitchProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
  id?: string;
  /** the caller draws its own <label htmlFor={id}> (a label with a hint line) */
  hideLabel?: boolean;
}

/** A labelled on/off switch (36×20, brand when on). */
export function Switch({ checked, onChange, label, disabled, id, hideLabel }: SwitchProps) {
  const auto = useId();
  const key = id ?? auto;
  return (
    <div className="flex min-h-10 items-center gap-2.5 text-[13px] font-medium">
      {/* the button is a 36×24 hit area around the 36×20 track */}
      <button
        id={key}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="grid h-6 w-9 shrink-0 items-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 disabled:opacity-55"
      >
        <span aria-hidden className={cn("relative block h-5 w-9 rounded-full transition-colors", checked ? "bg-brand" : "bg-line-strong")}>
          <span className={cn("absolute left-0.5 top-0.5 size-4 rounded-full bg-surface transition-transform motion-reduce:transition-none", checked && "translate-x-4")} />
        </span>
      </button>
      {hideLabel ? null : <label htmlFor={key} className="min-w-0 cursor-pointer">{label}</label>}
    </div>
  );
}

/** A section frame of the course pages: a title, a small note, an optional lead line. */
export function Card({ title, note, lead, children, className }: { title: ReactNode; note?: ReactNode; lead?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mb-[18px] overflow-hidden rounded-[14px] bg-surface shadow-[inset_0_0_0_1px_var(--color-line)]", className)}>
      <header className="flex flex-wrap items-baseline gap-x-2.5 px-[18px] pb-1 pt-4">
        <h2 className="m-0 min-w-0 text-[15px] font-semibold leading-snug">{title}</h2>
        {note ? <small className="min-w-0 text-[12.5px] font-normal text-fg-subtle">{note}</small> : null}
      </header>
      {lead ? <p className="m-0 px-[18px] text-[12.5px] font-normal leading-relaxed text-fg-subtle">{lead}</p> : null}
      <div className="px-[18px] pb-[18px] pt-3">{children}</div>
    </section>
  );
}

interface UnitInputProps {
  id?: string;
  value: number;
  /** the stepped or typed value, already clamped to min and max */
  onChange: (value: number) => void;
  /** shown inside the field, after the number ("giây", "MB", "/10") */
  unit?: ReactNode;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
  className?: string;
}

const clampTo = (n: number, min = -Infinity, max = Infinity) => Math.min(max, Math.max(min, n));

/**
 * A number with its unit inside the field. A spinbutton (screen readers hear the value and its range; ↑ and ↓ step);
 * the two small chevrons are a pointer shortcut for the same steps, like a native stepper, hidden from assistive tech.
 */
export function UnitInput({ id, value, onChange, unit, min, max, step = 1, disabled, className, ...aria }: UnitInputProps) {
  // step on the step's own decimals, so 0.5 + 0.1 never shows 0.6000000001
  const decimals = (String(step).split(".")[1] ?? "").length;
  const by = (dir: 1 | -1) => onChange(clampTo(Number((value + dir * step).toFixed(decimals)), min, max));
  // what is typed stays as typed ("2," on the way to "2,5") until it reads as a number
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (Number.isFinite(value) ? String(value).replace(".", ",") : "");
  const chevron = "grid h-3.5 w-5 cursor-pointer place-items-center rounded-xs transition-colors duration-fast hover:bg-soft hover:text-fg";
  return (
    <div className={cn("flex h-9 min-w-0 items-center rounded-ctl bg-surface ring-1 ring-inset ring-line-strong transition-shadow duration-fast hover:ring-fg-subtle/40 focus-within:ring-2 focus-within:ring-brand/60", disabled && "pointer-events-none opacity-55", className)}>
      <input
        id={id}
        type="text"
        role="spinbutton"
        inputMode={decimals ? "decimal" : "numeric"}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        value={shown}
        disabled={disabled}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value.replace(",", "."));
          if (e.target.value.trim() !== "" && Number.isFinite(n)) onChange(clampTo(n, min, max));
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          setDraft(null);
          by(e.key === "ArrowUp" ? 1 : -1);
        }}
        className="h-full min-w-0 flex-1 border-0 bg-transparent pl-3 pr-1 text-sm tabular-nums text-fg shadow-none focus:outline-none focus:ring-0"
        {...aria}
      />
      <span aria-hidden className="flex shrink-0 flex-col text-fg-subtle">
        <span onPointerDown={(e) => { e.preventDefault(); setDraft(null); by(1); }} className={cn(chevron, max !== undefined && value >= max && "pointer-events-none opacity-40")}><ChevronUp className="size-3" /></span>
        <span onPointerDown={(e) => { e.preventDefault(); setDraft(null); by(-1); }} className={cn(chevron, min !== undefined && value <= min && "pointer-events-none opacity-40")}><ChevronDown className="size-3" /></span>
      </span>
      {unit ? <span className="shrink-0 whitespace-nowrap pl-1.5 pr-3 text-sm text-fg-subtle">{unit}</span> : <span className="w-2 shrink-0" />}
    </div>
  );
}

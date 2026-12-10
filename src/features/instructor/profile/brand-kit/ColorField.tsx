import { useId } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { InfoTip } from "@/features/instructor/editor/ui/Tip";
import { HEX } from "./model";
import { fieldClass, labelClass } from "./ui";

interface ColorFieldProps {
  label: string;
  info?: string;
  value: string;
  /** the colour the server saved instead of the one sent, shown back until the field changes */
  adjustedFrom?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

/** A colour: a swatch that opens the colour picker, and the hex code beside it for typing or pasting. */
export function ColorField({ label, info, value, adjustedFrom, disabled, onChange }: ColorFieldProps) {
  const { t } = useTranslation("studio");
  const id = useId();
  const valid = HEX.test(value);
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <div className="flex min-h-5 items-center gap-1">
        <label htmlFor={`${id}-hex`} className={labelClass}>{label}</label>
        {info ? <InfoTip text={info} label={label} /> : null}
      </div>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={t("brandKit.color.pick", { which: label })} value={valid ? value.toLowerCase() : "#000000"} disabled={disabled} onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-11 w-11 shrink-0 cursor-pointer rounded-xl bg-soft p-1.5 hover:bg-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-55 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0 [&::-moz-color-swatch]:rounded-sm [&::-moz-color-swatch]:border-0" />
        <input id={`${id}-hex`} value={value} maxLength={7} spellCheck={false} disabled={disabled} aria-invalid={!valid} aria-describedby={!valid ? `${id}-e` : adjustedFrom ? `${id}-a` : undefined}
          onChange={(event) => {
            const next = event.target.value.toUpperCase();
            onChange(next && !next.startsWith("#") ? `#${next}` : next);
          }}
          className={cn(fieldClass, "flex-1 px-2.5 uppercase tabular-nums")} />
      </div>
      {!valid ? <p id={`${id}-e`} role="alert" className="m-0 text-xs font-medium leading-snug text-bad-strong">{t("brandKit.color.invalid")}</p> : null}
      {valid && adjustedFrom ? (
        <p id={`${id}-a`} className="m-0 flex items-start gap-1.5 text-xs font-medium leading-snug text-fg-muted">
          <span aria-hidden className="mt-0.5 size-3 shrink-0 rounded-sm ring-1 ring-inset ring-line-strong" style={{ background: adjustedFrom }} />
          <span aria-hidden className="mt-0.5 size-3 shrink-0 rounded-sm ring-1 ring-inset ring-line-strong" style={{ background: value }} />
          <span>{t("brandKit.color.adjusted", { from: adjustedFrom.toUpperCase(), to: value.toUpperCase() })}</span>
        </p>
      ) : null}
    </div>
  );
}

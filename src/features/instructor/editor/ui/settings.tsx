import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Select as SharedSelect, SelectItem } from "@/shared/ui/Field";
import { Switch } from "./fields";
import { InfoTip } from "./Tip";

/** A titled card of settings: the same frame as a lesson section, without the fold. */
export function SettingGroup({ title, children, className, tight }: { title: ReactNode; children: ReactNode; className?: string; tight?: boolean }) {
  return (
    <section className={cn("rounded-md border border-line bg-surface", className)}>
      <h3 className="m-0 flex h-11 items-center px-4 text-sm font-semibold">{title}</h3>
      <div className={cn("@container grid grid-cols-1 px-4 pb-4", tight ? "gap-0.5" : "gap-4")}>{children}</div>
    </section>
  );
}

/** A switch right after its label, with what it does behind an ⓘ: the label and the control read as one. */
export function InlineSwitch({ id, label, info, checked, onChange, disabled }: { id: string; label: string; info?: ReactNode; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <div className={cn("flex min-h-9 flex-wrap items-center gap-x-1 gap-y-1 [&_[role=switch]]:my-0 [&>span>div]:min-h-9", disabled && "opacity-55")}>
      <label htmlFor={id} className="cursor-pointer text-sm font-medium">{label}</label>
      {info ? <InfoTip text={info} label={label} /> : null}
      <span className="ml-2"><Switch id={id} checked={checked} onChange={onChange} label={label} hideLabel disabled={disabled} /></span>
    </div>
  );
}

/** The Studio's select: the shared Radix Select (the open list is the app's, never the OS widget) in the Studio control look. */
export function Select({ id, value, onChange, options, className, disabled, "aria-label": ariaLabel }: { id?: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; className?: string; disabled?: boolean; "aria-label"?: string }) {
  return (
    <SharedSelect id={id} value={value} onValueChange={onChange} disabled={disabled} aria-label={ariaLabel} className={cn(STUDIO_SELECT, className)}>
      {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
    </SharedSelect>
  );
}

/** The Studio control look for a shared Select trigger: 36px, small radius, a hairline ring. */
export const STUDIO_SELECT = "h-9 rounded-ctl px-3 text-sm shadow-none ring-1 ring-inset ring-line-strong hover:ring-fg-subtle/40 focus:ring-2 focus:ring-brand/60 disabled:opacity-55";

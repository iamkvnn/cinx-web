import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import type { ClubTemplate } from "@/shared/types/campus-club";
import { cn } from "@/shared/lib/utils";
import { TEMPLATE_LOOK, TEMPLATES } from "./club-lib";

/** A club's small sign: the template colour with its first letter, a lock when private. */
export function ClubSign({ template, title, locked, className }: { template: ClubTemplate; title: string; locked?: boolean; className?: string }) {
  const { emblem, Icon } = TEMPLATE_LOOK[template];
  return (
    <span aria-hidden className={cn("campus-cover relative grid size-11 shrink-0 place-items-center rounded-md text-lg font-extrabold text-white shadow-sm", emblem, className)}>
      <span className="relative">{title.trim()[0]?.toUpperCase() ?? <Icon className="size-5" />}</span>
      {locked && <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-ink text-white ring-2 ring-surface"><Lock className="size-3" /></span>}
    </span>
  );
}

/** Three picture cards, one per room template; native radios, so arrow keys move the choice. */
export function TemplatePicker({ value, onChange, name, disabled }: { value: ClubTemplate; onChange: (t: ClubTemplate) => void; name: string; disabled?: boolean }) {
  const { t } = useTranslation("campusClub");
  return (
    <div role="radiogroup" aria-label={t("create.template")} className="grid grid-cols-3 gap-2">
      {TEMPLATES.map((tpl) => {
        const { emblem, Icon } = TEMPLATE_LOOK[tpl];
        return (
          <label
            key={tpl}
            className={cn(
              "group relative flex cursor-pointer flex-col overflow-hidden rounded-lg bg-surface shadow-xs ring-2 ring-line transition-shadow duration-fast",
              "has-checked:ring-brand has-focus-visible:ring-brand has-focus-visible:ring-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-60",
            )}
          >
            <input type="radio" name={name} value={tpl} checked={value === tpl} disabled={disabled} onChange={() => onChange(tpl)} className="peer sr-only" />
            <span className={cn("campus-cover relative grid h-16 place-items-center text-white", emblem)}>
              <Icon aria-hidden className="relative size-7 drop-shadow transition-transform duration-base ease-spring group-hover:-translate-y-0.5 group-hover:-rotate-6" />
            </span>
            <span className="grid gap-0.5 px-2 py-1.5">
              <b className="text-sm leading-tight">{t(`templates.${tpl}.name`)}</b>
              <span className="line-clamp-2 text-xs leading-snug text-fg-muted">{t(`templates.${tpl}.hint`)}</span>
            </span>
            <span aria-hidden className="absolute right-1.5 top-1.5 hidden size-5 place-items-center rounded-full bg-brand ring-2 ring-white peer-checked:grid">
              <span className="size-2 rounded-full bg-white" />
            </span>
          </label>
        );
      })}
    </div>
  );
}

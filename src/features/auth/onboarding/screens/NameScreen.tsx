import { useState } from "react";
import { ArrowRight, ChevronDown, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { Field, Input, Textarea } from "@/shared/ui/Field";
import type { OnboardingFlow } from "../onboarding-flow";
import { Actions } from "../stage-parts";

/** Tên: the name, with gender, phone and a short bio folded away (they are optional). */
export function NameScreen({ flow }: { flow: OnboardingFlow }) {
  const { t } = useTranslation("onboarding");
  const [more, setMore] = useState(Boolean(flow.draft.phone || flow.draft.bio || flow.draft.gender));
  const { draft, errors } = flow;
  // a phone error opens the fold, so the message is never hidden
  const open = more || Boolean(errors.phone);
  return (
    <form noValidate className="grid grid-cols-1 gap-5" onSubmit={(event) => {
      event.preventDefault();
      if (!draft.name.trim()) event.currentTarget.querySelector("input")?.focus();
      flow.next();
    }}>
      <Field label={t("profile.name")} required error={errors.name ? t("profile.nameError") : undefined}>
        <Input autoComplete="name" value={draft.name} placeholder={t("profile.namePlaceholder")} className="h-14 px-4 text-xl font-semibold" onChange={(event) => flow.patchDraft({ name: event.target.value })} />
      </Field>
      <div className="rounded-lg bg-soft">
        <button type="button" aria-expanded={open} onClick={() => setMore(!open)} className="flex min-h-12 w-full items-center gap-2 rounded-lg px-4 text-left text-sm font-semibold text-fg outline-none hover:bg-line/40 focus-visible:ring-2 focus-visible:ring-brand/40">
          <UserRound aria-hidden className="size-4 text-brand" />
          {t("v2.a.more")}
          <span className="shrink-0 whitespace-nowrap font-normal text-fg-subtle">· {t("profile.optional")}</span>
          <ChevronDown aria-hidden className={cn("ml-auto size-4 text-fg-muted transition-transform duration-base ease-standard", open && "rotate-180")} />
        </button>
        <div className={cn("ob-collapse grid", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="min-h-0 overflow-hidden">
            <div className="grid grid-cols-1 gap-4 px-4 pb-4 pt-1 sm:grid-cols-2">
              <div className="grid content-start gap-1.5" role="group" aria-label={t("profile.gender")}>
                <span className="text-sm font-semibold">{t("profile.gender")}</span>
                <div className="flex gap-2">
                  {(["MALE", "FEMALE"] as const).map((value) => (
                    <Chip key={value} tabIndex={open ? undefined : -1} pressed={draft.gender === value} className="h-10 px-4" onClick={() => flow.patchDraft({ gender: draft.gender === value ? null : value })}>
                      {value === "MALE" ? t("profile.male") : t("profile.female")}
                    </Chip>
                  ))}
                </div>
              </div>
              <Field label={t("profile.phone")} error={errors.phone ? t("profile.phoneError") : undefined}>
                <Input type="tel" tabIndex={open ? undefined : -1} autoComplete="tel" value={draft.phone} placeholder={t("profile.phonePlaceholder")} onChange={(event) => flow.patchDraft({ phone: event.target.value })} />
              </Field>
              <Field label={t("profile.bio")} className="sm:col-span-2">
                <Textarea tabIndex={open ? undefined : -1} rows={2} maxLength={2000} value={draft.bio} placeholder={t("profile.bioPlaceholder")} onChange={(event) => flow.patchDraft({ bio: event.target.value })} />
              </Field>
            </div>
          </div>
        </div>
      </div>
      <Actions>
        <Button type="submit" variant="tactile" size="lg">{t("profile.next")}<ArrowRight aria-hidden /></Button>
      </Actions>
    </form>
  );
}

import { type Ref } from "react";
import { Award, Bird, Flame, PartyPopper } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMyOwlOutfit } from "@/features/owl";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { UserDto } from "@/shared/types";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { Switch } from "@/shared/ui/Switch";
import { useEffectsWrite } from "../api/queries";
import { SectionHead, SettingRow, SettingsGroup } from "./SettingsParts";

const AFFECTED = [
  { key: "owl", icon: <Bird aria-hidden /> },
  { key: "celebrations", icon: <PartyPopper aria-hidden /> },
  { key: "flame", icon: <Flame aria-hidden /> },
  { key: "certificate", icon: <Award aria-hidden /> },
] as const;

/** Hiển thị: one switch that applies at once, and what it covers, shown on the learner's own owl. */
export function DisplaySection({ user, headingRef }: { user: UserDto; headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation("profile");
  const addToast = useToastStore((s) => s.addToast);
  const save = useEffectsWrite();
  const outfit = useMyOwlOutfit();
  const osReduced = useReducedMotion();
  const on = user.effectsEnabled ?? true;
  return (
    <>
      <SectionHead title={t("display.title")} meta={t("display.sub")} headingRef={headingRef} />
      <SettingsGroup title={t("v2.groups.effects")}>
        <SettingRow label={t("display.effects")} htmlFor="profile-effects" help={<>{on ? t("display.effectsOn") : t("display.effectsOff")}{on && osReduced ? <span className="mt-1 block font-semibold text-warn-strong">{t("display.osReduced")}</span> : null}</>}>
          <Switch id="profile-effects" checked={on} disabled={save.isPending} onCheckedChange={(next) => save.mutate(next, { onError: () => addToast(t("display.failed"), "error") })} />
        </SettingRow>
      </SettingsGroup>
      <SettingsGroup title={t("v2.groups.appliesTo")}>
        <div className="grid items-center gap-5 px-5 py-5 sm:grid-cols-[auto_minmax(0,1fr)]">
          <span className={cn("grid size-28 place-items-center rounded-lg bg-linear-to-br from-brand-subtle to-pop-subtle transition-opacity duration-base ease-standard max-sm:justify-self-center", !on && "opacity-60 grayscale")}>
            <OwlAvatar size={84} outfit={outfit} label={t("display.previewLabel")} />
          </span>
          <div className="min-w-0">
            <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
              {AFFECTED.map(({ key, icon }) => (
                <li key={key} className="flex items-center gap-2.5 text-sm font-semibold text-fg [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-brand">
                  <span className="grid size-8 place-items-center rounded-md bg-soft">{icon}</span>{t(`display.items.${key}`)}
                </li>
              ))}
            </ul>
            <p className="m-0 mt-3 text-sm text-fg-muted">{t("display.interface")}</p>
          </div>
        </div>
      </SettingsGroup>
    </>
  );
}

import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ArrowUpRight, Check, KeyRound, Lock, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { LabMachineProfile } from "@/shared/types/lab-environment";
import { InfoTip } from "../../../ui/Tip";
import { Card } from "../s3/SolutionCard";
import { recipeLine, recipeOf } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

const OPTIONS: { id: LabMachineProfile; icon: LucideIcon }[] = [
  { id: "STANDARD", icon: ShieldCheck },
  { id: "ROOT", icon: KeyRound },
];

/** The instructor plans, where the higher plan that opens ROOT machines is chosen. */
export const PLANS_PATH = "/plans?tab=creator";

/**
 * "Loại máy": Máy chuẩn (no one is root, the machine is prepared by a recipe) or Máy có root (Studio plan only, runs on
 * gVisor, each release waits for an admin). Both halves of the setup stay in the draft; the line under the choice says
 * which one the machine uses.
 */
export function ProfileCard({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const locked = !s.rootAllowed;
  const used = c.profile === "ROOT"
    ? t("editor.labEnv.profile.usedRoot", { recipe: recipeLine(t, recipeOf(c)) || t("editor.labEnv.profile.noRecipe") })
    : t("editor.labEnv.profile.usedStandard", { recipe: recipeLine(t, recipeOf(c)) || t("editor.labEnv.profile.noRecipe") });
  return (
    <Card id="se-profile" icon={ShieldCheck} title={t("editor.labEnv.profile.title")} note={t(`editor.labEnv.profile.${c.profile}.name`)} info={t("editor.labEnv.profile.info")}>
      <div className="grid gap-3 px-4 pb-4">
        <ul role="radiogroup" aria-label={t("editor.labEnv.profile.title")} className="m-0 grid list-none gap-2.5 p-0">
          {OPTIONS.map(({ id, icon: Icon }) => {
            const on = c.profile === id;
            const off = id === "ROOT" && locked && !on;
            return (
              <li key={id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-profile={id}
                  disabled={s.locked || off}
                  onClick={() => s.edit((d) => ({ ...d, profile: id }))}
                  className={cn("group flex w-full items-start gap-3 rounded-md border bg-surface p-3 text-left transition-[border-color,box-shadow] duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", on ? "border-brand ring-1 ring-brand" : "border-line hover:border-line-strong hover:shadow-sm", off && "cursor-not-allowed bg-canvas opacity-70 hover:border-line hover:shadow-none")}
                >
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-ctl bg-ink text-white [&_svg]:size-4">{off ? <Lock /> : <Icon />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug">{t(`editor.labEnv.profile.${id}.name`)}</span>
                    <span className="block text-xs leading-snug text-fg-muted">{t(`editor.labEnv.profile.${id}.desc`)}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {(t(`editor.labEnv.profile.${id}.tags`, { returnObjects: true }) as string[]).map((x) => <span key={x} className="rounded-sm bg-canvas px-1.5 py-0.5 text-xs font-medium text-fg-muted ring-1 ring-inset ring-line">{x}</span>)}
                    </span>
                  </span>
                  {on ? <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-brand text-on-brand [&_svg]:size-3"><Check strokeWidth={3} /></span> : null}
                </button>
              </li>
            );
          })}
        </ul>
        {locked ? (
          <p className="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-snug text-fg-muted [&_svg]:size-3.5 [&_svg]:shrink-0">
            {c.profile === "ROOT" ? <TriangleAlert aria-hidden className="text-bad" /> : <Lock aria-hidden className="text-fg-subtle" />}
            <span>{c.profile === "ROOT" ? t("editor.labEnv.profile.lapsed") : t("editor.labEnv.profile.locked")}</span>
            <InfoTip label={t("editor.labEnv.profile.ROOT.name")} text={t("editor.labEnv.profile.lockedInfo")} />
            <Link to={PLANS_PATH} target="_blank" rel="noopener" className="-my-1 inline-flex h-7 items-center gap-0.5 rounded-sm px-1 font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{t("editor.labEnv.profile.upgrade")}<ArrowUpRight aria-hidden /></Link>
          </p>
        ) : null}
        <p className="m-0 text-xs leading-snug text-fg-subtle">{used}</p>
        {c.profile === "STANDARD" && c.setupScript.trim() ? <p className="m-0 text-xs leading-snug text-warn-strong">{t("editor.labEnv.profile.parked")}</p> : null}
      </div>
    </Card>
  );
}

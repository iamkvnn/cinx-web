import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Award, Briefcase, Check, Heart, Languages, Layers, Rocket, Sprout, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { GOALS, LANGUAGES, LEVELS, MINUTES } from "@/features/profile/lib/learning-profile";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { LABELS, QUESTIONS, type OnboardingFlow, type QuestionKey } from "../onboarding-flow";
import { GoalSim, LanguageSim, LevelSim, MinutesSim } from "../Simulations";
import { Actions, BackButton } from "../stage-parts";

type Option = { value: string | number; label: string; desc: string; icon?: ReactNode; big?: string };
const GOAL_ICONS = { CAREER_START: Briefcase, SKILL_UP: TrendingUp, CERTIFICATE: Award, PERSONAL: Heart } as const;
const LEVEL_ICONS = { BEGINNER: Sprout, BASIC: Layers, ADVANCED: Rocket } as const;

/** One goal question: tiles (1–n), the simulation of the picked answer, then Tiếp tục or Enter. */
export function QuestionScreen({ flow, q, onNext, onBack }: { flow: OnboardingFlow; q: number; onNext: () => void; onBack: () => void }) {
  const { t } = useTranslation("onboarding");
  const { t: tp } = useTranslation("profile");
  const key = QUESTIONS[q];
  const options = useOptions(key);
  const picked = flow.answers[key] ?? null;
  const [pulse, setPulse] = useState<string | number | null>(null);
  const pick = (value: string | number) => {
    flow.setAnswers({ ...flow.answers, [key]: value });
    setPulse(value);
  };

  // 1–n pick an answer, Enter goes on once one is picked
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || (event.target as HTMLElement).closest("input, textarea")) return;
      const n = Number(event.key);
      if (n >= 1 && n <= options.length) pick(options[n - 1].value);
      else if (event.key === "Enter" && picked !== null && !(event.target as HTMLElement).closest("button")) onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const cols = key === "minutesPerDay" ? "grid-cols-2 sm:grid-cols-3" : key === "contentLanguage" ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2";
  return (
    <>
      <div role="radiogroup" aria-label={tp(`learning.${LABELS[key]}.label`)} className={cn("grid gap-3", cols)}>
        {options.map((option, k) => {
          const on = picked === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={on}
              aria-keyshortcuts={String(k + 1)}
              style={{ animationDelay: `${k * 40}ms` }}
              onClick={() => pick(option.value)}
              className={cn(
                "ob-tile group relative flex items-center gap-4 rounded-xl bg-surface p-4 text-left shadow-sm outline-none ring-1 ring-line transition-[box-shadow,transform,background-color] duration-fast ease-standard hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand/40",
                option.big && "flex-col items-start gap-1 p-5",
                on && "bg-brand-subtle ring-2 ring-brand",
                on && pulse === option.value && "ob-picked",
              )}
            >
              {option.icon ? <span className={cn("grid size-12 shrink-0 place-items-center rounded-lg transition-colors duration-fast [&_svg]:size-6", on ? "bg-brand text-on-brand" : "bg-brand-subtle text-brand")}>{option.icon}</span> : null}
              {option.big ? <b className="text-4xl font-bold tabular-nums text-fg">{option.big}</b> : null}
              <span className="grid min-w-0 gap-0.5 pr-6">
                <b className="text-base font-semibold text-fg">{option.label}</b>
                <span className="text-sm text-fg-muted">{option.desc}</span>
              </span>
              <span aria-hidden className="absolute right-3 top-3">
                {on ? <span className="grid size-6 place-items-center rounded-full bg-brand text-on-brand [&_svg]:size-3.5"><Check /></span> : <Kbd className="max-lg:hidden">{k + 1}</Kbd>}
              </span>
            </button>
          );
        })}
      </div>
      <div key={String(picked)} className="mt-5">
        {key === "goal" ? <GoalSim goal={flow.answers.goal ?? null} /> : null}
        {key === "level" ? <LevelSim level={flow.answers.level ?? null} /> : null}
        {key === "minutesPerDay" ? <MinutesSim minutes={flow.answers.minutesPerDay ?? null} /> : null}
        {key === "contentLanguage" ? <LanguageSim language={flow.answers.contentLanguage ?? null} /> : null}
      </div>
      <Actions lead={<BackButton onClick={onBack} />}>
        <Button variant="ghost" size="lg" onClick={onNext}>{t("v2.a.skipQuestion")}</Button>
        <Button variant="tactile" size="lg" aria-disabled={picked === null || undefined} onClick={() => picked !== null && onNext()}>{t("profile.next")}<ArrowRight aria-hidden /></Button>
      </Actions>
      <p aria-hidden className="m-0 mt-3 flex items-center justify-end gap-1.5 text-xs text-fg-subtle max-lg:hidden"><Kbd>1</Kbd>–<Kbd>{options.length}</Kbd> {t("v2.a.keysPick")} · <Kbd>Enter</Kbd> {t("v2.a.keysNext")}</p>
    </>
  );
}

function useOptions(key: QuestionKey): Option[] {
  const { t } = useTranslation("onboarding");
  const { t: tp } = useTranslation("profile");
  if (key === "goal") return GOALS.map((value) => { const Icon = GOAL_ICONS[value]; return { value, label: tp(`learning.goal.${value}`), desc: t(`v2.desc.goal.${value}`), icon: <Icon aria-hidden /> }; });
  if (key === "level") return LEVELS.map((value) => { const Icon = LEVEL_ICONS[value]; return { value, label: tp(`learning.level.${value}`), desc: t(`v2.desc.level.${value}`), icon: <Icon aria-hidden /> }; });
  if (key === "minutesPerDay") return MINUTES.map((value) => ({ value, big: String(value), label: t("v2.minutesUnit"), desc: t(`v2.desc.minutes.${value}`) }));
  return LANGUAGES.map((value) => ({ value, label: tp(`learning.language.${value}`), desc: t(`v2.desc.language.${value}`), icon: <Languages aria-hidden /> }));
}

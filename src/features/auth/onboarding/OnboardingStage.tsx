import { useCallback, useState, type ReactNode } from "react";
import { LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";
import { answered } from "@/features/profile/lib/learning-profile";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { LABELS, QUESTIONS, SCREENS, firstName, previewStartQuestion, type OnboardingFlow } from "./onboarding-flow";
import { DoneScreen } from "./screens/DoneScreen";
import { NameScreen } from "./screens/NameScreen";
import { QuestionScreen } from "./screens/QuestionScreen";
import { TopicsScreen } from "./screens/TopicsScreen";
import { Egg, Logo, Memory, Steps, Title } from "./stage-parts";
import "./onboarding.css";

/**
 * /onboarding (ui-spec in claude-dev/2026-11-01-ui-v2-onboarding): the owl's corner on the left (the egg warming in a ring that fills
 * with each step, its question typed out, what it has remembered) and the answer panel on the right. Each pick
 * plays a small simulation of what it changes; 1–6 pick and Enter moves on. Screens slide with the direction
 * of travel. On a phone the corner folds into a row above the panel.
 */
export function OnboardingStage({ flow }: { flow: OnboardingFlow }) {
  const { t } = useTranslation("onboarding");
  const [q, setQ] = useState(() => (import.meta.env.DEV ? previewStartQuestion() : 0));
  const [dir, setDir] = useState<"next" | "back">("next");
  const screen = flow.step === 1 ? 0 : flow.step === 2 ? 1 + q : flow.step === 3 ? 5 : 6;

  const back = () => {
    setDir("back");
    if (flow.step === 2 && q > 0) setQ(q - 1);
    else if (flow.step === 2) flow.setStep(1);
    else if (flow.step === 3 && !flow.busy) {
      flow.setStep(2);
      setQ(QUESTIONS.length - 1);
    }
  };
  const forward = useCallback(() => {
    setDir("next");
    if (q < QUESTIONS.length - 1) setQ(q + 1);
    else flow.leaveGoal(!answered(flow.answers));
  }, [q, flow]);

  const ask = useAsk(flow, q);

  return (
    <div className="ob-a-stage flex min-h-screen flex-col font-learn text-fg">
      <header className="mx-auto grid w-full max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-6 px-8 pt-6 max-sm:gap-3 max-sm:px-4 max-sm:pt-4 2xl:max-w-7xl">
        <Logo />
        <Steps screen={screen} />
        <Button variant="ghost" size="sm" onClick={flow.signOut} aria-label={t("signOut")}>
          <LogOut aria-hidden /><span className="max-sm:hidden">{t("signOut")}</span>
        </Button>
      </header>

      <main className="mx-auto grid w-full max-w-6xl grid-cols-1 content-start items-start gap-x-16 gap-y-5 px-8 py-10 max-sm:px-4 max-sm:py-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-16 2xl:max-w-7xl 2xl:py-24">
        <section aria-live="polite" className="grid min-w-0 gap-6 max-lg:gap-4">
          <div className="flex items-end gap-4 lg:grid lg:justify-items-start lg:gap-5">
            <Egg progress={screen / SCREENS} />
            <div key={screen} className="ob-pop-in ob-a-bubble relative min-w-0 flex-1 rounded-xl bg-surface px-5 py-4 shadow-md lg:px-7 lg:py-6">
              <Title>{ask.title}</Title>
              {ask.sub ? <p className="m-0 mt-2 text-sm text-fg-muted sm:text-base lg:text-lg">{ask.sub}</p> : null}
            </div>
          </div>
          <Memory flow={flow} />
        </section>

        <section className="min-w-0">
          <div key={screen} className={cn("rounded-xl bg-surface p-6 shadow-lg max-sm:p-4", dir === "next" ? "ob-next" : "ob-back")}>
            {flow.step === 1 ? <NameScreen flow={flow} /> : null}
            {flow.step === 2 ? <QuestionScreen flow={flow} q={q} onNext={forward} onBack={back} /> : null}
            {flow.step === 3 ? <TopicsScreen flow={flow} onBack={back} /> : null}
            {flow.step === 4 ? <DoneScreen flow={flow} /> : null}
          </div>
        </section>
      </main>
    </div>
  );
}

/** The owl's line for the current screen; the goal questions greet the learner by name once. */
function useAsk(flow: OnboardingFlow, q: number): { title: ReactNode; sub?: string } {
  const { t } = useTranslation("onboarding");
  const { t: tp } = useTranslation("profile");
  const first = firstName(flow.draft.name);
  if (flow.step === 1) return { title: t("v2.a.hello"), sub: t("v2.a.helloSub") };
  if (flow.step === 2) {
    const label = LABELS[QUESTIONS[q]];
    return {
      title: <>{q === 0 && first ? <span className="text-brand">{t("v2.a.greet", { name: first })} </span> : null}{tp(`learning.${label}.label`)}</>,
      sub: t(`v2.a.why.${label}`),
    };
  }
  if (flow.step === 3) return { title: t("v2.a.topicsTitle"), sub: t("v2.a.topicsSub") };
  return { title: first ? t("v2.done.titleName", { name: first }) : t("done.title"), sub: t("v2.a.doneSub") };
}

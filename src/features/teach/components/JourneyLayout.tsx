import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/Card";
import { Faq } from "./Faq";
import { StagePanel, type StageProps } from "./StagePanel";

const STEPS = ["apply", "review", "teach"] as const;

/** Concept A: the three steps across an ink band, the one you are on marked; the form beside the questions people ask. */
export function JourneyLayout(props: StageProps) {
  const { t } = useTranslation("teach");
  const at = props.stage === "pending" ? 1 : props.stage === "approved" ? 2 : 0;

  return (
    <div className="grid gap-8 py-6">
      <section className="grid gap-8 rounded-xl bg-ink px-6 pb-8 pt-10 text-white sm:px-10">
        <div className="grid max-w-2xl gap-3">
          <h1 className="m-0 text-balance text-3xl font-extrabold sm:text-4xl">{t("title")}</h1>
          <p className="m-0 text-lg text-white/75">{t("lead")}</p>
        </div>
        <ol className="m-0 grid list-none gap-5 p-0 md:grid-cols-3 md:gap-0">
          {STEPS.map((key, i) => {
            const done = i < at;
            const here = i === at;
            return (
              <li key={key} aria-current={here ? "step" : undefined} className="relative flex gap-3 md:block md:pr-6">
                {i < STEPS.length - 1 ? (
                  <span aria-hidden className={cn("absolute left-10 right-0 top-4 hidden h-0.5 md:block", done ? "bg-pop" : "bg-white/15")} />
                ) : null}
                <span className={cn("relative grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold", done ? "bg-pop text-on-pop" : here ? "bg-white text-ink ring-4 ring-white/20" : "bg-white/10 text-white/60")}>
                  {done ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span className="grid gap-0.5 md:mt-3">
                  <span className={cn("text-base font-bold", !done && !here && "text-white/70")}>{t(`steps.${key}.title`)}</span>
                  <span className="text-sm text-white/60">{here ? t("steps.here") : t(`steps.${key}.text`)}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <Card className="sm:p-8 lg:col-span-7">
          {props.stage === "form" ? <h2 className="m-0 mb-6 text-xl font-extrabold">{t("formTitle")}</h2> : null}
          <StagePanel {...props} />
        </Card>
        <Faq className="lg:col-span-5" />
      </div>
    </div>
  );
}

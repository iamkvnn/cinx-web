import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight, Sparkles } from "lucide-react";
import type { LabEnvironmentAttempt, LabEnvironmentView } from "@/shared/types/lab-environment";
import { Button } from "@/shared/ui/Button";
import { cn } from "@/shared/lib/utils";
import { LabMarkdown } from "../a/LabMarkdown";
import { ScoreRing, WaitRing } from "../a/marks";
import { short } from "../a/format";
import { EnvFacts, ServicesHint, TaskList } from "./Panels";
import { SubmitButton } from "./Session";
import { EndingCard } from "./Ending";
import { askAbout } from "./ask-excerpt";
import type { Machine } from "./use-lab-environment";


/** The foot of the guide: Nộp bài while nothing is graded, then the score ring and what to do next. */
export function Foot({ view, machine, onNext, noSubmit }: { view: LabEnvironmentView; machine: Machine; onNext?: () => void; noSubmit?: boolean }) {
  const { t } = useTranslation("player");
  const tutor = view.tutorEnabled !== false;
  const { attempt } = machine;
  const live = machine.submitting || machine.busy;
  const graded = attempt && !live && attempt.status === "DONE" && attempt.outcome === "OK" ? attempt : null;
  return (
    <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface p-4">
      <EndingCard view={view} machine={machine} />
      {live ? (
        <div role="status" className="flex items-center gap-3"><WaitRing label={t("lab.env.result.live", { count: view.steps.length })} /><div className="min-w-0"><p className="m-0 text-base font-bold text-fg">{t("lab.env.result.live", { count: view.steps.length })}</p><p className="m-0 text-xs text-fg-muted">{t("lab.env.result.liveRunning")}</p></div></div>
      ) : graded ? (
        <div role="status" className="laba-rise flex items-center gap-3">
          <ScoreRing value={graded.score ?? 0} max={10} pass={view.passScore} tone={graded.passed ? "ok" : "brand"} playKey={graded.id} label={t("lab.result.scoreRing", { score: short(graded.score ?? 0) })} />
          <div className="min-w-0 flex-1">
            <p className={cn("m-0 text-base font-extrabold", graded.passed ? "text-ok-strong" : "text-fg")}>{graded.passed ? t("lab.result.passedTitle") : t("lab.result.failedTitle", { missing: short(Math.max(0, view.passScore - (graded.score ?? 0))) })}</p>
            <p className="m-0 text-xs text-fg-muted">{t("lab.env.result.count", { passed: graded.steps.filter((s) => s.passed).length, total: graded.steps.length })} · {graded.passed ? t("lab.env.e2.passedSub") : t("lab.env.result.failedSub")}</p>
          </div>
        </div>
      ) : (
        <p className="m-0 text-xs text-fg-muted">{t("lab.env.e2.footHint", { count: view.steps.length })}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {noSubmit ? null : <SubmitButton machine={machine} view={view} className="flex-1" />}
        {tutor && graded && !graded.passed ? <Button variant="soft" size="sm" onClick={() => askFailed(t, view, graded)}><Sparkles aria-hidden />{t("lab.result.askCozx")}</Button> : null}
        {graded?.passed && onNext ? <Button variant="secondary" size="sm" onClick={onNext}>{t("lab.nav.next")}<ChevronRight aria-hidden /></Button> : null}
      </div>
    </div>
  );
}

/** The failed tasks' check messages as one excerpt for CozX, never a script. */
function askFailed(t: ReturnType<typeof useTranslation<"player">>["t"], view: LabEnvironmentView, a: LabEnvironmentAttempt) {
  const failed = a.steps.filter((s) => !s.passed);
  const text = failed.map((s) => `${view.steps.find((x) => x.id === s.stepId)?.title ?? s.stepId}: ${s.message ?? ""}`).join("\n");
  askAbout(text, "check", t("lab.tutor.fromResult", { count: failed.length }), failed.length === 1 ? failed[0].stepId : undefined);
}

/** The introduction (folded once there is a result to read) and the tasks as cards: the guide's first tab. */
export function TasksBody({ view, machine, tutor }: { view: LabEnvironmentView; machine: Machine; tutor: boolean }) {
  const { t } = useTranslation("player");
  const [introPref, setIntro] = useState<boolean | null>(null);
  const intro = introPref ?? !machine.attempt;
  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <button type="button" aria-expanded={intro} onClick={() => setIntro(!intro)} className="flex min-h-8 items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <h3 className="m-0 text-sm font-extrabold uppercase tracking-wide text-fg-muted">{t("lab.env.e2.intro")}</h3>
          <ChevronDown aria-hidden className={cn("size-4 text-fg-subtle transition-transform duration-base ease-standard", intro && "rotate-180")} />
        </button>
        {intro ? <div className="flex flex-col gap-4"><EnvFacts view={view} /><ServicesHint view={view} /><LabMarkdown text={view.statement} /></div> : null}
      </section>
      {intro ? null : <ServicesHint view={view} />}
      <TaskList view={view} attempt={machine.attempt} tutor={tutor} />
    </div>
  );
}

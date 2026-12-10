import { useTranslation } from "react-i18next";
import { Loader, SendHorizontal, Sparkles } from "lucide-react";
import type { LabEnvironmentView } from "@/shared/types/lab-environment";
import { Button } from "@/shared/ui/Button";
import { cn } from "@/shared/lib/utils";
import { StatusDot } from "../../a/marks";
import { ms, short } from "../../a/format";
import { askAbout } from "../ask-excerpt";
import type { Machine } from "../use-lab-environment";

/** The graded submission on the machine, or null while none is there (or it is still being checked). */
function gradedOf(machine: Machine) {
  const a = machine.attempt;
  return a && !machine.submitting && !machine.busy && a.status === "DONE" && a.outcome === "OK" ? a : null;
}

/**
 * KẾT QUẢ, the bottom panel's results as an IDE's Problems view: the last submission's score, then every task with its
 * verdict and its check's message, failed ones first. A row opens the task's card; a failed row offers CozX.
 */
export function Results({ view, machine, tutor, onTask }: { view: LabEnvironmentView; machine: Machine; tutor: boolean; onTask: (stepId: string) => void }) {
  const { t } = useTranslation("player");
  const graded = gradedOf(machine);
  if (machine.submitting || machine.busy) {
    return <p role="status" className="m-0 flex flex-1 items-center justify-center gap-2 text-sm text-white/70"><Loader aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />{t("lab.env.result.live", { count: view.steps.length })}</p>;
  }
  if (!graded) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center text-sm text-white/70">
        <SendHorizontal aria-hidden className="size-5 text-white/40" />
        <p className="m-0">{t("lab.env.ide.results.empty", { count: view.steps.length })}</p>
      </div>
    );
  }
  const rows = view.steps.map((step, i) => ({ step, i, r: graded.steps.find((s) => s.stepId === step.id) })).sort((a, b) => Number(a.r?.passed ?? false) - Number(b.r?.passed ?? false));
  const passed = graded.steps.filter((s) => s.passed).length;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto py-1 scrollbar-thin">
      <p className="m-0 flex items-center gap-3 px-4 py-1.5 text-xs text-white/60">
        <span className={cn("font-code text-sm font-bold", graded.passed ? "text-pop" : "text-white")}>{short(graded.score ?? 0)}/10</span>
        {t("lab.env.result.count", { passed, total: graded.steps.length })}
        {graded.passed ? null : <span>· {t("lab.env.ide.results.need", { score: view.passScore })}</span>}
      </p>
      <ul className="m-0 list-none p-0">
        {rows.map(({ step, i, r }) => (
          <li key={step.id} className="group flex items-start gap-1 px-2 hover:bg-white/5">
            <button type="button" onClick={() => onTask(step.id)} className="flex min-w-0 flex-1 items-start gap-2.5 rounded-sm px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-white/60">
              <StatusDot status={r ? (r.passed ? "PASSED" : "WRONG_ANSWER") : "pending"} size="sm" className="mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">{t("lab.env.ide.results.task", { n: i + 1, title: step.title })}</span>
                {r?.message ? <span className={cn("mt-0.5 block font-code text-xs", r.passed ? "text-white/55" : "text-bad-subtle")}>{r.message}</span> : null}
              </span>
              {r ? <span className="shrink-0 pt-0.5 font-code text-xs text-white/40">{ms(r.timeMs)}</span> : null}
            </button>
            {tutor && r && !r.passed && r.message ? (
              <Button variant="ghost" size="sm" onClick={() => askAbout(r.message ?? "", "check", t("lab.tutor.fromCheck", { n: i + 1, title: step.title }), step.id)} className="mt-1 h-7 shrink-0 gap-1 px-2 text-xs text-white/75 opacity-0 hover:bg-white/10 hover:text-white focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                <Sparkles aria-hidden className="size-3.5" />{t("lab.tutor.askCheck")}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

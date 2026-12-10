import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, Lightbulb, Sparkles, SquareTerminal } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import type { LabEnvironmentStep, LabStepResult } from "@/shared/types/lab-environment";
import { cn } from "@/shared/lib/utils";
import { StepHints } from "./StepHints";
import { LabMarkdown } from "../a/LabMarkdown";
import { StatusDot } from "../a/marks";
import { ms } from "../a/format";

interface TaskCardProps {
  index: number;
  step: LabEnvironmentStep;
  result?: LabStepResult;
  open: boolean;
  onToggle: () => void;
  lessonId: string;
  /** Stagger of the result's reveal, in ms. */
  delay?: number;
  /** A failed check's "Hỏi CozX": the message goes to CozX as an excerpt. */
  onAsk?: () => void;
}

/** A task as a card: a number that turns into the check's verdict, the check's own message under the title, the body and hints when opened. */
export function TaskCard({ index, step, result, open, onToggle, lessonId, delay = 0, onAsk }: TaskCardProps) {
  const { t } = useTranslation("player");
  const id = `env-task-${step.id}`;
  const verdict = result ? (result.passed ? t("lab.env.tasks.passedAria", { n: index + 1 }) : t("lab.env.tasks.failedAria", { n: index + 1 })) : null;
  return (
    <li
      className={cn(
        "rounded-lg bg-surface shadow-xs transition-shadow duration-base ease-standard",
        open && "shadow-sm",
        result && (result.passed ? "bg-ok-subtle/40" : "bg-bad-subtle/50"),
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="flex min-h-14 w-full items-start gap-3 rounded-lg p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        {result ? (
          <span key={`${step.id}-${result.passed}`} role="img" aria-label={verdict ?? undefined} className="laba-stamp mt-0.5" style={{ "--d": `${delay}ms` } as CSSProperties}>
            <StatusDot status={result.passed ? "PASSED" : "WRONG_ANSWER"} />
          </span>
        ) : (
          <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums transition-colors duration-fast ease-standard", open ? "bg-brand text-on-brand" : "bg-soft text-fg-muted")}>{index + 1}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold leading-snug text-fg">{step.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-fg-subtle">
            <span className="inline-flex items-center gap-1"><Lightbulb aria-hidden className="size-3.5" />{t("lab.env.tasks.hints", { count: step.hints.length })}</span>
            {result ? <span className="tabular-nums">{t("lab.env.tasks.checked", { time: ms(result.timeMs) })}</span> : null}
          </span>
        </span>
        <ChevronDown aria-hidden className={cn("mt-1 size-4 shrink-0 text-fg-subtle transition-transform duration-base ease-standard", open && "rotate-180")} />
      </button>
      {result?.message ? (
        <p
          key={`${step.id}-m`}
          className={cn("laba-rise m-0 mx-3 mb-3 flex items-start gap-2 rounded-md px-3 py-2 font-code text-xs leading-relaxed", result.passed ? "bg-surface/70 text-ok-strong" : "bg-surface text-bad-strong shadow-xs")}
          style={{ "--d": `${delay + 160}ms` } as CSSProperties}
        >
          <SquareTerminal aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span className="min-w-0 break-words">{result.message}</span>
        </p>
      ) : null}
      {result?.message && onAsk && !result.passed ? (
        <div className="-mt-2 mb-2 flex justify-end px-3">
          <Button variant="ghost" size="sm" onClick={onAsk} className="h-7 gap-1 px-2 text-xs font-bold text-ai hover:bg-ai-subtle"><Sparkles aria-hidden className="size-3.5" />{t("lab.tutor.askCheck")}</Button>
        </div>
      ) : null}
      {open ? (
        <div id={id} className="flex flex-col gap-4 border-t border-line px-3 pb-4 pt-3 sm:pl-12">
          <LabMarkdown text={step.body} />
          {step.hints.length ? <StepHints id={`${lessonId}:${step.id}`} hints={step.hints} /> : null}
        </div>
      ) : null}
    </li>
  );
}

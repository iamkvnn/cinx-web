import { useTranslation } from "react-i18next";
import { ChevronRight, Copy, FileTerminal, Terminal } from "lucide-react";
import type { LabProjectAttempt } from "@/shared/types/lab-project";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/ui/Accordion";
import { Tooltip } from "@/shared/ui/Tooltip";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { secs } from "../a/format";
import { isSettled, logSteps, type LogStep } from "./model";

/** The build log of a run as the steps it went through, the failing step open; a submission has none to show. */
export function BuildLog({ attempt }: { attempt: LabProjectAttempt | null }) {
  const { t } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  const log = attempt && isSettled(attempt) ? attempt.buildLog : null;
  if (!attempt || !isSettled(attempt) || (!log && attempt.purpose === "RUN")) {
    return <Empty title={t("lab.project.log.empty")} text={t("lab.project.log.emptyText")} />;
  }
  if (!log) return <Empty title={t("lab.project.log.empty")} text={t("lab.project.log.submitNone")} />;
  const steps = logSteps(log);
  const copy = () => {
    void navigator.clipboard?.writeText(log).then(() => addToast(t("lab.project.log.copied"), "success"), () => addToast(t("lab.project.log.copyFailed"), "error"));
  };
  const open = steps.some((s) => s.failed) ? steps.findIndex((s) => s.failed) : steps.length - 1;
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={t("lab.project.log.label")}>
      <div className="flex items-center gap-2 px-1">
        <span className="min-w-0 flex-1 text-xs font-semibold tabular-nums text-fg-subtle">
          {t("lab.project.log.steps", { count: steps.length })}{attempt.durationMs !== null ? ` · ${secs(attempt.durationMs)}` : ""}
        </span>
        <Tooltip content={t("lab.project.log.copy")}>
          <Button variant="ghost" size="iconSm" aria-label={t("lab.project.log.copy")} onClick={copy}><Copy aria-hidden /></Button>
        </Tooltip>
      </div>
      <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
        {steps.map((s, i) => <Step key={`${attempt.id}-${i}`} step={s} index={i} defaultOpen={i === open} />)}
      </ol>
    </div>
  );
}

function Step({ step, index, defaultOpen }: { step: LogStep; index: number; defaultOpen: boolean }) {
  const { t } = useTranslation("player");
  return (
    <li className="laba-rise" style={{ animationDelay: `${index * 70}ms` }}>
      <Collapsible defaultOpen={defaultOpen} className={cn("overflow-hidden rounded-md", step.failed ? "bg-bad-subtle ring-1 ring-inset ring-bad/30" : "bg-canvas")}>
        <CollapsibleTrigger className="group flex min-h-10 w-full items-center gap-2.5 px-3 py-1.5 text-left outline-none transition-colors duration-fast ease-standard hover:bg-soft/70 focus-visible:ring-2 focus-visible:ring-brand/40">
          <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-subtle transition-transform duration-base ease-standard group-data-[state=open]:rotate-90" />
          <Terminal aria-hidden className={cn("size-4 shrink-0", step.failed ? "text-bad" : "text-fg-subtle")} />
          <span className="min-w-0 flex-1 truncate font-code text-sm font-medium text-fg">{step.command || t("lab.project.log.empty")}</span>
          {step.failed ? <Badge tone="bad" size="sm">{t("lab.project.log.failed")}</Badge> : null}
          <span className="shrink-0 text-xs tabular-nums text-fg-subtle">{t("lab.project.log.lines", { count: step.lines.length })}</span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <pre className={cn("m-0 mx-1.5 mb-1.5 overflow-x-auto rounded-sm px-3.5 py-2.5 font-code text-sm leading-relaxed scrollbar-thin", "bg-ink text-white/70")}>
            {step.lines.map((l, i) => (
              <span key={i} className={cn("block whitespace-break-spaces break-all", /\bFAIL\b|Error|failed/.test(l) && "font-semibold text-white", /^\|?\s*\^+$/.test(l.trim()) && "font-bold text-pop")}>{l || " "}</span>
            ))}
          </pre>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-start gap-2 py-2">
      <span className="grid size-10 place-items-center rounded-md bg-brand-subtle text-brand"><FileTerminal aria-hidden className="size-5" /></span>
      <h3 className="m-0 text-base font-extrabold text-fg">{title}</h3>
      <p className="m-0 max-w-prose text-sm text-fg-muted">{text}</p>
    </div>
  );
}

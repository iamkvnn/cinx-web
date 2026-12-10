import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Clock, Cpu, History, Lightbulb, ListChecks, Lock, Server, Star, Target, Terminal } from "lucide-react";
import type { LabEnvironmentAttempt, LabEnvironmentAttemptSummary, LabEnvironmentView } from "@/shared/types/lab-environment";
import { Badge } from "@/shared/ui/Badge";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { LabMarkdown } from "../a/LabMarkdown";
import { ScoreMeter } from "../a/marks";
import { score1, when } from "../a/format";
import { StepHints } from "./StepHints";
import { TaskCard } from "./TaskCard";
import { askAbout } from "./ask-excerpt";

const li = "inline-flex items-center gap-1.5";
const gb = (mb: number) => `${mb / 1024} GB`;

/** Icon-led facts about the lab: the machine, how long it takes, what passes, what each task is worth. */
export function EnvFacts({ view }: { view: LabEnvironmentView }) {
  const { t } = useTranslation("player");
  const bold = { b: <strong className="font-semibold text-fg" /> };
  return (
    <ul className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0 text-sm text-fg-muted">
      <li>
        <Tooltip content={t("lab.env.meta.toolsTip", { tools: view.image.tools.join(", ") })}>
          <button type="button" className="inline-flex items-center gap-1.5 rounded-sm bg-brand-subtle px-2 py-0.5 font-semibold text-brand outline-none focus-visible:ring-2 focus-visible:ring-brand/40"><Server aria-hidden className="size-3.5" />{view.image.label}</button>
        </Tooltip>
      </li>
      <li className={li}><Cpu aria-hidden className="size-4 text-fg-subtle" />{t("lab.env.meta.size", { cpus: view.image.cpus, ram: gb(view.image.memoryMb), disk: gb(view.image.diskMb) })}</li>
      <li className={li}><Clock aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.statement.minutes" values={{ n: view.estimatedMinutes }} components={bold} /></li>
      <li className={li}><Target aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.statement.passFrom" values={{ score: view.passScore }} components={bold} /></li>
      <li className={li}><ListChecks aria-hidden className="size-4 text-fg-subtle" /><span><strong className="font-semibold text-fg">{t("lab.env.tasks.count", { count: view.steps.length })}</strong> · {t("lab.env.meta.each", { each: score1(10 / view.steps.length) })}</span></li>
      {view.sudo ? null : (
        <li>
          <Tooltip content={t("lab.env.meta.noSudoTip")}>
            <button type="button" className={cn(li, "rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand/40")}><Lock aria-hidden className="size-4 text-fg-subtle" />{t("lab.env.meta.noSudo")}</button>
          </Tooltip>
        </li>
      )}
    </ul>
  );
}

/**
 * "Dùng `labctl reload nginx` để áp cấu hình": the machine has services the learner can edit and reload; shown when the
 * lab's recipe offers any, with the names of those services.
 */
export function ServicesHint({ view, className }: { view: LabEnvironmentView; className?: string }) {
  const { t } = useTranslation("player");
  if (!view.services.length) return null;
  const first = view.services[0].id;
  return (
    <section aria-label={t("lab.env.services.title")} className={cn("flex items-start gap-3 rounded-md bg-canvas px-3 py-2.5 ring-1 ring-inset ring-line", className)}>
      <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-sm bg-ink text-white"><Terminal className="size-3.5" /></span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="m-0 text-sm text-fg"><Trans t={t} i18nKey="lab.env.services.hint" values={{ cmd: `labctl reload ${first}` }} components={{ c: <code className="rounded-xs bg-soft px-1 py-0.5 font-code text-xs font-semibold text-fg" /> }} /></p>
        <ul aria-label={t("lab.env.services.list")} className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-xs text-fg-muted">
          {view.services.map((x) => <li key={x.id} className="rounded-xs bg-soft px-1.5 py-0.5 font-medium text-fg-muted"><span className="text-fg">{x.label}</span><span className="font-code text-fg-subtle"> · {x.id}</span></li>)}
          <li className="text-fg-subtle">{t("lab.env.services.actions")}</li>
        </ul>
      </div>
    </section>
  );
}

interface TaskListProps {
  view: LabEnvironmentView;
  attempt: LabEnvironmentAttempt | null;
  className?: string;
  /** CozX answers in this lab: a failed card offers "Hỏi CozX" about its check's message. */
  tutor?: boolean;
}

/** The tasks as numbered cards in any order; after a submission each carries its verdict and the check's message. */
export function TaskList({ view, attempt, className, tutor }: TaskListProps) {
  const { t } = useTranslation("player");
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const graded = attempt && attempt.status === "DONE" && attempt.outcome === "OK" ? attempt : null;
  const toggle = (id: string) => setOpen((cur) => new Set(cur.has(id) ? [...cur].filter((x) => x !== id) : [...cur, id]));
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-sm font-extrabold uppercase tracking-wide text-fg-muted">{t("lab.env.tasks.title")}</h3>
        <span className="text-xs font-medium text-fg-subtle">{graded ? t("lab.env.tasks.progress", { passed: graded.steps.filter((s) => s.passed).length, total: view.steps.length }) : t("lab.env.tasks.anyOrder")}</span>
      </div>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {view.steps.map((step, i) => (
          <TaskCard key={graded ? `${graded.id}-${step.id}` : step.id} index={i} step={step} lessonId={view.lessonId} result={graded?.steps.find((s) => s.stepId === step.id)} delay={200 + i * 140} open={open.has(step.id)} onToggle={() => toggle(step.id)}
            onAsk={tutor ? () => { const r = graded?.steps.find((s) => s.stepId === step.id); if (r?.message) askAbout(r.message, "check", t("lab.tutor.fromCheck", { n: i + 1, title: step.title }), step.id); } : undefined} />
        ))}
      </ol>
    </div>
  );
}

/** Intro, then the tasks: the phone's first tab. */
export function Brief({ view, attempt }: { view: LabEnvironmentView; attempt: LabEnvironmentAttempt | null }) {
  return (
    <div className="flex flex-col gap-5">
      <EnvFacts view={view} />
      <ServicesHint view={view} />
      <LabMarkdown text={view.statement} />
      <TaskList view={view} attempt={attempt} />
    </div>
  );
}

/** Every task's hints, grouped by task, each opened one at a time. */
export function HintsByTask({ view }: { view: LabEnvironmentView }) {
  const { t } = useTranslation("player");
  return (
    <div className="flex flex-col gap-5">
      <p className="m-0 flex items-start gap-2 text-sm text-fg-muted"><Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />{t("lab.hints.intro")}</p>
      {view.steps.map((s, i) => (
        <section key={s.id} aria-label={s.title} className="flex flex-col gap-2">
          <h3 className="m-0 flex items-start gap-2 text-sm font-bold text-fg"><span aria-hidden className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-soft text-xs font-bold tabular-nums text-fg-muted">{i + 1}</span>{s.title}</h3>
          <StepHints id={`${view.lessonId}:${s.id}`} hints={s.hints} />
        </section>
      ))}
    </div>
  );
}

/** Every submission, newest first, the best one marked; counts are in tasks. */
export function EnvHistory({ view, history, now, compact }: { view: LabEnvironmentView; history: LabEnvironmentAttemptSummary[]; now: number; compact?: boolean }) {
  const { t } = useTranslation("player");
  if (!history.length) {
    return (
      <div className="flex flex-col items-start gap-2 px-2 py-3">
        <span className="grid size-10 place-items-center rounded-md bg-brand-subtle text-brand"><History aria-hidden className="size-5" /></span>
        <h3 className="m-0 text-base font-extrabold text-fg">{t("lab.history.emptyTitle")}</h3>
        <p className="m-0 text-sm text-fg-muted">{t("lab.env.history.emptyText", { count: view.steps.length })}</p>
      </div>
    );
  }
  const best = Math.max(...history.map((h) => h.score ?? 0));
  const bestId = history.find((h) => (h.score ?? 0) === best)?.id;
  return (
    <div className="flex flex-col gap-1">
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {history.map((h, i) => {
          const at = when(t, h.createdAt, now);
          return (
            <li key={h.id} className={cn("grid items-center gap-x-3 gap-y-1 rounded-md px-3 py-2.5", compact ? "grid-cols-[auto_1fr_auto]" : "grid-cols-[auto_1fr_auto_auto]", h.id === bestId && "bg-canvas")}>
              <span className="text-sm font-semibold tabular-nums text-fg-subtle">#{history.length - i}</span>
              <span className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2">
                  <Tooltip content={at.exact}><button type="button" className="text-sm font-semibold text-fg outline-none focus-visible:underline">{at.rel}</button></Tooltip>
                  {h.id === bestId ? <Badge tone="pop" size="sm"><Star aria-hidden />{t("lab.history.best")}</Badge> : null}
                </span>
                <span className="truncate text-xs text-fg-subtle">{t("lab.env.history.line", { passed: h.passedSteps, total: h.totalSteps })}</span>
              </span>
              {compact ? null : <ScoreMeter value={(h.passedSteps / Math.max(1, h.totalSteps)) * 100} pass={view.passScore * 10} tone={h.passed ? "ok" : "brand"} className="w-20" />}
              <span className={cn("w-12 text-right text-lg font-extrabold tabular-nums", h.passed ? "text-ok-strong" : "text-fg")}>{h.score !== null ? score1(h.score) : "–"}</span>
            </li>
          );
        })}
      </ol>
      <p className="m-0 px-3 pt-2 text-xs text-fg-subtle">{t("lab.history.note")} {t("lab.history.unlimited")}</p>
    </div>
  );
}

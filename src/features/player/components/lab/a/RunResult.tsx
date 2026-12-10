import { useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, ChevronRight, Loader, Lock, Play, Sparkles, SquareTerminal, TriangleAlert } from "lucide-react";
import type { LabAttempt, LabAttemptPurpose, LabAttemptSummary, LabCaseResult, LabSignature, LabView } from "@/shared/types/lab";
import { Button } from "@/shared/ui/Button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/ui/Accordion";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { lineDiff, mb, ms, secs, short, statusLabel, valueDiff, when } from "./format";
import { ScoreRing, StatusDot, WaitRing } from "./marks";
import { useTimeline, type Timeline } from "./use-timeline";
import { Args, Pieces, Value } from "./values";

export interface PendingRun {
  purpose: LabAttemptPurpose;
  custom: boolean;
}

interface RunResultProps {
  view: LabView;
  attempt: LabAttempt | null;
  /** The request is on its way and no attempt id is known yet. */
  pending: PendingRun | null;
  history: LabAttemptSummary[];
  now: number;
  onAsk: (attempt: LabAttempt) => void;
  onNext?: () => void;
  onRun: () => void;
  canRun: boolean;
}

/**
 * The "Kết quả" tab: a verdict card (a ring that fills to the score, the run's stages under the title) and the
 * sample cases as rows that unfold to a diff. Hidden cases only count toward the score; they are never listed.
 */
export function RunResult({ view, attempt, pending, history, now, onAsk, onNext, onRun, canRun }: RunResultProps) {
  const line = useTimeline(attempt);
  if (pending) return <Live view={view} purpose={pending.purpose} custom={pending.custom} stage="queued" line={null} />;
  if (!attempt) return <Idle view={view} history={history} now={now} onRun={onRun} canRun={canRun} />;
  const settled = attempt.status === "DONE" || attempt.status === "ERROR";
  if (!settled) return <Live view={view} purpose={attempt.purpose} custom={attempt.customInput !== null} stage={attempt.status === "RUNNING" ? "running" : "queued"} line={line} />;
  return <Settled key={attempt.id} view={view} attempt={attempt} line={line} onAsk={onAsk} onNext={onNext} />;
}

// ---------- the verdict card ----------

export function Verdict({ tone, mark, title, sub, stages, actions }: { tone: "neutral" | "ok" | "bad"; mark: ReactNode; title: ReactNode; sub: ReactNode; stages?: ReactNode; actions?: ReactNode }) {
  return (
    <section
      aria-live="polite"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg p-4 transition-colors duration-slow ease-standard",
        tone === "ok" ? "bg-ok-subtle" : tone === "bad" ? "bg-bad-subtle" : "bg-canvas",
      )}
    >
      {mark}
      <div className="flex min-w-48 flex-1 flex-col gap-1">
        <h3 className={cn("m-0 text-base font-bold", tone === "ok" ? "text-ok-strong" : tone === "bad" ? "text-bad-strong" : "text-fg")}>{title}</h3>
        <p className="m-0 text-sm text-fg-muted">{sub}</p>
        {stages}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </section>
  );
}

export type Stage = "queued" | "running" | "done" | "error";

/** Xếp hàng → Đang chạy → Xong, each with how long it took, as one quiet line under the verdict. */
export function Stages({ stage, line, doneLabel }: { stage: Stage; line: Timeline | null; doneLabel?: string }) {
  const { t } = useTranslation("player");
  const at = stage === "error" || stage === "done" ? 2 : stage === "running" ? 1 : 0;
  const queueEnd = line ? (line.running ?? line.done) : undefined;
  const steps = [
    { label: t("lab.result.stageQueued"), time: line && queueEnd !== undefined ? secs(queueEnd - line.queued) : null },
    { label: t("lab.result.stageRunning"), time: line?.running !== undefined && line.done !== undefined ? secs(line.done - line.running) : null },
    { label: doneLabel ?? t("lab.result.stageDone"), time: line?.done !== undefined ? secs(line.done - line.queued) : null },
  ];
  return (
    <ol aria-label={t("lab.result.progress")} className="m-0 mt-1 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 text-xs font-semibold tabular-nums">
      {steps.map((s, i) => {
        const state = i < at || (i === at && stage === "done") ? "past" : i === at ? (stage === "error" ? "error" : "now") : "next";
        return (
          <li key={i} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden className={cn("h-px w-4 transition-colors duration-slow ease-standard", i <= at ? "bg-ok" : "bg-line-strong")} /> : null}
            <span aria-current={state === "now" ? "step" : undefined} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", state === "next" ? "text-fg-subtle" : state === "error" ? "text-bad-strong" : state === "now" ? "text-brand" : "text-fg-muted")}>
              {state === "past" ? (
                <span className="grid size-4 place-items-center rounded-full bg-ok-subtle text-ok-strong"><Check aria-hidden strokeWidth={3} className="size-2.5" /></span>
              ) : state === "now" ? (
                <Loader aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
              ) : state === "error" ? (
                <TriangleAlert aria-hidden className="size-4" />
              ) : (
                <span aria-hidden className="size-4 rounded-full border border-dashed border-line-strong" />
              )}
              {s.label}
              {s.time && state !== "next" ? <span className="font-medium text-fg-subtle">{s.time}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- states ----------

function Live({ view, purpose, custom, stage, line }: { view: LabView; purpose: LabAttemptPurpose; custom: boolean; stage: Stage; line: Timeline | null }) {
  const { t } = useTranslation("player");
  const what = custom ? t("lab.result.liveCustom") : purpose === "RUN" ? t("lab.result.liveRun", { count: view.visibleCases.length }) : t("lab.result.liveSubmit");
  return (
    <div className="flex flex-col gap-4">
      <Verdict
        tone="neutral"
        mark={<WaitRing label={what} />}
        title={what}
        sub={stage === "running" ? t("lab.result.liveRunning") : t("lab.result.liveQueued")}
        stages={<Stages stage={stage} line={line} />}
      />
      {custom ? null : (
        <Samples count={t("lab.result.testCount", { count: view.visibleCases.length })}>
          {view.visibleCases.map((c, i) => (
            <li key={c.id} className="flex h-11 items-center gap-3 rounded-md px-3">
              <StatusDot status="pending" />
              <span className="min-w-0 flex-1 truncate text-sm"><span className="font-semibold text-fg">{t("lab.io.test", { n: i + 1 })}</span>{c.name ? <span className="text-fg-subtle"> · {c.name}</span> : null}</span>
              <span className="text-xs text-fg-subtle">{stage === "running" ? t("lab.result.grading") : t("lab.result.waiting")}</span>
            </li>
          ))}
        </Samples>
      )}
      {purpose === "SUBMIT" && !custom ? <HiddenNote view={view} submit /> : null}
    </div>
  );
}

function Idle({ view, history, now, onRun, canRun }: { view: LabView; history: LabAttemptSummary[]; now: number; onRun: () => void; canRun: boolean }) {
  const { t } = useTranslation("player");
  const last = history[0];
  const how = (
    <p className="m-0 text-sm text-fg-muted">
      <strong className="font-semibold text-fg">{t("lab.toolbar.run")}</strong> <Kbd>⌘'</Kbd> {t("lab.result.howRun", { count: view.visibleCases.length })}{" "}
      <strong className="font-semibold text-fg">{t("lab.toolbar.submit")}</strong> <Kbd>⌘↵</Kbd> {t("lab.result.howSubmit")}
    </p>
  );
  if (!last || last.score === null) {
    return (
      <div className="flex flex-col items-start gap-3 py-2">
        <span className="grid size-10 place-items-center rounded-md bg-brand-subtle text-brand"><SquareTerminal aria-hidden className="size-5" /></span>
        <h3 className="m-0 text-lg font-extrabold text-fg">{t("lab.result.neverRun")}</h3>
        {how}
        <Button variant="secondary" size="sm" onClick={onRun} disabled={!canRun}><Play aria-hidden />{t("lab.result.runSamples")}</Button>
      </div>
    );
  }
  const at = when(t, last.createdAt, now);
  return (
    <div className="flex flex-col gap-4">
      <Verdict
        tone={last.passed ? "ok" : "neutral"}
        mark={<ScoreRing value={last.score} max={10} pass={view.passScore} tone={last.passed ? "ok" : "brand"} playKey={last.id} label={t("lab.result.lastRing", { score: short(last.score) })} />}
        title={<>{t("lab.result.lastSubmit")} · <Tooltip content={at.exact}><span tabIndex={0} className="rounded-xs font-semibold text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{at.rel}</span></Tooltip></>}
        sub={last.passed ? t("lab.result.lastPassed") : t("lab.result.lastFailed", { score: view.passScore })}
      />
      {how}
    </div>
  );
}

function Settled({ view, attempt, line, onAsk, onNext }: { view: LabView; attempt: LabAttempt; line: Timeline | null; onAsk: (a: LabAttempt) => void; onNext?: () => void }) {
  const { t } = useTranslation("player");
  const samples = attempt.cases.filter((c) => c.visible);
  const [open, setOpen] = useState<string | null>(samples.find((c) => c.status !== "PASSED")?.caseId ?? null);
  const custom = attempt.customInput !== null;
  const compile = attempt.outcome === "COMPILE_ERROR";
  const internal = attempt.status === "ERROR" || attempt.outcome === "INTERNAL_ERROR";
  const isSubmit = attempt.purpose === "SUBMIT";
  const fn = view.mode === "FUNCTION" ? view.signature : null;

  if (compile || internal) {
    return (
      <div className="flex flex-col gap-4">
        <Verdict
          tone="bad"
          mark={<span className="laba-stamp grid size-16 shrink-0 place-items-center rounded-full bg-surface text-bad shadow-xs"><TriangleAlert aria-hidden className="size-7" /></span>}
          title={compile ? t("lab.result.compileTitle") : t("lab.result.internalTitle")}
          sub={<>{compile ? t("lab.result.compileSub") : t("lab.result.internalSub")}{isSubmit && compile ? ` ${t("lab.result.compileZero")}` : ""}</>}
          stages={<Stages stage="error" line={line} doneLabel={compile ? t("lab.result.stageCompile") : t("lab.result.stageGrader")} />}
          actions={compile ? <Button variant="soft" size="sm" onClick={() => onAsk(attempt)}><Sparkles aria-hidden />{t("lab.result.askCozx")}</Button> : null}
        />
        {attempt.compileOutput ? (
          <pre className="laba-rise m-0 overflow-x-auto rounded-md bg-ink px-4 py-3 font-code text-sm leading-relaxed text-white/70 scrollbar-thin">{attempt.compileOutput.split("\n").map((l, i) => (
            <span key={i} className={cn("block", /Error/.test(l) && "font-semibold text-white", /^\s*\^\s*$/.test(l) && "font-bold text-pop")}>{l || " "}</span>
          ))}</pre>
        ) : null}
      </div>
    );
  }

  if (custom) {
    return (
      <div className="flex flex-col gap-4">
        <Verdict
          tone="neutral"
          mark={<span className="grid size-16 shrink-0 place-items-center rounded-full bg-surface text-brand shadow-xs"><SquareTerminal aria-hidden className="size-7" /></span>}
          title={t("lab.result.customTitle")}
          sub={t("lab.result.customSub")}
          stages={<Stages stage="done" line={line} />}
        />
        {fn ? (
          <div className="laba-rise grid grid-cols-2 gap-3 max-xl:grid-cols-1">
            <ValueBox title={t("lab.io.input")}><Args input={attempt.customInput ?? ""} params={fn.params} /></ValueBox>
            <ValueBox title={t("lab.io.returned")}>{attempt.customOutput?.trim() ? <Value text={attempt.customOutput.trim()} /> : <span className="text-fg-subtle">{t("lab.io.noReturn")}</span>}</ValueBox>
          </div>
        ) : (
          <div className="laba-rise grid grid-cols-2 gap-3 max-xl:grid-cols-1">
            <IoBlock title={t("lab.io.input")} text={attempt.customInput ?? ""} />
            <IoBlock title={t("lab.io.printed")} text={attempt.customOutput ?? ""} empty={t("lab.io.noPrint")} />
          </div>
        )}
      </div>
    );
  }

  const right = samples.filter((c) => c.status === "PASSED").length;
  const passed = Boolean(attempt.passed);
  const score = attempt.score ?? 0;
  const missing = Math.max(0, view.passScore - score);
  const verdict = isSubmit ? (
    <Verdict
      tone={passed ? "ok" : "neutral"}
      mark={
        <span className="relative shrink-0">
          <ScoreRing value={score} max={10} pass={view.passScore} tone={passed ? "ok" : "brand"} playKey={attempt.id} label={t("lab.result.scoreRing", { score: short(score) })} />
          {passed ? <StatusDot status="PASSED" className="laba-stamp absolute -right-1 -top-1 ring-2 ring-ok-subtle" style={{ "--d": "900ms" } as CSSProperties} /> : null}
        </span>
      }
      title={passed ? t("lab.result.passedTitle") : t("lab.result.failedTitle", { missing: short(missing) })}
      sub={passed ? t("lab.result.passedSub") : t("lab.result.failedSub")}
      stages={<Stages stage="done" line={line} />}
      actions={passed ? (
        onNext ? <Button variant="secondary" size="sm" onClick={onNext}>{t("lab.nav.next")}<ChevronRight aria-hidden /></Button> : null
      ) : <Button variant="soft" size="sm" onClick={() => onAsk(attempt)}><Sparkles aria-hidden />{t("lab.result.askCozx")}</Button>}
    />
  ) : (
    <Verdict
      tone="neutral"
      mark={<ScoreRing value={right} max={samples.length} tone={right === samples.length ? "ok" : "brand"} playKey={attempt.id} label={t("lab.result.samplesRing", { right, total: samples.length })} />}
      title={right === samples.length ? t("lab.result.allRight", { count: samples.length }) : t("lab.result.someWrong", { count: samples.length - right })}
      sub={right === samples.length ? t("lab.result.allRightSub") : fn ? t("lab.result.wrongSubFn") : t("lab.result.wrongSub")}
      stages={<Stages stage="done" line={line} />}
      actions={right < samples.length ? <Button variant="soft" size="sm" onClick={() => onAsk(attempt)}><Sparkles aria-hidden />{t("lab.result.askCozx")}</Button> : null}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      {verdict}
      <Samples count={t("lab.result.samplesRight", { right, total: samples.length })}>
        {samples.map((c, i) => (
          <CaseRow key={c.caseId} c={c} fn={fn} index={i} open={open === c.caseId} onOpen={(o) => setOpen(o ? c.caseId : null)} delay={250 + i * 90} />
        ))}
      </Samples>
      <HiddenNote view={view} submit={isSubmit} />
    </div>
  );
}

// ---------- the sample cases ----------

function Samples({ count, children }: { count: string; children: ReactNode }) {
  const { t } = useTranslation("player");
  return (
    <section aria-labelledby="laba-samples" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 px-1">
        <h4 id="laba-samples" className="m-0 text-xs font-bold uppercase tracking-wide text-fg-subtle">{t("lab.tabs.samples")}</h4>
        <span className="text-xs font-semibold tabular-nums text-fg-subtle">{count}</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1 rounded-lg bg-canvas p-1">{children}</ul>
    </section>
  );
}

function HiddenNote({ view, submit }: { view: LabView; submit: boolean }) {
  const { t } = useTranslation("player");
  return (
    <p className="m-0 flex items-center gap-2 px-1 text-sm text-fg-muted">
      <Lock aria-hidden className="size-4 shrink-0 text-fg-subtle" />
      {submit ? t("lab.result.hiddenSubmit", { count: view.hiddenCaseCount }) : t("lab.result.hiddenRun", { count: view.hiddenCaseCount })}
    </p>
  );
}

function CaseRow({ c, fn, index, open, onOpen, delay }: { c: LabCaseResult; fn: LabSignature | null; index: number; open: boolean; onOpen: (open: boolean) => void; delay: number }) {
  const { t } = useTranslation("player");
  const ok = c.status === "PASSED";
  return (
    <li id={`laba-case-${c.caseId}`} className={cn("laba-rise rounded-md transition-[background-color,box-shadow] duration-base ease-standard", open && "bg-surface shadow-xs")} style={{ "--d": `${delay}ms` } as CSSProperties}>
      <Collapsible open={open} onOpenChange={onOpen}>
        <CollapsibleTrigger className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-left transition-colors duration-fast ease-standard hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <StatusDot status={c.status} className="laba-settle" style={{ "--d": `${delay}ms` } as CSSProperties} />
          <span className="min-w-0 flex-1 truncate text-sm"><span className="font-semibold text-fg">{t("lab.io.test", { n: index + 1 })}</span>{c.name ? <span className="text-fg-subtle"> · {c.name}</span> : null}</span>
          <span className={cn("whitespace-nowrap text-sm font-semibold", ok ? "text-fg-muted" : "text-bad-strong")}>{statusLabel(t, c.status)}</span>
          <span className="w-14 text-right text-sm tabular-nums text-fg-subtle max-xl:hidden">{ms(c.timeMs)}</span>
          <span className="w-16 text-right text-sm tabular-nums text-fg-subtle max-2xl:hidden">{mb(c.memoryKb)}</span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-fg-subtle transition-transform duration-base ease-standard", open && "rotate-180")} />
        </CollapsibleTrigger>
        <CollapsibleContent>
          {fn ? <ValueDetail c={c} fn={fn} /> : <CaseDetail c={c} />}
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function CaseDetail({ c }: { c: LabCaseResult }) {
  const { t } = useTranslation("player");
  const passed = c.status === "PASSED";
  const diff = lineDiff(c.expected ?? "", c.stdout ?? "");
  const differ = diff.filter((d) => !d.same).length;
  return (
    <div className="grid grid-cols-3 gap-3 px-3 pb-3 pt-1 max-xl:grid-cols-2">
      <IoBlock title={t("lab.io.input")} text={c.input ?? ""} className="max-xl:col-span-2" />
      <DiffBlock title={t("lab.io.expected")} lines={diff.map((d) => ({ text: d.expected, mark: !d.same && d.expected !== undefined ? "want" : null }))} />
      <DiffBlock title={t("lab.io.yourOutput")} lines={diff.map((d) => ({ text: d.actual, mark: !d.same && d.actual !== undefined ? "got" : null }))} note={passed ? t("lab.io.match") : t("lab.io.linesDiffer", { count: differ })} bad={!passed} />
      {c.stderr ? <IoBlock title="stderr" text={c.stderr} className="col-span-full" /> : null}
    </div>
  );
}

/** FUNCTION mode: the input by parameter, the expected value and the returned one; a wrong return is marked whole, a wrong array element by element. */
function ValueDetail({ c, fn }: { c: LabCaseResult; fn: LabSignature }) {
  const { t } = useTranslation("player");
  const passed = c.status === "PASSED";
  const expected = (c.expected ?? "").trim();
  const got = c.stdout?.trim();
  const diff = valueDiff(expected, got);
  const differs = !passed && !diff.same;
  const note = passed || diff.same ? t("lab.io.match") : diff.differing ? t("lab.io.elementsDiffer", { count: diff.differing }) : got === undefined ? t("lab.io.noReturnNote") : t("lab.io.differs");
  return (
    <div className="grid grid-cols-3 gap-3 px-3 pb-3 pt-1 max-xl:grid-cols-2">
      <ValueBox title={t("lab.io.input")} className="max-xl:col-span-2"><Args input={c.input ?? ""} params={fn.params} /></ValueBox>
      <ValueBox title={t("lab.io.expected")}>{differs && diff.want ? <Pieces pieces={diff.want} side="want" /> : <Value text={expected} />}</ValueBox>
      <ValueBox title={t("lab.io.yourReturn")} note={note} bad={differs}>
        {got === undefined ? <span className="text-fg-subtle">{t("lab.io.noReturn")}</span> : differs && diff.got ? <Pieces pieces={diff.got} side="got" /> : <Value text={got} />}
      </ValueBox>
      {c.stderr ? <IoBlock title="stderr" text={c.stderr} className="col-span-full" /> : null}
    </div>
  );
}

function ValueBox({ title, note, bad, className, children }: { title: string; note?: string; bad?: boolean; className?: string; children: ReactNode }) {
  return (
    <figure className={cn("m-0 flex min-w-0 flex-col gap-1.5", className)}>
      <figcaption className="flex items-center justify-between gap-2 text-xs font-semibold text-fg-subtle">{title}{note ? <span className={cn("font-semibold", bad ? "text-bad-strong" : "text-ok-strong")}>{note}</span> : null}</figcaption>
      <div className={cn("max-h-48 overflow-y-auto rounded-sm px-3 py-2 font-code text-sm leading-relaxed text-fg scrollbar-thin", bad ? "bg-bad-subtle ring-1 ring-inset ring-bad/40" : "bg-canvas")}>{children}</div>
    </figure>
  );
}

function IoBlock({ title, text, empty, className }: { title: string; text: string; empty?: string; className?: string }) {
  const { t } = useTranslation("player");
  const lines = text.replace(/\s+$/, "").split("\n");
  return (
    <figure className={cn("m-0 flex min-w-0 flex-col gap-1.5", className)}>
      <figcaption className="text-xs font-semibold text-fg-subtle">{title}</figcaption>
      <pre className="m-0 max-h-48 overflow-auto rounded-sm bg-canvas py-2 font-code text-sm leading-relaxed text-fg scrollbar-thin">
        {text ? lines.map((l, i) => <Line key={i} n={i + 1} text={l} />) : <span className="block px-3 text-fg-subtle">{empty ?? t("lab.io.empty")}</span>}
      </pre>
    </figure>
  );
}

function DiffBlock({ title, lines, note, bad }: { title: string; lines: { text: string | undefined; mark: "want" | "got" | null }[]; note?: string; bad?: boolean }) {
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-1.5">
      <figcaption className="flex items-center justify-between gap-2 text-xs font-semibold text-fg-subtle">{title}{note ? <span className={cn("font-semibold", bad ? "text-bad-strong" : "text-ok-strong")}>{note}</span> : null}</figcaption>
      <pre className="m-0 max-h-48 overflow-auto rounded-sm bg-canvas py-2 font-code text-sm leading-relaxed text-fg scrollbar-thin">
        {lines.map((l, i) => <Line key={i} n={i + 1} text={l.text} mark={l.mark} />)}
      </pre>
    </figure>
  );
}

function Line({ n, text, mark }: { n: number; text: string | undefined; mark?: "want" | "got" | null }) {
  return (
    <span className={cn("flex gap-3 px-3", mark === "want" && "bg-ok-subtle", mark === "got" && "bg-bad-subtle")}>
      <span aria-hidden className="w-4 shrink-0 select-none text-right text-fg-subtle">{text === undefined ? "" : n}</span>
      <span aria-hidden className={cn("w-2 shrink-0 select-none", mark === "want" ? "text-ok-strong" : "text-bad-strong")}>{mark === "want" ? "−" : mark === "got" ? "+" : ""}</span>
      <span className={cn("whitespace-pre", text === undefined && "text-fg-subtle")}>{text ?? "·"}</span>
    </span>
  );
}

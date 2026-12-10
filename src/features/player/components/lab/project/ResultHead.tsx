import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, FileTerminal, Play, Sparkles, SquareTerminal, TriangleAlert } from "lucide-react";
import type { LabAttemptPurpose } from "@/shared/types/lab";
import type { LabProjectAttempt, LabProjectAttemptSummary, LabProjectView } from "@/shared/types/lab-project";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { Stages, Verdict } from "../a/RunResult";
import { ScoreRing, StatusDot, WaitRing } from "../a/marks";
import { short, when } from "../a/format";
import { useTimeline } from "../a/use-timeline";
import { isSettled } from "./model";

export interface ResultHeadProps {
  view: LabProjectView;
  attempt: LabProjectAttempt | null;
  /** The request is on its way and no attempt id is known yet. */
  pending: LabAttemptPurpose | null;
  history: LabProjectAttemptSummary[];
  now: number;
  onAsk: (a: LabProjectAttempt) => void;
  onNext?: () => void;
  onOpenLog: () => void;
  onRun: () => void;
  canRun: boolean;
}

/**
 * The verdict of the last run or submission, in phase A's card: a ring that fills, the run's stages under the title.
 * A run speaks in sample tests; a submission in a score and counts, with no message of its own.
 */
export function ResultHead(props: ResultHeadProps) {
  const { view, attempt, pending, onAsk, onNext, onOpenLog, onRun, canRun } = props;
  const { t } = useTranslation("player");
  const line = useTimeline(attempt);
  const samples = view.visibleTests.length;
  if (pending || (attempt && !isSettled(attempt))) {
    const purpose = pending ?? attempt!.purpose;
    const what = purpose === "RUN" ? t("lab.result.liveRun", { count: samples }) : t("lab.result.liveSubmit");
    const stage = !pending && attempt?.status === "RUNNING" ? "running" : "queued";
    return <Verdict tone="neutral" mark={<WaitRing label={what} />} title={what} sub={stage === "running" ? t("lab.result.liveRunning") : t("lab.result.liveQueued")} stages={<Stages stage={stage} line={pending ? null : line} />} />;
  }
  if (!attempt) return <Idle {...props} />;

  const submit = attempt.purpose === "SUBMIT";
  if (attempt.outcome === "BUILD_ERROR" || attempt.outcome === "TIME_LIMIT" || attempt.outcome === "INTERNAL_ERROR") {
    const build = attempt.outcome === "BUILD_ERROR";
    const time = attempt.outcome === "TIME_LIMIT";
    return (
      <Verdict
        tone="bad"
        mark={<span className="laba-stamp grid size-16 shrink-0 place-items-center rounded-full bg-surface text-bad shadow-xs"><TriangleAlert aria-hidden className="size-7" /></span>}
        title={build ? t("lab.project.result.buildTitle") : time ? t("lab.project.result.timeTitle") : t("lab.result.internalTitle")}
        sub={build ? (submit ? t("lab.project.result.buildSubSubmit") : t("lab.project.result.buildSubRun")) : time ? t("lab.project.result.timeSub", { s: view.timeLimitSec }) : t("lab.result.internalSub")}
        stages={<Stages stage="error" line={line} doneLabel={build ? t("lab.project.result.stageBuild") : time ? t("lab.project.result.stageTime") : t("lab.result.stageGrader")} />}
        actions={build && !submit ? (
          <>
            <Button variant="soft" size="sm" onClick={onOpenLog}><FileTerminal aria-hidden />{t("lab.project.result.openLog")}</Button>
            <Button variant="soft" size="sm" onClick={() => onAsk(attempt)}><Sparkles aria-hidden />{t("lab.result.askCozx")}</Button>
          </>
        ) : build ? (
          <Button variant="soft" size="sm" onClick={onRun} disabled={!canRun}><Play aria-hidden />{t("lab.toolbar.run")}</Button>
        ) : null}
      />
    );
  }

  if (submit) {
    const score = attempt.score ?? 0;
    const passed = Boolean(attempt.passed);
    const hidden = view.hiddenTestCount;
    return (
      <Verdict
        tone={passed ? "ok" : "neutral"}
        mark={
          <span className="relative shrink-0">
            <ScoreRing value={score} max={10} pass={view.passScore} tone={passed ? "ok" : "brand"} playKey={attempt.id} label={t("lab.result.scoreRing", { score: short(score) })} />
            {passed ? <StatusDot status="PASSED" className="laba-stamp absolute -right-1 -top-1 ring-2 ring-ok-subtle" style={{ "--d": "900ms" } as CSSProperties} /> : null}
          </span>
        }
        title={passed ? t("lab.result.passedTitle") : t("lab.result.failedTitle", { missing: short(Math.max(0, view.passScore - score)) })}
        sub={
          <>
            {passed ? t("lab.result.passedSub") : t("lab.result.failedSub")}
            <span className="mt-1 block font-semibold text-fg">{t("lab.project.result.submitCount", { passed: attempt.passedTests ?? 0, total: attempt.totalTests ?? 0, hidden })}</span>
          </>
        }
        stages={<Stages stage="done" line={line} />}
        actions={passed ? (
          onNext ? <Button variant="secondary" size="sm" onClick={onNext}>{t("lab.nav.next")}<ChevronRight aria-hidden /></Button> : null
        ) : (
          <>
            <Button variant="soft" size="sm" onClick={onRun} disabled={!canRun}><Play aria-hidden />{t("lab.toolbar.run")}</Button>
            <Button variant="soft" size="sm" onClick={() => onAsk(attempt)}><Sparkles aria-hidden />{t("lab.result.askCozx")}</Button>
          </>
        )}
      />
    );
  }

  const right = attempt.tests.filter((x) => x.status === "PASSED").length;
  const all = attempt.tests.length > 0 && right === attempt.tests.length;
  return (
    <Verdict
      tone="neutral"
      mark={<ScoreRing value={right} max={attempt.tests.length || samples} tone={all ? "ok" : "brand"} playKey={attempt.id} label={t("lab.result.samplesRing", { right, total: attempt.tests.length })} />}
      title={all ? t("lab.result.allRight", { count: attempt.tests.length }) : t("lab.result.someWrong", { count: attempt.tests.length - right })}
      sub={all ? t("lab.result.allRightSub") : t("lab.project.result.wrongSub")}
      stages={<Stages stage="done" line={line} />}
      actions={all ? null : <Button variant="soft" size="sm" onClick={() => onAsk(attempt)}><Sparkles aria-hidden />{t("lab.result.askCozx")}</Button>}
    />
  );
}

/** The two buttons and what each does, as one sentence with their keys. */
export function HowTo({ count }: { count: number }) {
  const { t } = useTranslation("player");
  return (
    <p className="m-0 text-sm text-fg-muted">
      <span className="whitespace-nowrap"><strong className="font-semibold text-fg">{t("lab.toolbar.run")}</strong> <Kbd>⌘'</Kbd></span> {t("lab.project.result.howRun", { count })}{" "}
      <span className="whitespace-nowrap"><strong className="font-semibold text-fg">{t("lab.toolbar.submit")}</strong> <Kbd>⌘↵</Kbd></span> {t("lab.project.result.howSubmit")}
    </p>
  );
}

function Idle({ view, history, now, onRun, canRun }: ResultHeadProps) {
  const { t } = useTranslation("player");
  const last = history[0];
  if (!last || last.score === null) {
    return (
      <div className="flex flex-col items-start gap-3 py-2">
        <span className="grid size-10 place-items-center rounded-md bg-brand-subtle text-brand"><SquareTerminal aria-hidden className="size-5" /></span>
        <h3 className="m-0 text-lg font-extrabold text-fg">{t("lab.result.neverRun")}</h3>
        <HowTo count={view.visibleTests.length} />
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
        title={<>{t("lab.result.lastSubmit")} · <Tooltip content={at.exact}><button type="button" className="rounded-xs font-semibold text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{at.rel}</button></Tooltip></>}
        sub={last.passed ? t("lab.result.lastPassed") : t("lab.result.lastFailed", { score: view.passScore })}
      />
      <HowTo count={view.visibleTests.length} />
    </div>
  );
}

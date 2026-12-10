import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Check, Clock, Gauge, History, Lightbulb, ListChecks, Lock, ScrollText, SquareFunction, Star, Target } from "lucide-react";
import type { LabAttemptSummary, LabView } from "@/shared/types/lab";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { LabMarkdown } from "./LabMarkdown";
import { ScoreMeter } from "./marks";
import { compareOf, score1, when } from "./format";
import { Signature } from "./values";

export type StatementTab = "statement" | "hints" | "history";

interface StatementPaneProps {
  view: LabView;
  history: LabAttemptSummary[];
  tab: StatementTab;
  onTab: (tab: StatementTab) => void;
  now: number;
  /** Opens the console on the sample cases. */
  onShowCases: () => void;
}

const count = "rounded-xs bg-soft px-1.5 text-xs font-semibold tabular-nums text-fg-muted";

/** The left pane: Đề bài · Gợi ý · Lần nộp. Each tab scrolls on its own. */
export function StatementPane({ view, history, tab, onTab, now, onShowCases }: StatementPaneProps) {
  const { t } = useTranslation("player");
  return (
    <Tabs value={tab} onValueChange={(v) => onTab(v as StatementTab)} className="flex h-full min-h-0 flex-col">
      <TabsList className="h-11 shrink-0 gap-4 px-4">
        <TabsTrigger value="statement" className="h-11"><ScrollText aria-hidden />{t("lab.tabs.statement")}</TabsTrigger>
        <TabsTrigger value="hints" className="h-11"><Lightbulb aria-hidden />{t("lab.tabs.hints")}<span className={count}>{view.hints.length}</span></TabsTrigger>
        <TabsTrigger value="history" className="h-11"><History aria-hidden />{t("lab.tabs.history")}<span className={count}>{history.length}</span></TabsTrigger>
      </TabsList>
      <TabsContent value="statement" className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4 scrollbar-thin">
        <Statement view={view} onShowCases={onShowCases} />
      </TabsContent>
      <TabsContent value="hints" className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4 scrollbar-thin">
        <Hints lessonId={view.lessonId} hints={view.hints} />
      </TabsContent>
      <TabsContent value="history" className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-3 scrollbar-thin">
        <HistoryList view={view} history={history} now={now} />
      </TabsContent>
    </Tabs>
  );
}

/** The statement, under icon-led facts about the lab. */
export function Statement({ view, onShowCases }: { view: LabView; onShowCases?: () => void }) {
  const { t } = useTranslation("player");
  const cmp = compareOf(t, view);
  return (
    <div className="flex flex-col gap-5">
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-sm text-fg-muted">
        <li className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.statement.minutes" values={{ n: view.estimatedMinutes }} components={{ b: <strong className="font-semibold text-fg" /> }} /></li>
        <li className="inline-flex items-center gap-1.5"><Target aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.statement.passFrom" values={{ score: view.passScore }} components={{ b: <strong className="font-semibold text-fg" /> }} /></li>
        <li className="inline-flex items-center gap-1.5"><Gauge aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.statement.limits" values={{ s: view.timeLimitMs / 1000, mb: view.memoryLimitMb }} components={{ b: <strong className="font-semibold text-fg" /> }} /></li>
        <li className="inline-flex items-center gap-1.5">
          <ListChecks aria-hidden className="size-4 text-fg-subtle" />
          {onShowCases ? (
            <button type="button" onClick={onShowCases} className="inline-flex min-h-6 items-center rounded-xs font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{t("lab.statement.samples", { count: view.visibleCases.length })}</button>
          ) : <strong className="font-semibold text-fg">{t("lab.statement.samples", { count: view.visibleCases.length })}</strong>}
          · {t("lab.statement.hidden", { count: view.hiddenCaseCount })}
        </li>
        {view.signature ? (
          <li className="flex w-full min-w-0 items-start gap-1.5">
            <SquareFunction aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
            <span className="min-w-0"><span className="sr-only">{t("lab.statement.fnToWrite")} </span><Signature sig={view.signature} className="break-words" /></span>
          </li>
        ) : null}
      </ul>
      {onShowCases && view.submissionsUsed === 0 ? <FirstSteps view={view} /> : null}
      <LabMarkdown text={view.statement} />
      <p className="m-0 flex gap-2 border-t border-line pt-4 text-sm text-fg-muted">
        <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span><strong className="font-semibold text-fg">{cmp.short}.</strong> {cmp.long}</span>
      </p>
    </div>
  );
}

/** First open: the loop in three steps, with the keys that drive it. */
function FirstSteps({ view }: { view: LabView }) {
  const { t } = useTranslation("player");
  const langs = { b: <strong className="font-semibold text-fg" />, code: <code className="font-code font-semibold" /> };
  const steps = [
    view.signature
      ? <Trans t={t} i18nKey="lab.firstSteps.writeFn" count={view.languages.length} values={{ name: view.signature.functionName }} components={langs} />
      : <Trans t={t} i18nKey="lab.firstSteps.write" count={view.languages.length} components={langs} />,
    <>{t("lab.toolbar.run")} <Kbd>⌘'</Kbd> {t("lab.firstSteps.run", { count: view.visibleCases.length })}</>,
    <>{t("lab.toolbar.submit")} <Kbd>⌘↵</Kbd> {t("lab.firstSteps.submit", { total: view.visibleCases.length + view.hiddenCaseCount, score: view.passScore })}</>,
  ];
  return (
    <ol aria-label={t("lab.firstSteps.label")} className="m-0 flex list-none flex-col gap-2 rounded-md bg-brand-subtle p-3.5">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-2.5 text-sm text-fg">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold tabular-nums text-on-brand">{i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function readShown(lessonId: string) {
  try { return Number(localStorage.getItem(`cinx.lab.hints.${lessonId}`) ?? 0) || 0; } catch { return 0; }
}

/** Hints opened one at a time; how many are open is remembered on this device. */
export function Hints({ lessonId, hints }: { lessonId: string; hints: string[] }) {
  const { t } = useTranslation("player");
  const [shown, setShown] = useState(() => readShown(lessonId));
  const reveal = () => {
    const next = Math.min(hints.length, shown + 1);
    setShown(next);
    try { localStorage.setItem(`cinx.lab.hints.${lessonId}`, String(next)); } catch { /* no storage */ }
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-fg-muted">{t("lab.hints.intro")}</p>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {hints.map((h, i) => {
          const open = i < shown;
          return (
            <li key={i} className={cn("flex gap-3 rounded-md px-3.5 py-3", open ? "bg-canvas" : "bg-soft/60")}>
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums", open ? "bg-brand text-on-brand" : "bg-surface text-fg-subtle shadow-xs")}>{i + 1}</span>
              {open ? (
                <p className="m-0 animate-fade-in text-sm leading-relaxed text-fg">{h}</p>
              ) : i === shown ? (
                <Button variant="soft" size="sm" onClick={reveal} className="-my-1">{i === 0 ? t("lab.hints.first") : t("lab.hints.next")}</Button>
              ) : (
                <span className="flex items-center gap-1.5 text-sm text-fg-subtle"><Lock aria-hidden className="size-3.5" />{t("lab.hints.after", { n: i })}</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Every submission, newest first, the best one marked. */
export function HistoryList({ view, history, now, compact }: { view: LabView; history: LabAttemptSummary[]; now: number; compact?: boolean }) {
  const { t } = useTranslation("player");
  if (!history.length) {
    return (
      <div className="flex flex-col items-start gap-2 px-2 py-3">
        <span className="grid size-10 place-items-center rounded-md bg-brand-subtle text-brand"><History aria-hidden className="size-5" /></span>
        <h3 className="m-0 text-base font-extrabold text-fg">{t("lab.history.emptyTitle")}</h3>
        <p className="m-0 text-sm text-fg-muted">{t("lab.history.emptyText", { total: view.visibleCases.length + view.hiddenCaseCount })}</p>
      </div>
    );
  }
  const best = Math.max(...history.map((h) => h.score ?? 0));
  const bestId = history.find((h) => (h.score ?? 0) === best)?.id;
  const label = (id: string) => view.languages.find((l) => l.runtimeId === id)?.label ?? id;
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
                <span className="truncate text-xs text-fg-subtle">{t("lab.history.line", { lang: label(h.runtimeId), passed: h.passedCases, total: h.totalCases })}</span>
              </span>
              {compact ? null : <ScoreMeter value={(h.passedCases / h.totalCases) * 100} pass={view.passScore * 10} tone={h.passed ? "ok" : "brand"} className="w-20" />}
              <span className={cn("w-12 text-right text-lg font-extrabold tabular-nums", h.passed ? "text-ok-strong" : "text-fg")}>{h.score !== null ? score1(h.score) : "–"}</span>
            </li>
          );
        })}
      </ol>
      <p className="m-0 px-3 pt-2 text-xs text-fg-subtle">
        {t("lab.history.note")}{view.maxSubmissions ? ` ${t("lab.history.left", { count: Math.max(0, view.maxSubmissions - view.submissionsUsed) })}` : ` ${t("lab.history.unlimited")}`}
      </p>
    </div>
  );
}

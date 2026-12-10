import { Trans, useTranslation } from "react-i18next";
import { Check, Clock, FolderTree, Gauge, History, Lightbulb, ListChecks, ScrollText, Star, Target } from "lucide-react";
import type { LabProjectAttemptSummary, LabProjectView } from "@/shared/types/lab-project";
import { Badge } from "@/shared/ui/Badge";
import { Kbd } from "@/shared/ui/Kbd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { LabMarkdown } from "../a/LabMarkdown";
import { ScoreMeter } from "../a/marks";
import { score1, when } from "../a/format";
import { Hints } from "../a/StatementPane";
import { baseName } from "./model";

export type ProjectStatementTab = "statement" | "hints" | "history";

const count = "rounded-xs bg-soft px-1.5 text-xs font-semibold tabular-nums text-fg-muted";

/** Icon-led facts about the lab, the three steps on a first visit, and the statement. */
export function StatementBody({ view }: { view: LabProjectView }) {
  const { t } = useTranslation("player");
  const editable = view.files.filter((f) => f.role === "EDITABLE");
  const bold = { b: <strong className="font-semibold text-fg" /> };
  const li = "inline-flex items-center gap-1.5";
  return (
    <div className="flex flex-col gap-5">
      <ul className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0 text-sm text-fg-muted">
        <li>
          <Tooltip content={t("lab.project.statement.stackTip", { libs: view.stack.libraries.join(", ") })}>
            <button type="button" className="inline-block rounded-sm bg-brand-subtle px-2 py-0.5 font-semibold text-brand outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{view.stack.label} <span className="font-medium text-fg-muted">· {view.stack.testFramework}</span></button>
          </Tooltip>
        </li>
        <li className={li}><Clock aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.statement.minutes" values={{ n: view.estimatedMinutes }} components={bold} /></li>
        <li className={li}><Target aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.statement.passFrom" values={{ score: view.passScore }} components={bold} /></li>
        <li className={li}><Gauge aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.project.statement.limits" values={{ s: view.timeLimitSec, mb: view.memoryLimitMb }} components={bold} /></li>
        <li className={li}><ListChecks aria-hidden className="size-4 text-fg-subtle" /><span><strong className="font-semibold text-fg">{t("lab.statement.samples", { count: view.visibleTests.length })}</strong> · {t("lab.statement.hidden", { count: view.hiddenTestCount })}</span></li>
        <li className={li}><FolderTree aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.project.statement.files" values={{ count: editable.length, max: view.ownFiles.maxCount }} components={bold} /></li>
      </ul>
      {view.submissionsUsed === 0 ? <FirstSteps view={view} first={editable[0]?.path ?? ""} /> : null}
      <LabMarkdown text={view.statement} />
      <p className="m-0 flex gap-2 border-t border-line pt-4 text-sm text-fg-muted">
        <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span>{t("lab.project.statement.testsFrom")}</span>
      </p>
    </div>
  );
}

function FirstSteps({ view, first }: { view: LabProjectView; first: string }) {
  const { t } = useTranslation("player");
  const steps = [
    <Trans key="e" t={t} i18nKey="lab.project.firstSteps.edit" values={{ file: baseName(first) }} components={{ b: <strong className="font-semibold text-fg" />, code: <code className="font-code font-semibold" /> }} />,
    <>{t("lab.toolbar.run")} <Kbd>⌘'</Kbd> {t("lab.project.firstSteps.run", { count: view.visibleTests.length })}</>,
    <>{t("lab.toolbar.submit")} <Kbd>⌘↵</Kbd> {t("lab.project.firstSteps.submit", { hidden: view.hiddenTestCount, score: view.passScore })}</>,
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

/** Every submission, newest first, the best one marked; counts are over every test, hidden included. */
export function ProjectHistory({ view, history, now, compact }: { view: LabProjectView; history: LabProjectAttemptSummary[]; now: number; compact?: boolean }) {
  const { t } = useTranslation("player");
  if (!history.length) {
    return (
      <div className="flex flex-col items-start gap-2 px-2 py-3">
        <span className="grid size-10 place-items-center rounded-md bg-brand-subtle text-brand"><History aria-hidden className="size-5" /></span>
        <h3 className="m-0 text-base font-extrabold text-fg">{t("lab.history.emptyTitle")}</h3>
        <p className="m-0 text-sm text-fg-muted">{t("lab.history.emptyText", { total: view.visibleTests.length + view.hiddenTestCount })}</p>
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
          const total = h.totalTests ?? 1;
          return (
            <li key={h.id} className={cn("grid items-center gap-x-3 gap-y-1 rounded-md px-3 py-2.5", compact ? "grid-cols-[auto_1fr_auto]" : "grid-cols-[auto_1fr_auto_auto]", h.id === bestId && "bg-canvas")}>
              <span className="text-sm font-semibold tabular-nums text-fg-subtle">#{history.length - i}</span>
              <span className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2">
                  <Tooltip content={at.exact}><button type="button" className="text-sm font-semibold text-fg outline-none focus-visible:underline">{at.rel}</button></Tooltip>
                  {h.id === bestId ? <Badge tone="pop" size="sm"><Star aria-hidden />{t("lab.history.best")}</Badge> : null}
                </span>
                <span className="truncate text-xs text-fg-subtle">{t("lab.project.history.line", { passed: h.passedTests ?? 0, total })}</span>
              </span>
              {compact ? null : <ScoreMeter value={((h.passedTests ?? 0) / total) * 100} pass={view.passScore * 10} tone={h.passed ? "ok" : "brand"} className="w-20" />}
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

interface TabsProps {
  view: LabProjectView;
  history: LabProjectAttemptSummary[];
  tab: ProjectStatementTab;
  onTab: (tab: ProjectStatementTab) => void;
  now: number;
}

/** The left pane of concept P1, as phase A's: Đề bài · Gợi ý · Lần nộp. */
export function StatementTabs({ view, history, tab, onTab, now }: TabsProps) {
  const { t } = useTranslation("player");
  return (
    <Tabs value={tab} onValueChange={(v) => onTab(v as ProjectStatementTab)} className="flex h-full min-h-0 flex-col">
      <TabsList className="h-11 shrink-0 gap-4 px-4">
        <TabsTrigger value="statement" className="h-11"><ScrollText aria-hidden />{t("lab.tabs.statement")}</TabsTrigger>
        <TabsTrigger value="hints" className="h-11"><Lightbulb aria-hidden />{t("lab.tabs.hints")}<span className={count}>{view.hints.length}</span></TabsTrigger>
        <TabsTrigger value="history" className="h-11"><History aria-hidden />{t("lab.tabs.history")}<span className={count}>{history.length}</span></TabsTrigger>
      </TabsList>
      <TabsContent value="statement" className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4 scrollbar-thin"><StatementBody view={view} /></TabsContent>
      <TabsContent value="hints" className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4 scrollbar-thin"><Hints lessonId={view.lessonId} hints={view.hints} /></TabsContent>
      <TabsContent value="history" className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-3 scrollbar-thin"><ProjectHistory view={view} history={history} now={now} /></TabsContent>
    </Tabs>
  );
}

import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { CircleCheck, Lock, Monitor, Target } from "lucide-react";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";
import type { LabAttemptSummary, LabView } from "@/shared/types/lab";
import { Badge } from "@/shared/ui/Badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { cn } from "@/shared/lib/utils";
import { ScoreMeter } from "./marks";
import { Hints, HistoryList, Statement } from "./StatementPane";
import { Eyebrow } from "./shared";
import { CaseTable } from "./values";
import { score1, when } from "./format";

interface PhoneLabProps {
  view: LabView;
  history: LabAttemptSummary[];
  lesson: JourneyLesson;
  chapterSize: number;
  now: number;
}

const count = "rounded-xs bg-soft px-1.5 text-xs font-semibold tabular-nums text-fg-muted";

/** Below `lg`: read the statement, see the score and the submissions; code is written on a wide screen. */
export function PhoneLab({ view, history, lesson, chapterSize, now }: PhoneLabProps) {
  const { t } = useTranslation("player");
  const [tab, setTab] = useState("statement");
  const last = history[0];
  const lastAt = last ? when(t, last.createdAt, now) : null;
  return (
    <div className="flex flex-col gap-4 pt-4">
      <header className="flex flex-col gap-1">
        <Eyebrow lesson={lesson} chapterSize={chapterSize} />
        <h1 className="m-0 text-2xl font-extrabold leading-tight tracking-tight text-fg">{lesson.title}</h1>
      </header>

      <div className="grid gap-3 md:grid-cols-2">
        <section aria-label={t("lab.phone.yourScore")} className={cn("flex flex-col gap-3 rounded-lg p-4 shadow-sm", view.passed ? "bg-ok-subtle" : "bg-surface")}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-fg">{view.bestScore === null ? t("lab.phone.noSubmit") : t("lab.phone.best")}</span>
            {view.passed ? <Badge tone="ok"><CircleCheck aria-hidden />{t("lab.phone.passed")}</Badge> : <span className="inline-flex items-center gap-1 text-sm font-semibold text-fg-muted"><Target aria-hidden className="size-4 text-brand" />{t("lab.phone.need", { score: view.passScore })}</span>}
          </div>
          {view.bestScore !== null ? (
            <div className="flex items-center gap-4">
              <span className="text-3xl font-extrabold tabular-nums tracking-tight text-fg">{score1(view.bestScore)}<span className="text-lg font-bold text-fg-subtle">/10</span></span>
              <ScoreMeter value={view.bestScore * 10} pass={view.passScore * 10} tone={view.passed ? "ok" : "brand"} className="flex-1" />
            </div>
          ) : null}
          <p className="m-0 text-sm text-fg-muted">
            {last && lastAt
              ? <Trans t={t} i18nKey="lab.phone.lastSubmit" values={{ when: lastAt.rel, passed: last.passedCases, total: last.totalCases }} components={{ b: <strong className="font-semibold text-fg" /> }} />
              : t("lab.phone.notSubmitted", { total: view.visibleCases.length + view.hiddenCaseCount, visible: view.visibleCases.length, hidden: view.hiddenCaseCount })}
          </p>
        </section>
        <aside className="flex items-start gap-3 rounded-lg bg-brand-subtle p-4">
          <Monitor aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
          <p className="m-0 text-sm leading-relaxed text-fg">
            <Trans t={t} i18nKey="lab.phone.wide" components={{ b: <strong className="font-semibold" /> }} />
          </p>
        </aside>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="rounded-lg bg-surface shadow-sm">
        <TabsList className="gap-4 px-4">
          <TabsTrigger value="statement">{t("lab.tabs.statement")}</TabsTrigger>
          <TabsTrigger value="cases">{t("lab.tabs.samples")}<span className={count}>{view.visibleCases.length}</span></TabsTrigger>
          <TabsTrigger value="hints">{t("lab.tabs.hints")}<span className={count}>{view.hints.length}</span></TabsTrigger>
          <TabsTrigger value="history">{t("lab.tabs.history")}<span className={count}>{history.length}</span></TabsTrigger>
        </TabsList>
        <TabsContent value="statement" className="px-4 pb-5"><Statement view={view} /></TabsContent>
        <TabsContent value="cases" className="flex flex-col gap-3 px-4 pb-5">
          {view.mode === "FUNCTION" && view.signature ? <CaseTable view={view} /> : view.visibleCases.map((c, i) => (
            <section key={c.id} aria-label={c.name ? t("lab.io.testNamed", { n: i + 1, name: c.name }) : t("lab.io.test", { n: i + 1 })} className="flex flex-col gap-2 rounded-md bg-canvas p-3">
              <h3 className="m-0 text-sm font-normal"><span className="font-bold text-fg">{t("lab.io.test", { n: i + 1 })}</span>{c.name ? <span className="text-fg-subtle"> · {c.name}</span> : null}</h3>
              <div className="grid grid-cols-2 gap-2">
                <Io title={t("lab.io.input")} text={c.input} />
                <Io title={t("lab.io.expected")} text={c.expected} />
              </div>
            </section>
          ))}
          <p className="m-0 flex items-center gap-2 text-sm text-fg-muted"><Lock aria-hidden className="size-4 shrink-0 text-fg-subtle" />{t("lab.phone.hiddenNote", { count: view.hiddenCaseCount })}</p>
        </TabsContent>
        <TabsContent value="hints" className="px-4 pb-5"><Hints lessonId={view.lessonId} hints={view.hints} /></TabsContent>
        <TabsContent value="history" className="px-1 pb-4"><HistoryList view={view} history={history} now={now} compact /></TabsContent>
      </Tabs>
    </div>
  );
}

function Io({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-semibold text-fg-subtle">{title}</span>
      <pre className="m-0 overflow-x-auto rounded-sm bg-surface px-3 py-2 font-code text-sm leading-relaxed text-fg shadow-xs">{text}</pre>
    </div>
  );
}

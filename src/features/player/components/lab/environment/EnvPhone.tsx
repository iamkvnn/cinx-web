import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { CircleCheck, Hourglass, Monitor, Target } from "lucide-react";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";
import type { LabEnvironmentAttemptSummary, LabEnvironmentView } from "@/shared/types/lab-environment";
import { Badge } from "@/shared/ui/Badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { cn } from "@/shared/lib/utils";
import { ScoreMeter } from "../a/marks";
import { Eyebrow } from "../a/shared";
import { score1, when } from "../a/format";
import { Brief, EnvHistory, HintsByTask } from "./Panels";
import { localeOf } from "@/shared/i18n";

interface Props {
  view: LabEnvironmentView;
  history: LabEnvironmentAttemptSummary[];
  lesson: JourneyLesson;
  chapterSize: number;
  now: number;
}

const count = "rounded-xs bg-soft px-1.5 text-xs font-semibold tabular-nums text-fg-muted";

/** Below `lg`: read the tasks, see the score and the submissions; the machine is used on a wide screen. */
export function EnvPhone({ view, history, lesson, chapterSize, now }: Props) {
  const { t } = useTranslation("player");
  const [tab, setTab] = useState("tasks");
  const last = history[0];
  const lastAt = last ? when(t, last.createdAt, now) : null;
  const hints = view.steps.reduce((n, s) => n + s.hints.length, 0);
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
              ? <Trans t={t} i18nKey="lab.env.phone.last" values={{ when: lastAt.rel, passed: last.passedSteps, total: last.totalSteps }} components={{ b: <strong className="font-semibold text-fg" /> }} />
              : t("lab.env.phone.notSubmitted", { count: view.steps.length })}
          </p>
          {view.minutesLeftThisMonth !== null ? <p className="m-0 flex items-center gap-1.5 text-sm text-fg-muted"><Hourglass aria-hidden className="size-4 text-fg-subtle" /><Trans t={t} i18nKey="lab.env.bar.minutes" values={{ n: view.minutesLeftThisMonth.toLocaleString(localeOf()) }} components={{ b: <strong className="font-semibold text-fg" /> }} /></p> : null}
        </section>
        <aside className="flex items-start gap-3 rounded-lg bg-brand-subtle p-4">
          <Monitor aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
          <p className="m-0 text-sm leading-relaxed text-fg"><Trans t={t} i18nKey="lab.env.phone.wide" components={{ b: <strong className="font-semibold" /> }} /></p>
        </aside>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="rounded-lg bg-surface shadow-sm">
        <TabsList className="gap-4 px-4">
          <TabsTrigger value="tasks">{t("lab.env.rail.tasks")}<span className={count}>{view.steps.length}</span></TabsTrigger>
          <TabsTrigger value="hints">{t("lab.env.rail.hints")}<span className={count}>{hints}</span></TabsTrigger>
          <TabsTrigger value="history">{t("lab.env.rail.history")}<span className={count}>{history.length}</span></TabsTrigger>
        </TabsList>
        <TabsContent tabIndex={-1} value="tasks" className="px-4 pb-5"><Brief view={view} attempt={null} /></TabsContent>
        <TabsContent tabIndex={-1} value="hints" className="px-4 pb-5"><HintsByTask view={view} /></TabsContent>
        <TabsContent tabIndex={-1} value="history" className="px-1 pb-4"><EnvHistory view={view} history={history} now={now} compact /></TabsContent>
      </Tabs>
    </div>
  );
}

import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { CircleCheck, FlaskConical, Lock, Monitor, Target } from "lucide-react";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";
import type { LabProjectAttemptSummary, LabProjectView } from "@/shared/types/lab-project";
import { Badge } from "@/shared/ui/Badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { cn } from "@/shared/lib/utils";
import { Hints } from "../a/StatementPane";
import { ScoreMeter } from "../a/marks";
import { Eyebrow } from "../a/shared";
import { score1, when } from "../a/format";
import { ProjectHistory, StatementBody } from "./ProjectStatement";
import { FileIcon } from "./FileIcon";
import { groupTests, type ProjectFile } from "./model";

interface Props {
  view: LabProjectView;
  history: LabProjectAttemptSummary[];
  lesson: JourneyLesson;
  chapterSize: number;
  now: number;
}

const count = "rounded-xs bg-soft px-1.5 text-xs font-semibold tabular-nums text-fg-muted";

/** Below `lg`: read the statement, see the score, the sample tests and the submissions; the project is edited on a wide screen. */
export function ProjectPhone({ view, history, lesson, chapterSize, now }: Props) {
  const { t } = useTranslation("player");
  const [tab, setTab] = useState("statement");
  const last = history[0];
  const lastAt = last ? when(t, last.createdAt, now) : null;
  const groups = groupTests(view.visibleTests, undefined);
  // the lab's files, then the ones the learner made (read-only here)
  const files: ProjectFile[] = [
    ...view.files.map((f) => ({ path: f.path, role: f.role, own: false })),
    ...Object.keys(view.workspace).filter((p) => !view.files.some((f) => f.path === p)).sort((a, b) => a.localeCompare(b)).map((p): ProjectFile => ({ path: p, role: "EDITABLE", own: true })),
  ];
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
              ? <Trans t={t} i18nKey="lab.phone.lastSubmit" values={{ when: lastAt.rel, passed: last.passedTests ?? 0, total: last.totalTests ?? 0 }} components={{ b: <strong className="font-semibold text-fg" /> }} />
              : t("lab.project.phone.notSubmitted", { total: view.visibleTests.length + view.hiddenTestCount, visible: view.visibleTests.length, hidden: view.hiddenTestCount })}
          </p>
        </section>
        <aside className="flex items-start gap-3 rounded-lg bg-brand-subtle p-4">
          <Monitor aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
          <p className="m-0 text-sm leading-relaxed text-fg"><Trans t={t} i18nKey="lab.phone.wide" components={{ b: <strong className="font-semibold" /> }} /></p>
        </aside>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="rounded-lg bg-surface shadow-sm">
        <TabsList className="gap-4 px-4">
          <TabsTrigger value="statement">{t("lab.tabs.statement")}</TabsTrigger>
          <TabsTrigger value="files">{t("lab.project.phone.files")}<span className={count}>{files.length}</span></TabsTrigger>
          <TabsTrigger value="hints">{t("lab.tabs.hints")}<span className={count}>{view.hints.length}</span></TabsTrigger>
          <TabsTrigger value="history">{t("lab.tabs.history")}<span className={count}>{history.length}</span></TabsTrigger>
        </TabsList>
        <TabsContent tabIndex={-1} value="statement" className="px-4 pb-5"><StatementBody view={view} /></TabsContent>
        <TabsContent tabIndex={-1} value="files" className="px-4 pb-5">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {files.map((f) => (
              <li key={f.path} className="flex min-h-9 items-center gap-2.5 rounded-md bg-canvas px-3 py-1.5">
                <FileIcon file={f} />
                <span className="min-w-0 flex-1 break-all font-code text-sm text-fg">{f.path}</span>
                <span className="shrink-0 text-xs text-fg-subtle">{t(`lab.project.explorer.role.${f.own ? "OWN" : f.role}`)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-3">
          {groups.map((g) => (
            <section key={g.file} aria-label={g.file} className="flex flex-col gap-2 rounded-md bg-canvas p-3">
              <h3 className="m-0 flex items-center gap-2 font-code text-sm font-medium text-fg"><FlaskConical aria-hidden className="size-4 shrink-0 text-ai" /><span className="min-w-0 truncate">{g.file}</span></h3>
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {g.rows.map((r) => <li key={r.id} className="text-sm text-fg">{r.name}</li>)}
              </ul>
            </section>
          ))}
          <p className="m-0 flex items-center gap-2 text-sm text-fg-muted"><Lock aria-hidden className="size-4 shrink-0 text-fg-subtle" />{t("lab.phone.hiddenNote", { count: view.hiddenTestCount })}</p>
                  </div>
        </TabsContent>
        <TabsContent tabIndex={-1} value="hints" className="px-4 pb-5"><Hints lessonId={view.lessonId} hints={view.hints} /></TabsContent>
        <TabsContent tabIndex={-1} value="history" className="px-1 pb-4"><ProjectHistory view={view} history={history} now={now} compact /></TabsContent>
      </Tabs>
    </div>
  );
}

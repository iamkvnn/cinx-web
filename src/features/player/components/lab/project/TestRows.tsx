import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { FlaskConical, Lock } from "lucide-react";
import type { LabProjectAttempt, LabProjectView } from "@/shared/types/lab-project";
import { cn } from "@/shared/lib/utils";
import { ms } from "../a/format";
import { StatusDot } from "../a/marks";
import { dotOf, groupTests, isSettled, type TestGroup, type TestRow } from "./model";

interface TestRowsProps {
  view: LabProjectView;
  attempt: LabProjectAttempt | null;
  /** The result is not in yet: rows wait. */
  live: boolean;
  onOpenFile: (path: string) => void;
}

/**
 * The visible tests grouped by test file, each file with its pass count; a click opens the file. A run shows the failure
 * message under the test; a submission shows status only, as the server sends nothing else.
 */
export function TestRows({ view, attempt, live, onOpenFile }: TestRowsProps) {
  const { t } = useTranslation("player");
  const settled = Boolean(attempt) && isSettled(attempt) && !live;
  const groups = groupTests(view.visibleTests, settled ? attempt!.tests : undefined);
  const submit = attempt?.purpose === "SUBMIT";
  const total = view.visibleTests.length;
  const starts = groups.map((_, i) => groups.slice(0, i).reduce((n, g) => n + g.rows.length, 0));
  return (
    <div className="flex flex-col gap-3">
      {groups.map((g, i) => (
        <Group key={g.file} group={g} waiting={!settled} running={live || (Boolean(attempt) && !isSettled(attempt))} onOpenFile={onOpenFile} start={starts[i]} />
      ))}
      <p className="m-0 flex items-start gap-2 px-1 text-sm text-fg-muted">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span>{submit ? t("lab.result.hiddenSubmit", { count: view.hiddenTestCount }) : t("lab.result.hiddenRun", { count: view.hiddenTestCount })}{submit && settled && total ? ` ${t("lab.project.result.submitNote")}` : ""}</span>
      </p>
    </div>
  );
}

function Group({ group, waiting, running, onOpenFile, start }: { group: TestGroup; waiting: boolean; running: boolean; onOpenFile: (path: string) => void; start: number }) {
  const { t } = useTranslation("player");
  const good = group.settled && group.failed === 0;
  return (
    <section aria-label={group.file} className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={() => onOpenFile(group.file)}
        title={t("lab.project.result.openTest", { file: group.file })}
        className="group flex min-h-8 items-center gap-2 rounded-sm px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        <FlaskConical aria-hidden className="size-4 shrink-0 text-ai" />
        <span className="min-w-0 flex-1 truncate font-code text-sm font-medium text-fg group-hover:underline">{group.file}</span>
        <span aria-hidden className="flex shrink-0 items-center gap-1">
          {group.rows.map((r, i) => (
            <span key={r.id} className={cn("size-2 rounded-full", r.status === null || waiting ? "border border-dashed border-fg-subtle" : r.status === "PASSED" ? "lpx-dot bg-pop" : "lpx-dot bg-bad")} style={{ "--d": `${200 + (start + i) * 80}ms` } as CSSProperties} />
          ))}
        </span>
        <span className={cn("shrink-0 rounded-xs px-1.5 text-xs font-bold tabular-nums", group.settled ? (good ? "bg-ok-subtle text-ok-strong" : "bg-bad-subtle text-bad-strong") : "bg-soft text-fg-muted")}>
          {group.settled ? t("lab.project.result.ofFile", { passed: group.passed, total: group.rows.length }) : `–/${group.rows.length}`}
        </span>
      </button>
      <ul className="m-0 flex list-none flex-col gap-1 rounded-lg bg-canvas p-1">
        {[...group.rows].sort((a, b) => Number(b.status !== null && b.status !== "PASSED") - Number(a.status !== null && a.status !== "PASSED")).map((r, j) => <Row key={r.id} row={r} file={group.file} waiting={waiting} running={running} delay={200 + (start + j) * 80} onOpenFile={onOpenFile} />)}
      </ul>
    </section>
  );
}

function Row({ row, file, waiting, running, delay, onOpenFile }: { row: TestRow; file: string; waiting: boolean; running: boolean; delay: number; onOpenFile: (path: string) => void }) {
  const { t } = useTranslation("player");
  const ok = row.status === "PASSED";
  const bad = row.status !== null && !ok;
  return (
    <li className={cn("laba-rise rounded-md", bad && "bg-surface shadow-xs")} style={{ "--d": `${delay}ms` } as CSSProperties}>
      <button
        type="button"
        onClick={() => onOpenFile(file)}
        title={t("lab.project.result.openTest", { file })}
        className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-1.5 text-left outline-none transition-colors duration-fast ease-standard hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        <StatusDot status={waiting ? "pending" : dotOf(row.status)} className={waiting ? undefined : "laba-settle"} style={waiting ? undefined : ({ "--d": `${delay}ms` } as CSSProperties)} />
        <span className="min-w-0 flex-1 text-sm text-fg">{row.name}</span>
        <span className={cn("whitespace-nowrap text-sm font-semibold", bad ? "text-bad-strong" : ok ? "text-fg-muted" : "text-fg-subtle")}>
          {waiting ? (running ? t("lab.project.result.grading") : t("lab.project.result.pending")) : row.status ? t(`lab.project.status.${row.status}`) : ""}
        </span>
        <span className="w-14 text-right text-sm tabular-nums text-fg-subtle max-xl:hidden">{row.timeMs !== null && !waiting ? ms(row.timeMs) : ""}</span>
      </button>
      {bad && row.message ? <pre className="m-0 mx-3 mb-3 whitespace-break-spaces break-all rounded-sm bg-bad-subtle px-3 py-2 font-code text-sm leading-relaxed text-bad-strong ring-1 ring-inset ring-bad/30 scrollbar-thin">{row.message}</pre> : null}
    </li>
  );
}

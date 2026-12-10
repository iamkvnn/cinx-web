import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { LabAttemptPurpose } from "@/shared/types/lab";
import type { LabProjectView } from "@/shared/types/lab-project";
import { nextMonth } from "../a/format";
import type { FileScore } from "./Explorer";
import { blamedFiles, groupTests, isSettled } from "./model";
import type { ProjectSession } from "./use-lab-project";

/** Run and Submit for both concepts: what is pending, why they are off, and the keys ⌘' and ⌘↵. */
export function useStart(view: LabProjectView, session: ProjectSession, now: number, onStarted?: () => void) {
  const { t } = useTranslation("player");
  const { attempt, busy, starting, problem, run, submit } = session;
  const [pending, setPending] = useState<LabAttemptPurpose | null>(null);
  const outOfRuns = view.runsLeftThisMonth === 0 || problem === "QUOTA";
  const blocked = outOfRuns ? t("lab.workspace.blocked", { date: nextMonth(now) }) : null;

  const start = useCallback((purpose: LabAttemptPurpose) => {
    if (busy || starting || outOfRuns) return;
    setPending(purpose);
    onStarted?.();
    if (purpose === "SUBMIT") submit();
    else run();
  }, [busy, starting, outOfRuns, submit, run, onStarted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); start("SUBMIT"); }
      else if (e.key === "'") { e.preventDefault(); e.stopPropagation(); start("RUN"); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [start]);

  const live = starting || (Boolean(attempt) && !isSettled(attempt));
  const running: LabAttemptPurpose | null = starting ? pending : busy ? attempt?.purpose ?? null : null;
  return { start, outOfRuns, blocked, running, pending: starting ? pending : null, live, busy: busy || starting };
}

/** Each test file's pass count in the last result; none while a run is in flight or when nothing was run. */
export function useFileScores(view: LabProjectView, session: ProjectSession, live: boolean) {
  const { attempt } = session;
  return useMemo(() => {
    const map = new Map<string, FileScore>();
    if (live || !attempt || !isSettled(attempt) || !attempt.tests.length) return map;
    for (const g of groupTests(view.visibleTests, attempt.tests)) map.set(g.file, { passed: g.passed, total: g.rows.length, settled: g.settled });
    return map;
  }, [view.visibleTests, attempt, live]);
}

/** Files the last build log points at. */
export function useBlamed(session: ProjectSession) {
  const { attempt } = session;
  return useMemo(() => (attempt && isSettled(attempt) ? blamedFiles(attempt.buildLog) : []), [attempt]);
}

import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { RunKind, LabEnvSession } from "./use-lab-env-studio";
import type { WorkspaceState } from "./use-workspace-state";

/** The three runs of the action row, with the selected task they are about; the label heads each run's output in the terminal. */
export function useRuns(s: LabEnvSession, ws: WorkspaceState) {
  const { t } = useTranslation("studio");
  const steps = s.content!.steps;
  const sel = ws.sel;
  const at = sel.kind === "task" ? steps.findIndex((x) => x.id === sel.id) : -1;
  const step = at >= 0 ? steps[at] : null;
  const { run, running, state } = s.machine;

  const go = useCallback(async (kind: RunKind) => {
    if (running !== null || state !== "ready" || (kind !== "SETUP" && !step)) return;
    const label = kind === "SETUP" ? t("editor.labEnv.machine.header.SETUP") : t(`editor.labEnv.machine.header.${kind}`, { n: at + 1, title: step!.title });
    await run(kind, kind === "SETUP" ? null : step!.id, label);
  }, [running, state, step, at, run, t]);

  return { step, at, go };
}

export type Runs = ReturnType<typeof useRuns>;

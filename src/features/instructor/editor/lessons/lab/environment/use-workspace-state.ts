import { useCallback, useState } from "react";
import type { Issue, ScriptKind, Sel, Target } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import { useTaskOps } from "./use-task-ops";
import { useLandOnce } from "../../../lib/use-land-once";

export type Tab = "statement" | "settings" | "machine" | "files" | "tasks";

/**
 * The state both concepts' workspaces share: which tab, which item of the list and which script tab are open, the task
 * being renamed, and `jump`, which every "go and fix it" link (issues, matrix rows, summary lines) goes through.
 */
export function useWorkspaceState(s: LabEnvSession, issues: Issue[], initial: Target | null, wide: boolean) {
  const first = (): Sel => {
    const at = issues.find((i) => i.target?.kind === "task" || i.target?.kind === "setup")?.target;
    if (at?.kind === "task" && s.content?.steps.some((x) => x.id === at.id)) return { kind: "task", id: at.id };
    const one = s.content?.steps[0];
    return one ? { kind: "task", id: one.id } : { kind: "setup" };
  };
  const [tab, setTab] = useState<Tab>("machine");
  const [sel, setSel] = useState<Sel>(first);
  const [script, setScript] = useState<ScriptKind>("check");
  const [renaming, setRenaming] = useState<string | null>(null);

  const select = useCallback((id: string | null) => setSel(id ? { kind: "task", id } : { kind: "setup" }), []);
  const ops = useTaskOps(s, select);

  const jump = useCallback((tg: Target) => {
    if (tg.kind === "statement" || tg.kind === "settings") {
      // phase E splits the settings into their own tab
      setTab(tg.kind === "settings" ? "machine" : "statement");
      requestAnimationFrame(() => {
        if (tg.kind === "statement") document.getElementById("se-statement-text")?.focus();
        else {
          document.getElementById("se-profile")?.scrollIntoView({ block: "nearest" });
          document.querySelector<HTMLElement>("#se-profile [role=radio][aria-checked=true]")?.focus({ preventScroll: true });
        }
      });
      return;
    }
    setTab(tg.kind !== "setup" ? "tasks" : "machine");
    if (tg.kind === "setup") {
      setSel({ kind: "setup" });
      // the machine tab may already be open, so the section itself has to come into view
      requestAnimationFrame(() => document.querySelector(`[data-section="${tg.section ?? "profile"}"]`)?.scrollIntoView({ block: "nearest" }));
      return;
    }
    setSel({ kind: "task", id: tg.id });
    if (tg.script) setScript(tg.script);
  }, []);

  useLandOnce(initial, wide, jump);

  // a task that is gone (a delete) hands the selection to the first one left, else to the setup script
  const steps = s.content?.steps ?? [];
  if (sel.kind === "task" && !steps.some((x) => x.id === sel.id)) setSel(steps[0] ? { kind: "task", id: steps[0].id } : { kind: "setup" });

  return { tab, setTab, sel, setSel, script, setScript, renaming, setRenaming, select, ops, jump };
}

export type WorkspaceState = ReturnType<typeof useWorkspaceState>;

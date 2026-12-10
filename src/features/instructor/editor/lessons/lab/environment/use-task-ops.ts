import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { LabDraftStep } from "@/shared/types/lab-environment";
import { MAX_TASKS, freshTitle, moved, newTask, uid } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

const NONE: LabDraftStep[] = [];

export interface TaskOps {
  add: () => string | null;
  update: (id: string, patch: Partial<LabDraftStep>) => void;
  duplicate: (id: string) => string | null;
  move: (id: string, to: number) => void;
  remove: (id: string) => void;
}

/** What the list, the menus and the keys do to the tasks: every one goes through `s.edit`, so it autosaves like a typed character. */
export function useTaskOps(s: LabEnvSession, onSelect: (id: string | null) => void): TaskOps {
  const { t } = useTranslation("studio");
  const { edit, toasts, locked } = s;
  const steps = s.content?.steps ?? NONE;

  const add = useCallback(() => {
    if (locked || steps.length >= MAX_TASKS) return null;
    const task = newTask(freshTitle(steps, t("editor.labEnv.task.newTitle")));
    edit((d) => ({ ...d, steps: [...d.steps, task] }));
    onSelect(task.id);
    return task.id;
  }, [edit, locked, steps, onSelect, t]);

  const update = useCallback((id: string, patch: Partial<LabDraftStep>) => edit((d) => ({ ...d, steps: d.steps.map((x) => (x.id === id ? { ...x, ...patch } : x)) })), [edit]);

  const duplicate = useCallback((id: string) => {
    const src = steps.find((x) => x.id === id);
    if (locked || !src || steps.length >= MAX_TASKS) return null;
    const copy = { ...src, id: uid(), title: freshTitle(steps, t("editor.labEnv.task.copyOf", { title: src.title })) };
    edit((d) => ({ ...d, steps: d.steps.flatMap((x) => (x.id === id ? [x, copy] : [x])) }));
    onSelect(copy.id);
    return copy.id;
  }, [edit, locked, steps, onSelect, t]);

  const move = useCallback((id: string, to: number) => edit((d) => ({ ...d, steps: moved(d.steps, d.steps.findIndex((x) => x.id === id), to) })), [edit]);

  const remove = useCallback((id: string) => {
    const at = steps.findIndex((x) => x.id === id);
    if (locked || at < 0) return;
    const gone = steps[at];
    edit((d) => ({ ...d, steps: d.steps.filter((x) => x.id !== id) }));
    onSelect(steps[at + 1]?.id ?? steps[at - 1]?.id ?? null);
    toasts.push({ text: t("editor.labEnv.task.deleted", { title: gone.title }), tone: "info", action: { label: t("editor.lab.common.undo"), onClick: () => { edit((d) => ({ ...d, steps: [...d.steps.slice(0, at), gone, ...d.steps.slice(at)] })); onSelect(gone.id); } } });
  }, [edit, locked, steps, onSelect, toasts, t]);

  return { add, update, duplicate, move, remove };
}

import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, CopyPlus, Ellipsis, Trash, PencilLine } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { IconButton } from "../../../ui/Tip";
import { Glyph, TaskDot } from "./Chip";
import { RunChip } from "./RunChip";
import { MAX_TASKS, resultOf, seconds, setupState, shownCheck } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import type { TaskOps } from "./use-task-ops";

/**
 * The line under a task's title: the last check's verdict for it (Trước ✕ · Giải ✓ · Sau ✓), what the learner would be
 * told on the fresh machine, and, with the test machine open, the chip of the last run.
 */
export function ResultStrip({ s, id, withRun }: { s: LabEnvSession; id: string; withRun?: boolean }) {
  const { t } = useTranslation("studio");
  const r = resultOf(s, id);
  const state = r?.state ?? "none";
  const text = shownCheck(s) ? t(`editor.labEnv.state.${state}`) : t(s.checkState === "stale" ? "editor.labEnv.state.stale" : "editor.labEnv.state.none");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 pl-9.5 text-xs text-fg-muted">
      <span className="inline-flex items-center gap-1.5 font-medium"><TaskDot state={state} label={text} />{text}</span>
      {r ? (
        <span className="inline-flex items-center gap-1.5">
          {t("editor.labEnv.matrix.before")}<Glyph actual={r.before} required={false} label={t("editor.labEnv.matrix.cell.before", { context: String(r.before) })} />
          · {t("editor.labEnv.matrix.solve")}<Glyph actual={r.solveOk} required label={t("editor.labEnv.matrix.cell.solve", { context: String(r.solveOk) })} />
          · {t("editor.labEnv.matrix.after")}<Glyph actual={r.after} required label={t("editor.labEnv.matrix.cell.after", { context: String(r.after) })} />
        </span>
      ) : null}
      {withRun ? <RunChip s={s} id={id} /> : null}
      {r?.beforeMessage ? <span className="min-w-0 basis-full truncate text-fg-subtle sm:basis-auto sm:flex-1">{t("editor.labEnv.matrix.learnerSees", { message: r.beforeMessage })}</span> : null}
    </div>
  );
}

/** The ⋯ menu of the selected task, for those who do not right-click. */
export function TaskMenu({ s, id, index, count, ops, onRename }: { s: LabEnvSession; id: string; index: number; count: number; ops: TaskOps; onRename: () => void }) {
  const { t } = useTranslation("studio");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={t("editor.labEnv.menu.more")} icon={Ellipsis} disabled={s.locked} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-float w-48">
        <DropdownMenuItem onSelect={onRename}><PencilLine aria-hidden />{t("editor.labEnv.menu.rename")}</DropdownMenuItem>
        <DropdownMenuItem disabled={count >= MAX_TASKS} onSelect={() => ops.duplicate(id)}><CopyPlus aria-hidden />{t("editor.labEnv.menu.duplicate")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={index === 0} onSelect={() => ops.move(id, index - 1)}><ArrowUp aria-hidden />{t("editor.labEnv.menu.up")}</DropdownMenuItem>
        <DropdownMenuItem disabled={index === count - 1} onSelect={() => ops.move(id, index + 1)}><ArrowDown aria-hidden />{t("editor.labEnv.menu.down")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => ops.remove(id)} className="text-bad-strong"><Trash aria-hidden />{t("editor.labEnv.menu.delete")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The setup's line: whether it ran on the check's machine, and how long it took. */
export function SetupStrip({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const state = setupState(s);
  const v = shownCheck(s);
  const text = t(`editor.labEnv.matrix.setup.${state}`, { count: v?.setup ? Number(seconds(v.setup.timeMs)) : 0 });
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 pl-9.5 text-xs text-fg-muted">
      <span className="inline-flex items-center gap-1.5 font-medium"><TaskDot state={state} label={text} />{text}</span>
    </div>
  );
}

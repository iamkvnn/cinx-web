import { focusOnMount } from "../../../lib/focus-on-mount";
import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, CopyPlus, GripVertical, ListChecks, PencilLine, Plus, Server, Trash } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuTrigger } from "@/shared/ui/ContextMenu";
import { btn } from "../../../../ui/classes";
import { Kbd } from "../../../ui/Kbd";
import { Tip } from "../../../ui/Tip";
import { Glyph, TaskDot } from "./Chip";
import { RunChip } from "./RunChip";
import { MAX_TASKS, recipeLine, recipeOf, resultOf, setupState, type Sel } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import type { TaskOps } from "./use-task-ops";

const ROW = "group relative flex w-full cursor-pointer items-center gap-2 rounded-sm text-left text-sm outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/50";

function NameField({ initial, label, onCommit, onCancel }: { initial: string; label: string; onCommit: (v: string) => void; onCancel: () => void }) {
  const done = useRef(false);
  const finish = (v: string | null) => { if (done.current) return; done.current = true; if (v === null) onCancel(); else onCommit(v); };
  return (
    <input
      ref={focusOnMount}
      data-esc-local
      aria-label={label}
      defaultValue={initial}
      maxLength={120}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => finish(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); finish(e.currentTarget.value); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(null); }
      }}
      className="h-7 min-w-0 flex-1 rounded-sm bg-surface px-2 text-sm font-medium text-fg outline-none ring-2 ring-brand/60"
    />
  );
}

interface Props {
  s: LabEnvSession;
  sel: Sel;
  onSel: (s: Sel) => void;
  ops: TaskOps;
  renaming: string | null;
  onRename: (id: string | null) => void;
  /** a second line per task (Trước ✕ · Sau ✓) and the chip of the last run in the test machine */
  rich?: boolean;
  className?: string;
  /** Without its own heading: the panel around it names it (phase E). */
  bare?: boolean;
  /** Only the tasks, without the setup row (phase E, where the machine has its own tab). */
  tasksOnly?: boolean;
}

/**
 * The left list: "Chuẩn bị máy" pinned on top, then the tasks. Click or ↑ ↓ to select, ⌥↑ ⌥↓ or drag to reorder, F2 to
 * rename, Del to delete; the right-click menu does the same. The dot is the last check's verdict for the item.
 */
export function TaskList({ s, sel, onSel, ops, renaming, onRename, rich, bare, tasksOnly, className }: Props) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const steps = c.steps;
  const refs = useRef(new Map<string, HTMLElement>());
  const [drag, setDrag] = useState<{ id: string; over: { id: string; after: boolean } | null } | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const keyOf = (x: Sel) => (x.kind === "setup" ? "setup" : x.id);
  const order = ["setup", ...steps.map((x) => x.id)];
  const selected = keyOf(sel);
  const pick = (key: string) => { onSel(key === "setup" ? { kind: "setup" } : { kind: "task", id: key }); };
  const focusLater = (key: string) => requestAnimationFrame(() => refs.current.get(key)?.focus());
  const full = steps.length >= MAX_TASKS;

  const keys = (e: KeyboardEvent, key: string) => {
    if (e.target instanceof HTMLInputElement) return;
    const at = order.indexOf(key);
    const taskAt = at - 1;
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && key !== "setup" && !s.locked) {
      e.preventDefault();
      ops.move(key, taskAt + (e.key === "ArrowUp" ? -1 : 1));
      focusLater(key);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const to = e.key === "Home" ? 0 : e.key === "End" ? order.length - 1 : Math.min(order.length - 1, Math.max(0, at + (e.key === "ArrowUp" ? -1 : 1)));
      pick(order[to]);
      focusLater(order[to]);
    } else if (e.key === "F2" && key !== "setup" && !s.locked) {
      e.preventDefault();
      onRename(key);
    } else if ((e.key === "Delete" || e.key === "Backspace") && key !== "setup" && !s.locked) {
      e.preventDefault();
      ops.remove(key);
    } else if (e.key === "Enter" && key !== "setup") {
      e.preventDefault();
      document.getElementById(`se-title-${key}`)?.focus();
    }
  };

  const over = (e: DragEvent, id: string) => {
    if (!drag || drag.id === id) return;
    e.preventDefault();
    const box = e.currentTarget.getBoundingClientRect();
    const after = e.clientY > box.top + box.height / 2;
    if (drag.over?.id !== id || drag.over.after !== after) setDrag({ ...drag, over: { id, after } });
  };
  const drop = () => {
    if (drag?.over) {
      const from = steps.findIndex((x) => x.id === drag.id);
      let to = steps.findIndex((x) => x.id === drag.over!.id) + (drag.over.after ? 1 : 0);
      if (from < to) to -= 1;
      ops.move(drag.id, to);
    }
    setDrag(null);
  };

  const dot = (state: Parameters<typeof TaskDot>[0]["state"]) => <TaskDot state={state} label={t(`editor.labEnv.state.${state}`)} />;

  return (
    <section aria-label={t("editor.labEnv.list.title")} className={cn("flex min-h-0 flex-col border-line", className)}>
      {bare ? null : (
        <div className="flex h-10 shrink-0 items-center justify-between pl-4 pr-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-subtle [&_svg]:size-3.5"><ListChecks aria-hidden />{t("editor.labEnv.list.title")}</span>
        </div>
      )}
      <div role="listbox" aria-label={t("editor.labEnv.list.title")} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-1 scrollbar-thin">
        {tasksOnly ? null : (
          <>
        <div
          role="option"
          aria-selected={selected === "setup"}
          tabIndex={selected === "setup" ? 0 : -1}
          ref={(el) => { if (el) refs.current.set("setup", el); }}
          onClick={() => pick("setup")}
          onKeyDown={(e) => keys(e, "setup")}
          className={cn(ROW, "min-h-11 px-2 py-1.5", selected === "setup" ? "bg-brand-subtle font-semibold text-fg" : "text-fg-muted hover:bg-soft hover:text-fg")}
        >
          <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-sm bg-ink text-white [&_svg]:size-3.5"><Server /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{t("editor.labEnv.list.setup")}</span>
            <span className="block truncate text-xs font-normal text-fg-subtle">{c.profile === "ROOT" ? t("editor.labEnv.list.setupNote") : recipeLine(t, recipeOf(c)) || t("editor.labEnv.list.recipeNone")}</span>
          </span>
          {dot(setupState(s))}
        </div>

        <div role="presentation" className="mx-2 mb-1 mt-3 flex items-center gap-2 text-xs font-semibold text-fg-subtle">
          {t("editor.labEnv.list.tasks", { count: steps.length })}<span aria-hidden className="h-px flex-1 bg-line" />
        </div>

          </>
        )}
        {steps.length === 0 ? <p className="m-0 px-2 py-3 text-sm text-fg-subtle">{t("editor.labEnv.list.empty")}</p> : null}
        {steps.map((x, i) => {
          const r = resultOf(s, x.id);
          const on = selected === x.id;
          const dropAt = drag?.over?.id === x.id ? (drag.over.after ? "se-drop-after" : "se-drop-before") : "";
          const edit = renaming === x.id;
          return (
            <ContextMenu key={x.id} onOpenChange={(o) => { if (!o) setTarget(null); }}>
              <ContextMenuTrigger asChild>
                <div
                  role="option"
                  aria-selected={on}
                  tabIndex={on ? 0 : -1}
                  ref={(el) => { if (el) refs.current.set(x.id, el); else refs.current.delete(x.id); }}
                  draggable={!s.locked && !edit}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDrag({ id: x.id, over: null }); }}
                  onDragOver={(e) => over(e, x.id)}
                  onDrop={drop}
                  onDragEnd={() => setDrag(null)}
                  onContextMenu={() => setTarget(x.id)}
                  onClick={() => pick(x.id)}
                  onKeyDown={(e) => keys(e, x.id)}
                  className={cn(ROW, rich ? "min-h-12 py-1.5 pl-1 pr-2" : "min-h-9 py-1 pl-1 pr-2", on ? "bg-brand-subtle font-semibold text-fg" : "text-fg-muted hover:bg-soft hover:text-fg", target === x.id && "ring-2 ring-inset ring-brand/60", drag?.id === x.id && "opacity-50", dropAt)}
                >
                  <GripVertical aria-hidden className="size-3.5 shrink-0 text-fg-subtle opacity-0 transition-opacity duration-fast group-hover:opacity-100 group-focus-visible:opacity-100" />
                  <span aria-hidden className="w-3.5 shrink-0 text-center text-xs font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
                  {edit ? (
                    <NameField initial={x.title} label={t("editor.labEnv.task.titleLabel")} onCommit={(v) => { onRename(null); if (v.trim()) ops.update(x.id, { title: v.trim() }); focusLater(x.id); }} onCancel={() => { onRename(null); focusLater(x.id); }} />
                  ) : (
                    <span className="min-w-0 flex-1">
                      <Tip label={x.title} side="right"><span className="block truncate">{x.title || t("editor.labEnv.task.titlePlaceholder")}</span></Tip>
                      {rich ? (
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-normal text-fg-subtle">
                          {r ? (
                            <>
                              {t("editor.labEnv.matrix.before")}<Glyph actual={r.before} required={false} label={t("editor.labEnv.matrix.cell.before", { context: String(r.before) })} className="size-4" />
                              · {t("editor.labEnv.matrix.after")}<Glyph actual={r.after} required label={t("editor.labEnv.matrix.cell.after", { context: String(r.after) })} className="size-4" />
                            </>
                          ) : <span>{t("editor.labEnv.list.notChecked")}</span>}
                          <RunChip s={s} id={x.id} />
                        </span>
                      ) : null}
                    </span>
                  )}
                  {edit ? null : dot(r?.state ?? "none")}
                </div>
              </ContextMenuTrigger>
              <ContextMenuContent className="z-float" onCloseAutoFocus={(e) => { if (renaming) e.preventDefault(); }}>
                <ContextMenuItem disabled={s.locked} onSelect={() => onRename(x.id)}><PencilLine aria-hidden />{t("editor.labEnv.menu.rename")}<ContextMenuShortcut>F2</ContextMenuShortcut></ContextMenuItem>
                <ContextMenuItem disabled={s.locked || full} onSelect={() => ops.duplicate(x.id)}><CopyPlus aria-hidden />{t("editor.labEnv.menu.duplicate")}</ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem disabled={s.locked || i === 0} onSelect={() => ops.move(x.id, i - 1)}><ArrowUp aria-hidden />{t("editor.labEnv.menu.up")}<ContextMenuShortcut>⌥↑</ContextMenuShortcut></ContextMenuItem>
                <ContextMenuItem disabled={s.locked || i === steps.length - 1} onSelect={() => ops.move(x.id, i + 1)}><ArrowDown aria-hidden />{t("editor.labEnv.menu.down")}<ContextMenuShortcut>⌥↓</ContextMenuShortcut></ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem disabled={s.locked} destructive onSelect={() => ops.remove(x.id)}><Trash aria-hidden />{t("editor.labEnv.menu.delete")}<ContextMenuShortcut>Del</ContextMenuShortcut></ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          );
        })}
      </div>
      <div className="shrink-0 border-t border-line p-2">
        <Tip label={full ? t("editor.labEnv.list.full", { count: MAX_TASKS }) : t("editor.labEnv.list.addTip")} keys={full ? undefined : "N"}>
          <button type="button" onClick={() => ops.add()} aria-disabled={s.locked || full || undefined} disabled={s.locked || full} className={btn("ghost", "sm", "w-full")}>
            <Plus aria-hidden />{t("editor.labEnv.list.add")}<Kbd className="ml-auto h-[18px] min-w-[18px] text-xs">N</Kbd>
          </button>
        </Tip>
      </div>
    </section>
  );
}

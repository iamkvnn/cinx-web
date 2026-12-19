import { useState, type DragEvent, type KeyboardEvent } from "react";
import { CirclePlay, Ellipsis, GripVertical, Loader, Merge, MessageSquare, Pencil, Scissors, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentBadge, agentMarkClass } from "@/features/assistant";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { LESSON_MIME } from "./DraftCanvas";
import type { DraftPhase } from "./workspace-data";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";


/** Where a dragged lesson would land: the insert position, the phase it joins, and which edge of the row (or header) shows it. */
interface DropTarget {
  index: number;
  phase: string | null;
  mark: string;
  side: "before" | "after" | "head" | "end";
}

interface PhaseListProps {
  phases: DraftPhase[];
  locked: boolean;
  recentAi: Set<string>;
  /** The lessons the agent just added, labelled for a few seconds. */
  marked?: Set<string> | null;
  /** While the agent builds: the phases still to come (named when it announced an outline); `idle` once it stopped. */
  pending?: { outline: string[] | null; idle?: boolean } | null;
  onRemove: (lessonId: string) => void;
  /** A lesson dropped before the lesson at `index` (or at the end), into the phase named `phase`. */
  onDropAt: (index: number, payload: { courseId: string; lessonId: string; fromDraft: boolean }, phase: string | null) => void;
  onAsk: (lessonTitle: string) => void;
  onRename: (start: number, name: string) => void;
  /** Starts a new phase at the lesson with this index. */
  onSplit: (at: number) => void;
  onMergeUp: (start: number) => void;
}

/**
 * The draft as its named phases. A phase's title is edited in place; a lesson's scissors start a
 * new phase there; a phase merges into the one above; lessons drag between phases and take the phase they land in.
 */
export function PhaseList({ phases, locked, recentAi, marked, pending, onRemove, onDropAt, onAsk, onRename, onSplit, onMergeUp }: PhaseListProps) {
  const { t } = useTranslation("paths");
  const [target, setTarget] = useState<DropTarget | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [menu, setMenu] = useState<number | null>(null);
  const total = phases.reduce((n, p) => n + p.items.length, 0);

  // the upper half of a row drops before it and the lower half after it, in the row's own phase
  const rowTarget = (event: DragEvent, lessonId: string, index: number, phase: string): DropTarget => {
    const box = event.currentTarget.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    return { index: index + (after ? 1 : 0), phase, mark: lessonId, side: after ? "after" : "before" };
  };
  const over = (event: DragEvent, next: DropTarget) => {
    if (locked || !event.dataTransfer.types.includes(LESSON_MIME)) return;
    event.preventDefault();
    setTarget(next);
  };
  const dropOn = (event: DragEvent, next: DropTarget) => {
    event.preventDefault();
    setTarget(null);
    const raw = event.dataTransfer.getData(LESSON_MIME);
    if (!raw || locked) return;
    try {
      onDropAt(next.index, JSON.parse(raw), next.phase);
    } catch {
      // not a lesson
    }
  };
  const commit = (start: number, value: string) => {
    setEditing(null);
    if (value.trim()) onRename(start, value);
  };
  const keys = (event: KeyboardEvent<HTMLInputElement>, start: number) => {
    if (event.key === "Enter") commit(start, event.currentTarget.value);
    if (event.key === "Escape") setEditing(null);
  };

  // while the agent builds from an outline, the phases show in its order, filled or still to come
  const outline = pending?.outline ?? null;
  const slots: (DraftPhase | string)[] = outline
    ? [...outline.map((name) => phases.find((phase) => phase.name === name) ?? name), ...phases.filter((phase) => !outline.includes(phase.name))]
    : phases;
  const current = pending?.idle ? -1 : slots.findIndex((slot) => typeof slot === "string");

  const filled = (phase: DraftPhase, p: number) => (
    <section key={`${phase.start}-${phase.name}`} className="rounded-lg bg-surface shadow-sm">
      <div
        onDragOver={(e) => over(e, { index: phase.start, phase: phase.name, mark: `head-${phase.start}`, side: "head" })}
        onDragLeave={() => setTarget(null)}
        onDrop={(e) => dropOn(e, { index: phase.start, phase: phase.name, mark: `head-${phase.start}`, side: "head" })}
        className={cn("flex items-center gap-2.5 rounded-t-lg px-3 py-2.5", target?.mark === `head-${phase.start}` && "bg-brand-subtle")}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-extrabold text-white">{p + 1}</span>
        {editing === phase.start ? (
          <input
            ref={focusOnMount}
            defaultValue={phase.name}
            maxLength={60}
            aria-label={t("phaseEdit.name")}
            onBlur={(e) => commit(phase.start, e.currentTarget.value)}
            onKeyDown={(e) => keys(e, phase.start)}
            className="h-9 min-w-0 flex-1 rounded-sm border-0 bg-soft px-2.5 text-sm font-extrabold text-fg focus:ring-2 focus:ring-brand/40"
          />
        ) : (
          <button type="button" disabled={locked} onClick={() => setEditing(phase.start)} className="group flex min-w-0 flex-1 items-center gap-2 rounded-sm px-1 py-1 text-left hover:bg-soft">
            <b className="truncate text-sm font-extrabold">{phase.name}</b>
            <Pencil aria-hidden className="size-3.5 shrink-0 text-fg-subtle opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
          </button>
        )}
        <small className="shrink-0 text-xs font-semibold text-fg-subtle">{t("ws.stageMeta", { lessons: phase.items.length, minutes: phase.items.reduce((m, x) => m + x.minutes, 0) })}</small>
        {p > 0 ? (
          <span className="relative">
            <Tooltip content={t("phaseEdit.more")}>
              <Button variant="ghost" size="iconSm" aria-label={t("phaseEdit.more")} aria-expanded={menu === p} disabled={locked} onClick={() => setMenu(menu === p ? null : p)}><Ellipsis /></Button>
            </Tooltip>
            {menu === p ? (
              <span role="menu" className="absolute right-0 top-9 z-overlay flex w-56 flex-col rounded-md bg-surface p-1 shadow-lg">
                <button role="menuitem" type="button" onClick={() => { setMenu(null); onMergeUp(phase.start); }} className="flex items-center gap-2 rounded-sm px-3 py-2 text-left text-sm font-semibold hover:bg-soft [&_svg]:size-4 [&_svg]:text-fg-muted">
                  <Merge />{t("phaseEdit.mergeUp")}
                </button>
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
      <ol className="m-0 list-none p-0">
        {phase.items.map((item, j) => {
          const index = phase.start + j;
          const Icon = LESSON_KIND_ICON[item.type ?? "VIDEO"] ?? CirclePlay;
          return (
            <li
              key={item.lessonId}
              draggable={!locked}
              onDragStart={(e) => {
                if (locked) return e.preventDefault();
                e.dataTransfer.setData(LESSON_MIME, JSON.stringify({ courseId: item.courseId, lessonId: item.lessonId, fromDraft: true }));
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => over(e, rowTarget(e, item.lessonId, index, phase.name))}
              onDragLeave={() => setTarget(null)}
              onDrop={(e) => dropOn(e, rowTarget(e, item.lessonId, index, phase.name))}
              className={cn(
                "group/row grid grid-cols-[18px_28px_minmax(0,1fr)_auto_auto] items-center gap-2.5 border-t border-line px-3 py-2",
                recentAi.has(item.lessonId) && "bg-brand-subtle/50",
                agentMarkClass(marked?.has(item.lessonId) ?? false),
                target?.mark === item.lessonId && target.side === "before" && "border-t-2 border-t-brand",
                target?.mark === item.lessonId && target.side === "after" && "border-b-2 border-b-brand",
                !locked && "cursor-grab",
              )}
            >
              <GripVertical aria-hidden className="size-4 text-fg-subtle" />
              <span className="grid size-7 place-items-center rounded-sm bg-soft text-fg-muted [&_svg]:size-3.5"><Icon /></span>
              <span className="grid min-w-0">
                <span className="truncate text-sm font-semibold">{item.lessonTitle}</span>
                <span className="flex min-w-0 items-center gap-1.5">
                  {marked?.has(item.lessonId) ? <AgentBadge op="created" /> : null}
                  <span className="truncate text-xs font-medium text-fg-subtle">{item.courseTitle}</span>
                </span>
              </span>
              <small className="text-xs font-bold tabular-nums text-fg-subtle">{item.minutes}′</small>
              <span className="flex gap-0.5 opacity-55 group-hover/row:opacity-100 group-focus-within/row:opacity-100">
                {j > 0 ? (
                  <Tooltip content={t("phaseEdit.split")}>
                    <Button variant="ghost" size="iconSm" aria-label={t("phaseEdit.split")} disabled={locked} onClick={() => onSplit(index)}><Scissors /></Button>
                  </Tooltip>
                ) : null}
                <Tooltip content={t("ws.askAi")}>
                  <Button variant="ghost" size="iconSm" aria-label={t("ws.askAi")} onClick={() => onAsk(item.lessonTitle)} className="max-sm:hidden"><MessageSquare /></Button>
                </Tooltip>
                <Tooltip content={t("ws.removeLesson")}>
                  <Button variant="ghost" size="iconSm" aria-label={t("ws.removeLesson")} disabled={locked} onClick={() => onRemove(item.lessonId)}><X /></Button>
                </Tooltip>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );

  return (
    <div className="flex flex-col gap-3" aria-disabled={locked || undefined}>
      {slots.map((slot, p) => (typeof slot === "string" ? <PendingPhase key={`pending-${slot}`} name={slot} n={p + 1} current={p === current} idle={pending?.idle} /> : filled(slot, p)))}
      {pending && !outline ? <PendingPhase name={null} n={phases.length + 1} current /> : null}
      {pending && !pending.idle ? null : (
        <div
          onDragOver={(e) => over(e, { index: total, phase: phases[phases.length - 1]?.name ?? null, mark: "end", side: "end" })}
          onDragLeave={() => setTarget(null)}
          onDrop={(e) => dropOn(e, { index: total, phase: phases[phases.length - 1]?.name ?? null, mark: "end", side: "end" })}
          className={cn("grid h-14 place-items-center rounded-lg border-2 border-dashed border-line text-sm font-semibold text-fg-subtle", target?.mark === "end" && "border-brand text-brand")}
        >
          {t("phaseEdit.dropEnd")}
        </div>
      )}
    </div>
  );
}

/**
 * A phase the agent has not filled yet: the one being picked (named, or "Đang thêm giai đoạn n…"), one still to come,
 * or, once the build stopped (`idle`), one left without lessons.
 */
const focusOnMount = (el: HTMLInputElement | null) => el?.focus();

function PendingPhase({ name, n, current, idle }: { name: string | null; n: number; current: boolean; idle?: boolean }) {
  const { t } = useTranslation("paths");
  return (
    <section aria-busy={current || undefined} className={cn("rounded-lg bg-surface shadow-sm", current ? "ring-1 ring-ai/30" : "opacity-60")}>
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold", current ? "bg-ai-subtle text-ai" : "bg-soft text-fg-muted")}>{n}</span>
        <b className="min-w-0 flex-1 truncate text-sm font-extrabold">{name ?? t("build.adding", { n })}</b>
        <small className={cn("inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold", current ? "text-ai" : "text-fg-subtle")}>
          {current ? <Loader aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" /> : null}
          {current ? (name ? t("build.picking") : null) : t(idle ? "build.empty" : "build.waiting")}
        </small>
      </div>
      {current ? (
        <ol aria-hidden className="m-0 list-none p-0">
          {[0, 1, 2].map((i) => (
            <li key={i} className="grid grid-cols-[18px_28px_minmax(0,1fr)] items-center gap-2.5 border-t border-line px-3 py-2.5">
              <span />
              <span className="size-7 animate-pulse rounded-sm bg-soft motion-reduce:animate-none" />
              <span className="grid gap-1.5">
                <span className="h-3 animate-pulse rounded-sm bg-soft motion-reduce:animate-none" style={{ width: `${70 - i * 12}%` }} />
                <span className="h-2.5 w-1/3 animate-pulse rounded-sm bg-soft motion-reduce:animate-none" />
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

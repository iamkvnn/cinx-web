import type { DragEvent, KeyboardEvent, Ref } from "react";
import { Flag, GripVertical, LoaderCircle, Sparkles, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { TYPE_ICON, type FlatLesson } from "../editor-model";
import { LessonDot, type DotState } from "../ui/StatusGlyphs";
import { KIND_TINT } from "../ui/kind-tint";
import { InlineInput } from "./InlineInput";
import { useLessonAiStatus } from "../../companion/ai-status";
import { Tooltip } from "@/shared/ui/Tooltip";

interface TreeRowProps {
  lesson: FlatLesson;
  current: boolean;
  dot: DotState;
  percent: number;
  flagged: boolean;
  /** the row is being renamed in place (F2, double click) */
  renaming: boolean;
  /** roving tabindex: one row of the tree takes Tab */
  tabbable: boolean;
  locked: boolean;
  /** an add that has not come back yet: the row is already there, dimmed */
  pending?: boolean;
  dragProps: { draggable: boolean; onDragStart: (e: DragEvent<HTMLElement>) => void; onDragEnd: () => void };
  rowRef: Ref<HTMLDivElement>;
  onOpen: () => void;
  onRenameStart: () => void;
  onRenameEnd: (title: string | null) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  onContextMenu?: (at: { x: number; y: number }) => void;
  /** asks before deleting; the trash button shows on hover, like a chapter's */
  onDelete?: () => void;
}

/** One lesson of the tree: grip on hover, type icon, title, "Xem thử" and flag chips, and the status dot. */
export function TreeRow({ lesson, current, dot, percent, flagged, renaming, tabbable, locked, pending, dragProps, rowRef, onOpen, onRenameStart, onRenameEnd, onKeyDown, onContextMenu, onDelete }: TreeRowProps) {
  const { t } = useTranslation("studio");
  const Icon = TYPE_ICON[lesson.type];
  const label = `${lesson.title}, ${t(`editor.type.${lesson.type}`)}, ${t(dot === "ok" ? "editor.tree.hasContent" : "editor.tree.noContent")}`;
  const ai = useLessonAiStatus(lesson.id);
  const busy = renaming || Boolean(pending);
  const removable = Boolean(onDelete) && !locked && !busy;

  return (
    <div
      ref={rowRef}
      role="treeitem"
      aria-selected={current}
      aria-label={label}
      aria-busy={pending || undefined}
      tabIndex={tabbable ? 0 : -1}
      data-lesson-id={lesson.id}
      onClick={() => !busy && onOpen()}
      onDoubleClick={() => !locked && !pending && onRenameStart()}
      onContextMenu={(e) => {
        if (!onContextMenu || busy) return;
        e.preventDefault();
        onContextMenu({ x: e.clientX, y: e.clientY });
      }}
      onKeyDown={(e) => {
        if (!renaming) onKeyDown(e);
      }}
      {...(busy || locked ? { draggable: false } : dragProps)}
      className={cn(
        "group relative flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-lg py-0 pl-2.5 pr-2 text-[13px] leading-snug text-fg outline-none",
        "focus-visible:ring-2 focus-visible:ring-brand/30",
        "transition-[background-color,box-shadow] duration-fast hover:bg-surface/70",
        current && "bg-surface shadow-sm ring-1 ring-brand/30",
        pending && "opacity-60",
      )}
    >
      <GripVertical aria-hidden className={cn("size-3.5 shrink-0 text-line-strong opacity-0 group-hover:opacity-100", locked && "hidden")} />
      <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-md [&_svg]:size-3.5", KIND_TINT[lesson.type])}><Icon /></span>
      {renaming ? (
        <InlineInput initial={lesson.title} label={t("editor.lesson.title")} onDone={onRenameEnd} />
      ) : (
        <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
      )}
      {renaming ? null : <RowTags lesson={lesson} ai={ai} flagged={flagged} />}
      {removable ? <DeleteButton title={lesson.title} tabbable={tabbable} onDelete={onDelete} /> : null}
      <RowStatus pending={pending} renaming={renaming} state={ai?.kind === "attached" ? "ok" : dot} percent={percent} />
    </div>
  );
}

/** The chips after the title: preview, what CozX is doing to the lesson, the flag. */
function RowTags({ lesson, ai, flagged }: { lesson: FlatLesson; ai: ReturnType<typeof useLessonAiStatus>; flagged: boolean }) {
  const { t } = useTranslation("studio");
  return (
    <>
    {lesson.isPreview ? <span className="shrink-0 rounded-[5px] bg-soft px-[5px] py-[3px] text-xs font-semibold leading-none text-fg-muted">{t("editor.tree.preview")}</span> : null}
    {ai && ai.kind !== "attached" ? (
      <span className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded-sm px-1.5 text-xs font-bold leading-none tabular-nums [&_svg]:size-3", ai.kind === "building" ? "bg-brand-subtle text-brand" : "bg-ai-subtle text-ai")}>
        {ai.kind === "draft" ? <Sparkles aria-hidden /> : <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />}
        {ai.kind === "draft" ? t("companion.chip.draft") : ai.percent === undefined ? <span className="sr-only">{t("companion.chip.writingShort")}</span> : <span aria-label={t(`companion.chip.${ai.kind}`, { percent: ai.percent })}>{ai.percent}%</span>}
      </span>
    ) : null}
    {ai?.kind === "attached" ? (
      <Tooltip content={t("companion.chip.attached")}><Sparkles tabIndex={0} aria-label={t("companion.chip.attached")} className="size-3.5 shrink-0 text-ai" /></Tooltip>
    ) : null}
    {flagged ? <Flag aria-label={t("editor.tree.flagged")} className="size-[13px] shrink-0 text-bad" /> : null}
    </>
  );
}

function DeleteButton({ title, tabbable, onDelete }: { title: string; tabbable: boolean; onDelete?: () => void }) {
  const { t } = useTranslation("studio");
  return (
    <span className="invisible absolute inset-y-0 right-0 flex items-center bg-linear-to-l from-surface from-75% to-transparent pl-6 pr-1 opacity-0 transition-[opacity,visibility] duration-fast group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 group-has-[:focus-visible]:visible group-has-[:focus-visible]:opacity-100">
      <button
        type="button"
        tabIndex={tabbable ? 0 : -1}
        aria-label={`${t("editor.tree.menu.deleteLesson")}: ${title}`}
        title={t("editor.tree.menu.deleteLesson")}
        // the row opens on click and Enter: the button keeps both to itself
        onClick={(e) => { e.stopPropagation(); onDelete?.(); }}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") e.stopPropagation(); }}
        className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-bad-subtle hover:text-bad-strong [&_svg]:size-4"
      >
        <Trash2 aria-hidden />
      </button>
    </span>
  );
}

const DOT_LABEL = { uploading: "editor.tray.uploading", ok: "editor.tree.hasContent", none: "editor.tree.noContent" } as const;

/** The end of the row: a spinner while it is being added, else the content dot. */
function RowStatus({ pending, renaming, state, percent }: { pending?: boolean; renaming: boolean; state: DotState; percent: number }) {
  const { t } = useTranslation("studio");
  if (pending) return <LoaderCircle aria-hidden className="size-3.5 shrink-0 animate-spin text-fg-subtle motion-reduce:animate-none" />;
  if (renaming) return null;
  const label = state in DOT_LABEL ? DOT_LABEL[state as keyof typeof DOT_LABEL] : "common.loading";
  return <LessonDot state={state} percent={percent} label={t(label)} />;
}

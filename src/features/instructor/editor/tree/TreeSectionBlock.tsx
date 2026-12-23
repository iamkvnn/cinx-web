import type { DragEvent, HTMLAttributes, KeyboardEvent, Ref } from "react";
import { ChevronDown, Ellipsis, Plus, Trash2, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EditorLessonType } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import type { FlatLesson } from "../editor-model";
import type { DotState } from "../ui/StatusGlyphs";
import { InlineInput } from "./InlineInput";
import { LessonComposer } from "./LessonComposer";
import type { TreeSection } from "./tree-model";
import { TreeRow } from "./TreeRow";
import type { PendingAdd } from "./use-tree-actions";
import type { Over } from "./use-tree-dnd";

type DragSource = { draggable: boolean; onDragStart: (e: DragEvent<HTMLElement>) => void; onDragEnd: () => void };

interface TreeSectionBlockProps {
  section: TreeSection;
  open: boolean;
  filtering: boolean;
  /** the "Thiếu nội dung" chip is on: counts read "n bài thiếu" */
  missingMode: boolean;
  locked: boolean;
  currentId: string | null;
  tabbableId: string | null;
  renamingLessonId: string | null;
  renamingSection: boolean;
  composerOpen: boolean;
  pendingAdds: PendingAdd[];
  flagged: Set<string>;
  over: Over | null;
  /** files are being dragged over this chapter */
  fileDropCount: number | null;
  wrapperProps: Pick<HTMLAttributes<HTMLElement>, "onDragOver" | "onDrop" | "onDragLeave">;
  sectionDrag: DragSource;
  lessonDrag: (id: string) => DragSource;
  dotFor: (lesson: FlatLesson) => { state: DotState; percent: number };
  rowRef: (id: string) => Ref<HTMLDivElement>;
  onToggle: () => void;
  onOpen: (lessonId: string) => void;
  onRenameLessonStart: (lessonId: string) => void;
  onRenameLessonEnd: (lesson: FlatLesson, title: string | null) => void;
  onRenameSectionStart: () => void;
  onRenameSectionEnd: (title: string | null) => void;
  onDeleteSection: () => void;
  onDeleteLesson: (lesson: FlatLesson) => void;
  onComposer: (open: boolean) => void;
  onCreate: (sectionId: string, title: string, type: EditorLessonType) => Promise<void>;
  onPasteList: () => void;
  onRowKeyDown: (lesson: FlatLesson, e: KeyboardEvent<HTMLElement>) => void;
  /** the chapter's and a lesson's action menu, at the pointer or at the ⋯ button */
  onMenu?: (at: { x: number; y: number }) => void;
  onLessonMenu?: (lesson: FlatLesson, at: { x: number; y: number }) => void;
}

/** One chapter: its header (collapse, rename, count), its lessons with the insertion line, and "Thêm bài". */
export function TreeSectionBlock(p: TreeSectionBlockProps) {
  const { t } = useTranslation("studio");
  const { section } = p;
  const lineHere = (beforeId: string | null) => p.over?.kind === "lesson" && p.over.sectionId === section.id && p.over.beforeId === beforeId;
  const line = <div aria-hidden className="relative mx-2.5 my-px h-0.5 rounded bg-brand before:absolute before:-left-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-brand" />;
  const sectionLine = p.over?.kind === "section" && p.over.beforeId === section.id;
  const ready = section.lessons.filter((l) => p.dotFor(l).state === "ok").length;

  return (
    <div role="treeitem" aria-expanded={p.open} aria-label={section.title} aria-selected={false} className="relative" {...p.wrapperProps}>
      {sectionLine ? line : null}
        <div
          data-section-header
          role="presentation"
          {...(p.locked || p.renamingSection || p.filtering ? {} : p.sectionDrag)}
          onClick={(e) => {
            // the whole header folds the chapter; its own buttons and the rename box keep their clicks
            if (!p.renamingSection && !(e.target as HTMLElement).closest("button, input")) p.onToggle();
          }}
          onContextMenu={(e) => {
            if (!p.onMenu || p.renamingSection) return;
            e.preventDefault();
            p.onMenu({ x: e.clientX, y: e.clientY });
          }}
          className="group flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-1.5 text-sm font-semibold transition-colors duration-fast hover:bg-surface hover:shadow-xs"
        >
          <button type="button" onClick={p.onToggle} aria-label={section.title} aria-expanded={p.open} className="grid size-8 shrink-0 place-items-center rounded-lg text-fg-subtle transition-colors duration-fast group-hover:text-fg [&_svg]:size-4">
            <ChevronDown aria-hidden className={cn("transition-transform duration-base ease-standard", !p.open && "-rotate-90")} />
          </button>
          {p.renamingSection ? (
            <InlineInput initial={section.title} label={t("editor.tree.chapterTitle")} onDone={p.onRenameSectionEnd} />
          ) : (
            <span className={cn("min-w-0 flex-1 truncate", !p.locked && "[@media(hover:none)]:mr-18")} onDoubleClick={() => !p.locked && p.onRenameSectionStart()}>{section.title}</span>
          )}
          {p.renamingSection ? null : (
            <span className="relative flex h-8 shrink-0 items-center justify-end">
              <small className={cn("text-xs font-semibold tabular-nums transition-opacity duration-fast", !p.locked && "group-hover:opacity-0 group-focus-within:opacity-0 [@media(hover:none)]:invisible", p.filtering ? "text-fg-subtle" : ready === section.lessons.length ? "text-ok-strong" : "text-warn-strong")}>
                {p.filtering ? section.lessons.length : `${ready}/${section.lessons.length}`}
              </small>
              {p.locked ? null : (
                <span className="invisible absolute right-0 flex items-center gap-0.5 bg-linear-to-l from-surface from-75% to-transparent pl-6 opacity-0 transition-[opacity,visibility] duration-fast group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 [@media(hover:none)]:visible [@media(hover:none)]:opacity-100">
                  <button type="button" onClick={() => p.onComposer(true)} aria-label={t("editor.tree.addLessonIn", { title: section.title })} title={t("editor.tree.addLesson")} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-brand-subtle hover:text-brand [&_svg]:size-4"><Plus aria-hidden /></button>
                  <button type="button" onClick={p.onDeleteSection} aria-label={t("editor.tree.deleteChapter", { title: section.title })} title={t("editor.tree.deleteChapterShort")} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-bad-subtle hover:text-bad-strong [&_svg]:size-4"><Trash2 aria-hidden /></button>
                  {p.onMenu ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        p.onMenu?.({ x: r.left, y: r.bottom });
                      }}
                      aria-label={t("editor.tree.chapterActions", { title: section.title })}
                      title={t("editor.tree.chapterActions", { title: section.title })}
                      className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg [&_svg]:size-4"
                    >
                      <Ellipsis aria-hidden />
                    </button>
                  ) : null}
                </span>
              )}
            </span>
          )}
        </div>

      {/* only a chapter with gaps carries a bar: a full one says so with its green count */}
      {!p.filtering && section.lessons.length && ready < section.lessons.length ? (
        <div aria-hidden className="mx-2.5 mb-1.5 h-1 overflow-hidden rounded-full bg-warn-subtle">
          <div className="h-full rounded-full bg-warn transition-[width] duration-slow ease-standard" style={{ width: `${(ready / section.lessons.length) * 100}%` }} />
        </div>
      ) : null}
      {p.open ? (
        <div role="group">
          {section.lessons.map((lesson) => {
            const dot = p.dotFor(lesson);
            return (
              <div key={lesson.id}>
                {lineHere(lesson.id) ? line : null}
                <TreeRow
                  lesson={lesson}
                  current={p.currentId === lesson.id}
                  dot={dot.state}
                  percent={dot.percent}
                  flagged={p.flagged.has(lesson.id)}
                  renaming={p.renamingLessonId === lesson.id}
                  tabbable={p.tabbableId === lesson.id}
                  locked={p.locked || p.filtering}
                  dragProps={p.lessonDrag(lesson.id)}
                  rowRef={p.rowRef(lesson.id)}
                  onOpen={() => p.onOpen(lesson.id)}
                  onRenameStart={() => p.onRenameLessonStart(lesson.id)}
                  onRenameEnd={(title) => p.onRenameLessonEnd(lesson, title)}
                  onKeyDown={(e) => p.onRowKeyDown(lesson, e)}
                  onContextMenu={p.onLessonMenu ? (at) => p.onLessonMenu?.(lesson, at) : undefined}
                  onDelete={() => p.onDeleteLesson(lesson)}
                />
              </div>
            );
          })}
          {p.pendingAdds.map((add) => (
            <TreeRow
              key={add.key}
              pending
              lesson={{ id: add.key, title: add.title, type: add.type, sectionId: section.id, sectionTitle: section.title, isPreview: false, prerequisiteIds: [], duration: 0 }}
              current={false}
              dot="unknown"
              percent={0}
              flagged={false}
              renaming={false}
              tabbable={false}
              locked
              dragProps={{ draggable: false, onDragStart: () => undefined, onDragEnd: () => undefined }}
              rowRef={null}
              onOpen={() => undefined}
              onRenameStart={() => undefined}
              onRenameEnd={() => undefined}
              onKeyDown={() => undefined}
            />
          ))}
          {lineHere(null) ? line : null}
          {p.locked || p.filtering ? null : p.composerOpen ? (
            <LessonComposer sectionId={section.id} onCreate={(title, type) => p.onCreate(section.id, title, type)} onPasteList={p.onPasteList} onClose={() => p.onComposer(false)} />
          ) : (
            <button type="button" onClick={() => p.onComposer(true)} className={"ml-6 flex h-9 w-[calc(100%-1.5rem)] items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-fg-subtle transition-colors duration-fast hover:bg-brand-subtle/60 hover:text-brand [&_svg]:size-3.5"}>
              <Plus aria-hidden />
              {t("editor.tree.addLesson")}
            </button>
          )}
        </div>
      ) : null}

      {p.fileDropCount !== null ? (
        <div className="pointer-events-none absolute inset-x-1 inset-y-0.5 z-[6] grid place-content-center justify-items-center gap-2 rounded-xl border-2 border-dashed border-brand bg-canvas/95 p-4 text-center text-[13px] text-fg-muted">
          <Upload aria-hidden className="size-[26px] text-brand" />
          <b className="text-sm font-bold text-fg">{t("editor.files.drop", { count: p.fileDropCount })}</b>
          <span>{t("editor.files.in", { chapter: section.title })}</span>
          <small className="text-xs text-fg-subtle">{t("editor.files.hint")}</small>
        </div>
      ) : null}
    </div>
  );
}

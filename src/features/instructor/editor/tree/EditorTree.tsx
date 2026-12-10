import { Fragment, memo, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { ArrowDown, ArrowUp, ChevronsDownUp, ChevronsUpDown, ExternalLink, ListPlus, Pencil, Plus, SquarePlus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseCurriculumResponse, CourseReadiness, EditorLessonType, ReviewNote } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Kbd } from "../ui/Kbd";
import { EDITOR_PAGES, flattenLessons, type EditorPageKey, type FlatLesson, type Selection } from "../editor-model";
import { StatusCircle, type CircleState, type DotState } from "../ui/StatusGlyphs";
import { percentOf, type UploadJob } from "../lib/upload-store";
import { BulkAddDialog } from "./BulkAddDialog";
import { DeleteConfirms, type DeleteTarget } from "./DeleteConfirms";
import { InlineInput } from "./InlineInput";
import { buildSections, flaggedLessonIds, orderedLessons, type TreeFilterKind } from "./tree-model";
import { TreeFilter } from "./TreeFilter";
import { TreeSectionBlock } from "./TreeSectionBlock";
import type { MoveLessonArgs, MoveSectionArgs, PendingAdd } from "./use-tree-actions";
import { TreeContextMenu, type MenuEntry } from "./TreeContextMenu";
import { useTreeDnd } from "./use-tree-dnd";

export interface EditorTreeHandle {
  /** N: the "Thêm bài" box in the chapter of the selected lesson (or the first chapter) */
  openComposer: (sectionId?: string) => void;
  /** F2 */
  startRename: () => void;
  /** ⌫ */
  requestDelete: () => void;
  /** / */
  focusFilter: () => void;
  /** "Thêm chương": the name box at the end of the tree */
  addChapter: () => void;
}

export type ChapterPlace = { anchorId: string; place: "before" | "after" };

type Menu = { at: { x: number; y: number }; sectionId: string; lessonId?: string };

export interface PageStatus {
  state: CircleState;
  /** "2 lỗi", "1 việc" */
  note?: string;
}

interface EditorTreeProps {
  curriculum: CourseCurriculumResponse;
  selection: Selection;
  readiness: CourseReadiness | null | undefined;
  uploads: UploadJob[];
  /** review or archived: no add, no drag, no rename, no delete */
  locked: boolean;
  notes: ReviewNote[];
  pageStatus: Record<EditorPageKey, PageStatus>;
  pendingAdds: PendingAdd[];
  hidden: Set<string>;
  handleRef: Ref<EditorTreeHandle>;
  onSelect: (lessonId: string) => void;
  onPage: (page: EditorPageKey) => void;
  onAdd: (sectionId: string, title: string, type: EditorLessonType) => Promise<string | null>;
  /** `at`: right above or below a chapter (the menu's "Thêm chương phía trên/dưới"); the end of the tree without it */
  onAddChapter: (title: string, at?: ChapterPlace) => Promise<boolean>;
  onRename: (lesson: FlatLesson, title: string) => void;
  onRenameChapter: (sectionId: string, title: string) => void;
  onMove: (args: MoveLessonArgs) => void;
  onMoveSection: (args: MoveSectionArgs) => void;
  onDelete: (lesson: FlatLesson) => void;
  onDeleteChapter: (sectionId: string, title: string) => void;
  onFilesDropped: (sectionId: string, files: File[]) => void;
}

/** The course's pages, a filter, and the chapters with their lessons; edits go through the callbacks. */
/** Memoised: the shell re-renders on every keystroke of the course form and on every save-state flip. */
export const EditorTree = memo(function EditorTree(props: EditorTreeProps) {
  const navRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [chapterAt, setChapterAt] = useState<ChapterPlace | null>(null);
  const { t } = useTranslation("studio");
  const { curriculum, selection, readiness, uploads, locked, notes, hidden } = props;
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<TreeFilterKind>("all");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [composerFor, setComposerFor] = useState<string | null>(null);
  const [chapterComposer, setChapterComposer] = useState(false);
  const [renamingLesson, setRenamingLesson] = useState<string | null>(null);
  const [renamingSection, setRenamingSection] = useState<string | null>(null);
  const [bulkFor, setBulkFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<DeleteTarget | null>(null);
  const [announce, setAnnounce] = useState("");
  const rows = useRef(new Map<string, HTMLElement>());
  const searchEl = useRef<HTMLInputElement | null>(null);

  const missing = new Set((readiness?.problems ?? []).flatMap((p) => (p.code === "LESSON_EMPTY" && p.lessonId ? [p.lessonId] : [])));
  const flagged = flaggedLessonIds(notes);
  const filtering = kind !== "all" || query.trim() !== "";
  const sections = buildSections(curriculum, { kind, query, missing, flagged, hidden });
  const ordered = orderedLessons(sections);
  const every = flattenLessons(curriculum).filter((l) => !hidden.has(l.id));
  const currentId = selection?.kind === "lesson" ? selection.lessonId : null;
  const tabbableId = ordered.some((l) => l.id === currentId) ? currentId : (ordered[0]?.id ?? null);

  const dnd = useTreeDnd({ sections, enabled: !locked && !filtering, onMoveLesson: props.onMove, onMoveSection: props.onMoveSection, onFiles: props.onFilesDropped });

  const focusRow = (id: string) => window.requestAnimationFrame(() => rows.current.get(id)?.focus());
  // a lesson opened from elsewhere (the map, the rail, ⌘K) is brought into view in the tree
  useEffect(() => {
    if (!currentId) return;
    const id = window.requestAnimationFrame(() => {
      const row = rows.current.get(currentId);
      const nav = scrollRef.current;
      if (!row || !nav) return;
      const top = row.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop;
      nav.scrollTo({ top: Math.max(0, top - nav.clientHeight / 2), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [currentId]);
  const dotFor = (lesson: FlatLesson): { state: DotState; percent: number } => {
    const job = uploads.find((u) => u.lessonId === lesson.id && u.kind !== "attachment" && u.status !== "done" && u.status !== "error");
    if (job) return { state: "uploading", percent: percentOf(job) };
    if (!readiness) return { state: "unknown", percent: 0 };
    return { state: missing.has(lesson.id) ? "none" : "ok", percent: 0 };
  };

  function requestDelete(lesson: FlatLesson) {
    if (locked) return;
    // a lesson with content asks first; one without goes straight to the 8-second undo
    if (readiness && missing.has(lesson.id)) props.onDelete(lesson);
    else setConfirm({ lesson });
  }

  function moveByKey(lesson: FlatLesson, dir: -1 | 1) {
    if (locked || filtering) return;
    const si = sections.findIndex((s) => s.id === lesson.sectionId);
    const list = sections[si]?.lessons ?? [];
    const i = list.findIndex((l) => l.id === lesson.id);
    const own = dir < 0 ? i > 0 : i < list.length - 1;
    const rest = list.filter((l) => l.id !== lesson.id);
    let args: MoveLessonArgs;
    if (own) {
      const at = i + dir;
      args = { lessonId: lesson.id, targetSectionId: lesson.sectionId, previousLessonId: rest[at - 1]?.id, nextLessonId: rest[at]?.id };
    } else {
      const other = sections[si + dir];
      if (!other) return;
      args = dir < 0
        ? { lessonId: lesson.id, targetSectionId: other.id, previousLessonId: other.lessons[other.lessons.length - 1]?.id }
        : { lessonId: lesson.id, targetSectionId: other.id, nextLessonId: other.lessons[0]?.id };
    }
    setAnnounce(t("editor.dnd.movedTo", { title: lesson.title, chapter: (own ? sections[si] : sections[si + dir]).title }));
    props.onMove(args);
    focusRow(lesson.id);
  }

  function onRowKeyDown(lesson: FlatLesson, e: KeyboardEvent<HTMLElement>) {
    const i = ordered.findIndex((l) => l.id === lesson.id);
    const go = (target: FlatLesson | undefined) => {
      if (!target) return;
      e.preventDefault();
      props.onSelect(target.id);
      focusRow(target.id);
    };
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      moveByKey(lesson, e.key === "ArrowUp" ? -1 : 1);
    } else if (e.metaKey || e.ctrlKey) {
      return;
    } else if (e.key === "ArrowDown") go(ordered[i + 1]);
    else if (e.key === "ArrowUp") go(ordered[i - 1]);
    else if (e.key === "Home") go(ordered[0]);
    else if (e.key === "End") go(ordered[ordered.length - 1]);
    else if (e.key === "Enter") {
      e.preventDefault();
      props.onSelect(lesson.id);
    } else if (e.key === "F2" && !locked) {
      e.preventDefault();
      setRenamingLesson(lesson.id);
    } else if ((e.key === "Delete" || e.key === "Backspace") && !locked) {
      e.preventDefault();
      requestDelete(lesson);
    }
  }

  const selectedLesson = every.find((l) => l.id === currentId);
  useImperativeHandle(props.handleRef, () => ({
    openComposer: (sectionId?: string) => {
      const target = sectionId ?? selectedLesson?.sectionId ?? sections[0]?.id;
      if (locked || !target) return;
      setCollapsed((s) => {
        const next = new Set(s);
        next.delete(target);
        return next;
      });
      setComposerFor(target);
    },
    startRename: () => selectedLesson && !locked && setRenamingLesson(selectedLesson.id),
    requestDelete: () => selectedLesson && requestDelete(selectedLesson),
    focusFilter: () => searchEl.current?.focus(),
    addChapter: () => !locked && setChapterComposer(true),
  }));

  const chapterBox = (
    <div className="my-1 flex items-center px-2">
      <InlineInput
        initial=""
        label={t("editor.tree.chapterTitle")}
        placeholder={t("editor.tree.chapterTitle")}
        onDone={(title) => {
          const at = chapterAt;
          setChapterAt(null);
          if (title && at) void props.onAddChapter(title, at);
        }}
      />
    </div>
  );

  /** What a right click (or ⋯) offers on a chapter or a lesson, in the order people reach for it. */
  function menuEntries(): MenuEntry[] {
    if (!menu) return [];
    const index = sections.findIndex((s) => s.id === menu.sectionId);
    const section = sections[index];
    if (!section) return [];
    const close = (run: () => void) => () => {
      setMenu(null);
      run();
    };
    if (menu.lessonId) {
      const list = section.lessons;
      const i = list.findIndex((l) => l.id === menu.lessonId);
      const lesson = list[i];
      if (!lesson) return [];
      const move = (to: number) =>
        props.onMove({ lessonId: lesson.id, targetSectionId: section.id, previousLessonId: list.filter((l) => l.id !== lesson.id)[to - 1]?.id, nextLessonId: list.filter((l) => l.id !== lesson.id)[to]?.id });
      return [
        { label: t("editor.tree.menu.open"), icon: ExternalLink, onSelect: close(() => props.onSelect(lesson.id)) },
        { label: t("editor.tree.menu.rename"), icon: Pencil, hint: "F2", onSelect: close(() => setRenamingLesson(lesson.id)) },
        { label: t("editor.tree.menu.addLessonHere"), icon: Plus, hint: "N", onSelect: close(() => setComposerFor(section.id)) },
        "separator",
        { label: t("editor.tree.menu.up"), icon: ArrowUp, hint: "Alt ↑", disabled: i === 0, onSelect: close(() => move(i - 1)) },
        { label: t("editor.tree.menu.down"), icon: ArrowDown, hint: "Alt ↓", disabled: i === list.length - 1, onSelect: close(() => move(i + 1)) },
        "separator",
        { label: t("editor.tree.menu.deleteLesson"), icon: Trash2, hint: "Del", danger: true, onSelect: close(() => requestDelete(lesson)) },
      ];
    }
    const others = sections.filter((s) => s.id !== section.id);
    const moveTo = (to: number) => props.onMoveSection({ sectionId: section.id, previousSectionId: others[to - 1]?.id, nextSectionId: others[to]?.id });
    const allClosed = sections.every((s) => collapsed.has(s.id));
    return [
      { label: t("editor.tree.menu.addLesson"), icon: Plus, hint: "N", onSelect: close(() => setComposerFor(section.id)) },
      { label: t("editor.tree.menu.chapterAbove"), icon: SquarePlus, onSelect: close(() => setChapterAt({ anchorId: section.id, place: "before" })) },
      { label: t("editor.tree.menu.chapterBelow"), icon: ListPlus, onSelect: close(() => setChapterAt({ anchorId: section.id, place: "after" })) },
      "separator",
      { label: t("editor.tree.menu.rename"), icon: Pencil, onSelect: close(() => setRenamingSection(section.id)) },
      { label: t("editor.tree.menu.up"), icon: ArrowUp, disabled: index === 0, onSelect: close(() => moveTo(index - 1)) },
      { label: t("editor.tree.menu.down"), icon: ArrowDown, disabled: index === sections.length - 1, onSelect: close(() => moveTo(index + 1)) },
      { label: allClosed ? t("editor.tree.menu.expandAll") : t("editor.tree.menu.collapseAll"), icon: allClosed ? ChevronsUpDown : ChevronsDownUp, onSelect: close(() => setCollapsed(allClosed ? new Set() : new Set(sections.map((s) => s.id)))) },
      "separator",
      { label: t("editor.tree.menu.deleteChapter"), icon: Trash2, danger: true, onSelect: close(() => setConfirm({ section: { id: section.id, title: section.title, lessons: every.filter((l) => l.sectionId === section.id) } })) },
    ];
  }

  const dropText = (() => {
    if (!dnd.drag || !dnd.over) return "";
    if (dnd.over.kind === "section") {
      const before = dnd.over.beforeId ? sections.find((s) => s.id === dnd.over!.beforeId) : null;
      return before ? t("editor.dnd.chapterBefore", { title: before.title }) : t("editor.dnd.chapterLast");
    }
    const over = dnd.over;
    const section = sections.find((s) => s.id === over.sectionId);
    const list = (section?.lessons ?? []).filter((l) => l.id !== dnd.drag!.id);
    const at = over.beforeId ? list.findIndex((l) => l.id === over.beforeId) : list.length;
    return at > 0 ? t("editor.dnd.dropAfter", { chapter: section?.title, after: list[at - 1].title }) : t("editor.dnd.dropFirst", { chapter: section?.title });
  })();

  const pageButton = (page: EditorPageKey) => {
    const status = props.pageStatus[page];
    const current = selection?.kind === "page" && selection.page === page;
    return (
      <button
        key={page}
        type="button"
        onClick={() => props.onPage(page)}
        aria-current={current ? "page" : undefined}
        className={cn("flex min-h-11 w-full items-center gap-3 rounded-[10px] px-2.5 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30", current ? "bg-canvas text-fg" : "text-fg-muted hover:bg-canvas")}
      >
        <StatusCircle state={status.state} />
        {t(`editor.tree.${page}`)}
        {status.note ? <b className={cn("ml-auto text-[12.5px] font-medium", status.state === "ok" ? "text-fg-subtle" : "text-warn-strong")}>{status.note}</b> : null}
      </button>
    );
  };

  return (
    <nav ref={navRef} aria-label={t("editor.tree.label")} className={cn("relative flex min-h-0 flex-col px-2.5 pb-0 pt-3", "overflow-hidden")}>
      {/* the list scrolls on its own and the key hints sit under it; a sticky footer in a scrolling flex column drifts up by the scroll offset */}
      <div ref={scrollRef} data-tree-scroll className={"-mx-2.5 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-2.5 scrollbar-thin"}>
      <div className="mx-2 mb-1.5 mt-2.5 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t("editor.tree.groupCourse")}</div>
      {EDITOR_PAGES.map(pageButton)}
      <div className="mx-2 mb-1.5 mt-4 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t("editor.tree.groupCurriculum")}</div>

      <TreeFilter
        query={query}
        onQuery={setQuery}
        kind={kind}
        onKind={setKind}
        counts={{ all: every.length, missing: every.filter((l) => missing.has(l.id)).length, flagged: every.filter((l) => flagged.has(l.id)).length }}
        searchRef={searchEl}
        onEnter={() => ordered[0] && props.onSelect(ordered[0].id)}
      />

      <div role="tree" tabIndex={-1} aria-label={t("editor.tree.label")} className="min-h-0 flex-1 pb-4 focus-visible:outline-none" onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && dnd.reset()}>
        {sections.length === 0 && !filtering ? (
          <div className="px-2.5 py-4 text-[13px] leading-relaxed text-fg-muted">
            {t("editor.tree.empty")}
            {locked ? null : (
              <button type="button" onClick={() => setChapterComposer(true)} className="mt-2.5 flex h-8 items-center gap-1.5 rounded-[9px] bg-surface px-2.5 text-xs font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line)] hover:bg-canvas [&_svg]:size-3.5">
                <Plus aria-hidden />
                {t("editor.tree.addFirstChapter")}
              </button>
            )}
          </div>
        ) : null}
        {sections.map((section) => (
          <Fragment key={section.id}>
          {chapterAt?.anchorId === section.id && chapterAt.place === "before" ? chapterBox : null}
          <TreeSectionBlock
            section={section}
            open={!collapsed.has(section.id) || section.lessons.some((l) => l.id === currentId) || filtering}
            filtering={filtering}
            missingMode={kind === "missing"}
            locked={locked}
            currentId={currentId}
            tabbableId={tabbableId}
            renamingLessonId={renamingLesson}
            renamingSection={renamingSection === section.id}
            composerOpen={composerFor === section.id}
            pendingAdds={props.pendingAdds.filter((a) => a.sectionId === section.id)}
            flagged={flagged}
            over={dnd.over}
            fileDropCount={dnd.fileDrop?.sectionId === section.id ? dnd.fileDrop.count : null}
            wrapperProps={dnd.sectionProps(section)}
            sectionDrag={dnd.dragSource("section", section.id)}
            lessonDrag={(id) => dnd.dragSource("lesson", id)}
            dotFor={dotFor}
            rowRef={(id) => (el) => {
              if (el) rows.current.set(id, el);
              else rows.current.delete(id);
            }}
            onToggle={() =>
              setCollapsed((s) => {
                const next = new Set(s);
                if (next.has(section.id)) next.delete(section.id);
                else next.add(section.id);
                return next;
              })
            }
            onOpen={props.onSelect}
            onRenameLessonStart={setRenamingLesson}
            onRenameLessonEnd={(lesson, title) => {
              setRenamingLesson(null);
              if (title) props.onRename(lesson, title);
              focusRow(lesson.id);
            }}
            onRenameSectionStart={() => setRenamingSection(section.id)}
            onRenameSectionEnd={(title) => {
              setRenamingSection(null);
              if (title) props.onRenameChapter(section.id, title);
            }}
            onDeleteSection={() => setConfirm({ section: { id: section.id, title: section.title, lessons: every.filter((l) => l.sectionId === section.id) } })}
            onComposer={(open) => setComposerFor(open ? section.id : null)}
            onCreate={async (sectionId, title, type) => {
              const id = await props.onAdd(sectionId, title, type);
              if (id) props.onSelect(id);
            }}
            onPasteList={() => {
              setComposerFor(null);
              setBulkFor(section.id);
            }}
            onRowKeyDown={onRowKeyDown}
            onMenu={!locked && !filtering ? (at) => setMenu({ at, sectionId: section.id }) : undefined}
            onLessonMenu={!locked ? (lesson, at) => setMenu({ at, sectionId: section.id, lessonId: lesson.id }) : undefined}
          />
          {chapterAt?.anchorId === section.id && chapterAt.place === "after" ? chapterBox : null}
          </Fragment>
        ))}
        {dnd.over?.kind === "section" && dnd.over.beforeId === null ? <div aria-hidden className="mx-2.5 my-px h-0.5 rounded bg-brand" /> : null}
        {locked || filtering || (sections.length === 0 && !chapterComposer) ? null : chapterComposer ? (
          <div className="mt-1.5 flex items-center px-2">
            <InlineInput
              initial=""
              label={t("editor.tree.chapterTitle")}
              placeholder={t("editor.tree.chapterTitle")}
              onDone={(title) => {
                setChapterComposer(false);
                if (title) void props.onAddChapter(title);
              }}
            />
          </div>
        ) : (
          <button type="button" onClick={() => setChapterComposer(true)} className="mt-1.5 flex h-[34px] w-full items-center gap-2 rounded-lg px-2.5 text-[12.5px] font-semibold text-brand hover:bg-canvas [&_svg]:size-3.5">
            <Plus aria-hidden />
            {t("editor.tree.addChapter")}
          </button>
        )}
      </div>

      <TreeContextMenu at={menu?.at ?? null} label={t("editor.tree.actions")} entries={menuEntries()} onClose={() => setMenu(null)} />
      {dropText ? <div aria-hidden className="pointer-events-none sticky bottom-12 z-10 mx-2 mb-2 rounded-lg bg-ink px-2.5 py-[7px] text-xs font-medium text-white">{dropText}</div> : null}
      <div role="status" aria-live="polite" className="sr-only">{dropText || announce}</div>
      </div>

      <div className={cn("sticky bottom-0 -mx-2.5 mt-auto flex flex-wrap gap-x-3 gap-y-1.5 border-t border-line px-3.5 py-2.5 text-xs font-medium text-fg-subtle", "bg-canvas/95 backdrop-blur-sm max-ed:hidden")}>
        <span className="inline-flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd>{t("editor.keyHint.select")}</span>
        <span className="inline-flex items-center gap-1"><Kbd>N</Kbd>{t("editor.keyHint.add")}</span>
        <span className="inline-flex items-center gap-1"><Kbd>F2</Kbd>{t("editor.keyHint.rename")}</span>
        <span className="inline-flex items-center gap-1"><Kbd>?</Kbd>{t("editor.keyHint.keys")}</span>
      </div>

      {bulkFor ? (
        <BulkAddDialog
          chapterTitle={sections.find((s) => s.id === bulkFor)?.title ?? ""}
          onCreate={(title, type) => props.onAdd(bulkFor, title, type)}
          onClose={() => setBulkFor(null)}
        />
      ) : null}
      <DeleteConfirms target={confirm} onDelete={props.onDelete} onDeleteChapter={props.onDeleteChapter} onClose={() => setConfirm(null)} />
    </nav>
  );
});

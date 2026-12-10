import { useCallback, useState, type DragEvent } from "react";
import type { MoveLessonArgs, MoveSectionArgs } from "./use-tree-actions";
import type { TreeSection } from "./tree-model";

type Drag = { kind: "lesson" | "section"; id: string };
/** Where the line is drawn: before `beforeId`, or at the end when it is null. */
export type Over = { kind: "lesson"; sectionId: string; beforeId: string | null } | { kind: "section"; beforeId: string | null };

interface DndOptions {
  sections: TreeSection[];
  /** off while locked and while a filter hides part of the list (the visible neighbours would not be the real ones) */
  enabled: boolean;
  onMoveLesson: (args: MoveLessonArgs) => void;
  onMoveSection: (args: MoveSectionArgs) => void;
  onFiles: (sectionId: string, files: File[]) => void;
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
const isTopHalf = (e: DragEvent, el: Element) => {
  const rect = el.getBoundingClientRect();
  return e.clientY < rect.top + rect.height / 2;
};

/** Native drag events for lessons, chapters and dropped files; touch has no drag, only the Alt+↑/↓ keys. */
export function useTreeDnd({ sections, enabled, onMoveLesson, onMoveSection, onFiles }: DndOptions) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<Over | null>(null);
  const [fileDrop, setFileDrop] = useState<{ sectionId: string; count: number } | null>(null);

  const reset = useCallback(() => {
    setDrag(null);
    setOver(null);
    setFileDrop(null);
  }, []);

  const dropLesson = (target: Extract<Over, { kind: "lesson" }>, lessonId: string) => {
    const section = sections.find((s) => s.id === target.sectionId);
    if (!section) return;
    const list = section.lessons.filter((l) => l.id !== lessonId);
    const at = target.beforeId ? list.findIndex((l) => l.id === target.beforeId) : list.length;
    if (at < 0) return;
    const previousLessonId = list[at - 1]?.id;
    const nextLessonId = list[at]?.id;
    const index = section.lessons.findIndex((l) => l.id === lessonId);
    if (index >= 0 && section.lessons[index - 1]?.id === previousLessonId && section.lessons[index + 1]?.id === nextLessonId) return;
    onMoveLesson({ lessonId, targetSectionId: section.id, previousLessonId, nextLessonId });
  };

  const dropSection = (target: Extract<Over, { kind: "section" }>, sectionId: string) => {
    const list = sections.filter((s) => s.id !== sectionId);
    const at = target.beforeId ? list.findIndex((s) => s.id === target.beforeId) : list.length;
    if (at < 0) return;
    const previousSectionId = list[at - 1]?.id;
    const nextSectionId = list[at]?.id;
    const index = sections.findIndex((s) => s.id === sectionId);
    if (sections[index - 1]?.id === previousSectionId && sections[index + 1]?.id === nextSectionId) return;
    onMoveSection({ sectionId, previousSectionId, nextSectionId });
  };

  /** Handlers of one chapter's wrapper (its header and its lessons). */
  const sectionProps = (section: TreeSection) => ({
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!enabled) return;
      if (hasFiles(e)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        const count = Array.from(e.dataTransfer.items).filter((i) => i.kind === "file").length;
        setFileDrop((cur) => (cur?.sectionId === section.id && cur.count === count ? cur : { sectionId: section.id, count }));
        return;
      }
      if (!drag) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const row = (e.target as HTMLElement).closest<HTMLElement>("[data-lesson-id]");
      const header = (e.target as HTMLElement).closest("[data-section-header]");
      if (drag.kind === "lesson") {
        let beforeId: string | null = null;
        if (row) {
          const at = section.lessons.findIndex((l) => l.id === row.dataset.lessonId);
          beforeId = isTopHalf(e, row) ? (row.dataset.lessonId ?? null) : (section.lessons[at + 1]?.id ?? null);
        } else if (header) {
          beforeId = section.lessons[0]?.id ?? null;
        }
        setOver((cur) => (cur?.kind === "lesson" && cur.sectionId === section.id && cur.beforeId === beforeId ? cur : { kind: "lesson", sectionId: section.id, beforeId }));
      } else if (header) {
        const at = sections.findIndex((s) => s.id === section.id);
        const beforeId = isTopHalf(e, header) ? section.id : (sections[at + 1]?.id ?? null);
        setOver((cur) => (cur?.kind === "section" && cur.beforeId === beforeId ? cur : { kind: "section", beforeId }));
      }
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!enabled) return;
      if (hasFiles(e)) {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("video/"));
        reset();
        if (files.length) onFiles(section.id, files);
        return;
      }
      if (!drag || !over) return;
      e.preventDefault();
      if (drag.kind === "lesson" && over.kind === "lesson") dropLesson(over, drag.id);
      if (drag.kind === "section" && over.kind === "section") dropSection(over, drag.id);
      reset();
    },
  });

  const dragSource = (kind: Drag["kind"], id: string) => ({
    draggable: enabled,
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
      setDrag({ kind, id });
    },
    onDragEnd: reset,
  });

  return { drag, over, fileDrop, sectionProps, dragSource, reset };
}

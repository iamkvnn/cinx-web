import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { LESSON_KINDS } from "@/shared/lib/lesson-kinds";
import type { FlatLesson } from "../editor-model";

export type DeleteTarget = { lesson: FlatLesson } | { section: { id: string; title: string; lessons: FlatLesson[] } };

interface DeleteConfirmsProps {
  target: DeleteTarget | null;
  onDelete: (lesson: FlatLesson) => void;
  onDeleteChapter: (sectionId: string, title: string) => void;
  onClose: () => void;
}

/** Confirm before deleting a lesson with content or a chapter; the server is only called after the undo window. */
export function DeleteConfirms({ target, onDelete, onDeleteChapter, onClose }: DeleteConfirmsProps) {
  const { t } = useTranslation("studio");
  if (!target) return null;

  if ("lesson" in target) {
    const { lesson } = target;
    return (
      <ConfirmDialog title={t("editor.del.lessonTitle", { title: lesson.title })} confirmLabel={t("editor.del.lessonConfirm")} tone="badSolid" onConfirm={async () => onDelete(lesson)} onClose={onClose}>
        <p className="m-0">{t("editor.del.lessonBody", { context: lesson.type })}</p>
      </ConfirmDialog>
    );
  }

  const { section } = target;
  const breakdown = LESSON_KINDS
    .map((type) => ({ type, count: section.lessons.filter((l) => l.type === type).length }))
    .filter((x) => x.count > 0)
    .map((x) => t(`editor.del.typeCount.${x.type}`, { count: x.count }))
    .join(", ");
  return (
    <ConfirmDialog
      title={t("editor.del.chapterTitle", { title: section.title })}
      confirmLabel={t("editor.del.chapterConfirm", { count: section.lessons.length })}
      tone="badSolid"
      onConfirm={async () => onDeleteChapter(section.id, section.title)}
      onClose={onClose}
    >
      <p className="m-0">{t("editor.del.chapterBody", { count: section.lessons.length, breakdown })}</p>
    </ConfirmDialog>
  );
}

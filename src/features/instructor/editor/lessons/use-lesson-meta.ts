import { useState } from "react";
import { LessonApi } from "@/shared/api/endpoints/course-api";
import { useEditor } from "../editor-context";
import type { FlatLesson } from "../editor-model";
import { useAutosave } from "../lib/use-autosave";

/** Name and free-preview switch of a lesson, autosaved together; the editor is keyed by lesson so leaving flushes it. */
export function useLessonMeta(lesson: FlatLesson) {
  const { courseId, locked, tracker, refreshCurriculum, refreshReadiness } = useEditor();
  const [title, setTitle] = useState(lesson.title);
  const [isPreview, setIsPreview] = useState(lesson.isPreview);
  // The name the field last matched on the server. A rename from the tree changes `lesson.title` under the open form; it
  // replaces the field only when the user has no edit of their own in it (their own save also lands here, and must not
  // overwrite what they have typed since).
  const [seen, setSeen] = useState(lesson.title);
  if (lesson.title !== seen) {
    setSeen(lesson.title);
    if (title === seen) setTitle(lesson.title);
  }
  const valid = title.trim().length > 0;

  useAutosave({
    id: `lesson-${lesson.id}`,
    value: { title: title.trim(), isPreview },
    tracker,
    enabled: valid && !locked,
    invalid: !valid && !locked,
    save: async (v) => {
      await LessonApi.updateLesson(courseId, lesson.sectionId, lesson.id, { title: v.title, isPreview: v.isPreview });
      await refreshCurriculum();
      refreshReadiness();
    },
  });

  return { title, setTitle, isPreview, setIsPreview, valid };
}

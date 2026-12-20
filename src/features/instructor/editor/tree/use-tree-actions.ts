import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CourseApi, LessonApi, SectionApi } from "@/shared/api/endpoints/course-api";
import type { CourseCurriculumResponse, EditorLessonType } from "@/shared/types";
import { studioKeys } from "../../lib/studio-keys";
import { useEditor } from "../editor-context";
import { fileTitle, type FlatLesson } from "../editor-model";
import { linkVideo } from "../lessons/content-links";

export interface PendingAdd {
  key: string;
  sectionId: string;
  title: string;
  type: EditorLessonType;
}

export interface MoveLessonArgs {
  lessonId: string;
  targetSectionId: string;
  previousLessonId?: string;
  nextLessonId?: string;
}

export interface MoveSectionArgs {
  sectionId: string;
  previousSectionId?: string;
  nextSectionId?: string;
}

/** Tree edits against the draft; every failure is a toast with retry and the row goes back. */
export function useTreeActions() {
  const { t } = useTranslation("studio");
  const ctx = useEditor();
  const { courseId, published, toasts, tracker, uploads, refreshCurriculum, refreshReadiness } = ctx;
  const qc = useQueryClient();
  const [adding, setAdding] = useState<PendingAdd[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const curriculumKey = studioKeys.editorCurriculum(courseId, published);

  const fail = useCallback(
    (error: unknown, retry: () => void) => {
      if (tracker.reportConflict(error)) return;
      toasts.push({ text: t("editor.errors.failed"), tone: "error", action: { label: t("common.retry"), onClick: retry }, duration: 8000 });
    },
    [tracker, toasts, t],
  );

  const patchCurriculum = useCallback(
    (change: (old: CourseCurriculumResponse) => CourseCurriculumResponse) => qc.setQueryData<CourseCurriculumResponse>(curriculumKey, (old) => (old ? change(old) : old)),
    [qc, curriculumKey],
  );

  const addLesson = useCallback(
    // named, so a failed call can offer itself as the retry without reading the const before it exists
    async function run(sectionId: string, title: string, type: EditorLessonType): Promise<string | null> {
      const key = `add-${Math.random().toString(36).slice(2)}`;
      setAdding((list) => [...list, { key, sectionId, title, type }]);
      try {
        const res = await LessonApi.createLesson(courseId, sectionId, { title, lessonType: type, isPreview: false });
        await refreshCurriculum();
        refreshReadiness();
        return res.data?.id ?? null;
      } catch (error) {
        fail(error, () => void run(sectionId, title, type));
        return null;
      } finally {
        setAdding((list) => list.filter((a) => a.key !== key));
      }
    },
    [courseId, refreshCurriculum, refreshReadiness, fail],
  );

  const addChapter = useCallback(
    async function run(title: string): Promise<boolean> {
      try {
        await SectionApi.createSection(courseId, { title });
        await refreshCurriculum();
        refreshReadiness();
        return true;
      } catch (error) {
        fail(error, () => void run(title));
        return false;
      }
    },
    [courseId, refreshCurriculum, refreshReadiness, fail],
  );

  const renameLesson = useCallback(
    async function run(lesson: FlatLesson, title: string) {
      patchCurriculum((c) => ({ ...c, sections: c.sections?.map((s) => ({ ...s, lessons: s.lessons?.map((l) => (l.id === lesson.id ? { ...l, title } : l)) })) }));
      try {
        await LessonApi.updateLesson(courseId, lesson.sectionId, lesson.id, { title });
        refreshReadiness();
      } catch (error) {
        fail(error, () => void run(lesson, title));
      } finally {
        await refreshCurriculum();
      }
    },
    [courseId, patchCurriculum, refreshCurriculum, refreshReadiness, fail],
  );

  const renameChapter = useCallback(
    async function run(sectionId: string, title: string) {
      patchCurriculum((c) => ({ ...c, sections: c.sections?.map((s) => (s.id === sectionId ? { ...s, title } : s)) }));
      try {
        await SectionApi.updateSection(courseId, sectionId, { title });
      } catch (error) {
        fail(error, () => void run(sectionId, title));
      } finally {
        await refreshCurriculum();
      }
    },
    [courseId, patchCurriculum, refreshCurriculum, fail],
  );

  const moveLesson = useCallback(
    async function run(args: MoveLessonArgs) {
      patchCurriculum((c) => {
        const moving = c.sections?.flatMap((s) => s.lessons ?? []).find((l) => l.id === args.lessonId);
        if (!moving) return c;
        return {
          ...c,
          sections: c.sections?.map((s) => {
            const rest = (s.lessons ?? []).filter((l) => l.id !== args.lessonId);
            if (s.id !== args.targetSectionId) return { ...s, lessons: rest };
            const at = args.nextLessonId ? rest.findIndex((l) => l.id === args.nextLessonId) : args.previousLessonId ? rest.findIndex((l) => l.id === args.previousLessonId) + 1 : 0;
            return { ...s, lessons: [...rest.slice(0, Math.max(0, at)), moving, ...rest.slice(Math.max(0, at))] };
          }),
        };
      });
      try {
        await CourseApi.moveLesson(courseId, args.lessonId, { targetSectionId: args.targetSectionId, previousLessonId: args.previousLessonId, nextLessonId: args.nextLessonId });
      } catch (error) {
        fail(error, () => void run(args));
      } finally {
        await refreshCurriculum();
      }
    },
    [courseId, patchCurriculum, refreshCurriculum, fail],
  );

  const moveSection = useCallback(
    async function run(args: MoveSectionArgs) {
      try {
        await CourseApi.moveSection(courseId, args.sectionId, { previousSectionId: args.previousSectionId, nextSectionId: args.nextSectionId });
      } catch (error) {
        fail(error, () => void run(args));
      } finally {
        await refreshCurriculum();
      }
    },
    [courseId, refreshCurriculum, fail],
  );

  /** Deletes now; the row hides while the call runs and comes back with a retry toast if it fails. */
  const removeNow = useCallback(
    async function run(id: string, remove: () => Promise<unknown>) {
      setHidden((set) => new Set(set).add(id));
      try {
        await remove();
        await refreshCurriculum();
        refreshReadiness();
      } catch (error) {
        fail(error, () => void run(id, remove));
      } finally {
        setHidden((set) => {
          const next = new Set(set);
          next.delete(id);
          return next;
        });
      }
    },
    [refreshCurriculum, refreshReadiness, fail],
  );

  const deleteLesson = useCallback((lesson: FlatLesson) => removeNow(lesson.id, () => LessonApi.deleteLesson(courseId, lesson.sectionId, lesson.id)), [courseId, removeNow]);
  const deleteChapter = useCallback((sectionId: string) => removeNow(sectionId, () => SectionApi.deleteSection(courseId, sectionId)), [courseId, removeNow]);

  /** Dropped video files: one VIDEO lesson per file, named from the file, uploaded in the background. */
  const addFromFiles = useCallback(
    async (sectionId: string, files: File[]) => {
      for (const file of files) {
        const title = fileTitle(file.name);
        const lessonId = await addLesson(sectionId, title, "VIDEO");
        if (!lessonId) continue;
        uploads.start({
          file,
          kind: "video",
          lessonId,
          lessonTitle: title,
          link: (fileKey) => linkVideo({ courseId, qc, refreshReadiness }, lessonId, file, fileKey),
        });
      }
    },
    [addLesson, uploads, courseId, qc, refreshReadiness],
  );

  return { adding, hidden, addLesson, addChapter, renameLesson, renameChapter, moveLesson, moveSection, deleteLesson, deleteChapter, addFromFiles };
}

import { createContext, useContext } from "react";
import type { TFunction } from "i18next";
import type { CourseCurriculumResponse, CourseReadiness, CourseResponse, InstructorCourseRow, ReviewNote } from "@/shared/types";
import { toApiError } from "@/shared/api/errors";
import type { EditorPageKey, FlatLesson, Selection } from "./editor-model";
import type { SaveTracker } from "./lib/save-tracker";
import type { ToastStore } from "./lib/toast-store";
import type { UploadStore } from "./lib/upload-store";

/** What every part of the workspace shares: the course, who I am on it, the stores, and how to refresh and navigate. */
export interface EditorContextValue {
  courseId: string;
  /** §1b row: my role and the lifecycle */
  row: InstructorCourseRow;
  /** the draft course; the published copy while a live course has no draft yet */
  course: CourseResponse;
  published: boolean;
  curriculum: CourseCurriculumResponse;
  lessons: FlatLesson[];
  /** review or archived: everything is read-only */
  locked: boolean;
  /** OWNER or MANAGER */
  canSubmit: boolean;
  readiness: CourseReadiness | null | undefined;
  readinessError: boolean;
  /** lessonId → the SENT review notes pointing at it */
  notes: ReviewNote[];
  tracker: SaveTracker;
  uploads: UploadStore;
  toasts: ToastStore;
  selection: Selection;
  openPage: (page: EditorPageKey) => void;
  openLesson: (lessonId: string, second?: number | null) => void;
  clearSelection: () => void;
  refreshCurriculum: () => Promise<void>;
  refreshCourse: () => Promise<void>;
  refreshReadiness: () => void;
}

export const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditor() {
  const value = useContext(EditorContext);
  if (!value) throw new Error("useEditor must be used inside the course editor");
  return value;
}

/** The sentence for a failed call (ui-spec § Copy "generic errors"). */
export function errorText(error: unknown, t: TFunction): string {
  const e = toApiError(error);
  if (e?.code === "COURSE_NOT_READY") return t("editor.errors.notReady");
  if (e?.code === "COURSE_WAITING_APPROVAL") return t("editor.errors.waiting");
  if (e?.code === "COURSE_ARCHIVED") return t("editor.errors.archived");
  if (e?.status === 403) return t("editor.errors.forbidden");
  return t("editor.errors.generic");
}

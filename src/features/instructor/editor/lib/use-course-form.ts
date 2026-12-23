import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import type { CourseResponse } from "@/shared/types";
import { adoptServer, fromCourse, hasFormErrors, toPayload, validateForm, type CourseForm } from "./course-form";
import type { SaveTracker } from "./save-tracker";
import { useAutosave } from "./use-autosave";

interface UseCourseFormOptions {
  courseId: string;
  course: CourseResponse;
  /** the server has a draft of this course: PUT /courses/{id} edits it, so the computed duration may follow the videos */
  draftExists: boolean;
  /** computed minutes, and whether every video has answered so that the number can be trusted */
  duration: number;
  durationOk: boolean;
  /** review or archived */
  locked: boolean;
  tracker: SaveTracker;
  /** after the PUT: the server's course, to put in the cache */
  onSaved: (course: CourseResponse | undefined) => void;
}

/** One form and one autosave for the three course pages, because PUT /courses/{id} needs the whole payload. */
export function useCourseForm({ courseId, course, draftExists, duration, durationOk, locked, tracker, onSaved }: UseCourseFormOptions) {
  const [form, setForm] = useState<CourseForm>(() => fromCourse(course));
  const errors = useMemo(() => validateForm(form), [form]);
  const valid = !hasFormErrors(errors);

  // the duration rides along only once a draft exists, so opening a live course never writes anything by itself
  const followVideos = draftExists && durationOk;
  const value = useMemo(() => ({ form, duration: followVideos ? duration : course.duration ?? 0 }), [form, followVideos, duration, course.duration]);

  const autosave = useAutosave({
    id: "course",
    value,
    tracker,
    enabled: valid && !locked,
    invalid: !valid && !locked,
    save: async (v) => {
      const minutes = draftExists ? v.duration : durationOk ? duration : v.duration;
      const res = await CourseApi.updateCourse(courseId, toPayload(v.form, course, minutes));
      onSaved(res.data);
    },
  });
  const { rebase } = autosave;

  // the course can change while the page is open: without this the old form stays, and its next autosave undoes the change
  const server = useRef(form);
  useEffect(() => {
    const next = fromCourse(course);
    const moved = adoptServer(server.current, form, next);
    server.current = next;
    if (!moved.adopted) return;
    rebase({ form: next, duration: course.duration ?? 0 });
    setForm(moved.form);
  }, [course, form, rebase]);

  const set = useCallback((patch: Partial<CourseForm>) => setForm((f) => ({ ...f, ...patch })), []);

  /** "Tải lại" after a conflict: starts again from what the server holds. */
  const reset = useCallback(
    (next: CourseResponse) => {
      const fresh = fromCourse(next);
      setForm(fresh);
      rebase({ form: fresh, duration: next.duration ?? 0 });
    },
    [rebase],
  );

  return { form, set, errors, valid, reset, autosave };
}

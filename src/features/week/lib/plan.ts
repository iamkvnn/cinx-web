import { useEffect, useState } from "react";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import type { StudyPlanPreview, UpsertStudyPlan } from "@/shared/types/study-plan";

// the server takes 15–120; the learning profile offers the same steps
export const MINUTE_CHOICES = [15, 30, 45, 60, 90, 120] as const;

/** The lesson player resumes a lesson from `?lessonId=` (`features/learning/pages/LearningRoute.tsx:15`). */
export const lessonHref = (s: { courseId: string; lessonId: string }) =>
  `/learning/${encodeURIComponent(s.courseId)}?lessonId=${encodeURIComponent(s.lessonId)}`;

export function isPlanValid(value: UpsertStudyPlan) {
  return value.freeDays.length > 0 && (value.source === "PATH" || (value.courseIds?.length ?? 0) > 0);
}

/** Live finish-date estimate for unsaved settings, 300ms after the last change. */
export function usePlanPreview(value: UpsertStudyPlan, enabled: boolean) {
  const [preview, setPreview] = useState<StudyPlanPreview | null>(null);
  const [pending, setPending] = useState(false);
  const key = JSON.stringify(value);

  useEffect(() => {
    const current = JSON.parse(key) as UpsertStudyPlan;
    if (!enabled || !isPlanValid(current)) {
      setPreview(null);
      return;
    }
    const controller = new AbortController();
    setPending(true);
    const timer = window.setTimeout(() => {
      StudyPlanApi.preview(current, { signal: controller.signal })
        .then((res) => setPreview(res.data ?? null))
        .catch(() => { if (!controller.signal.aborted) setPreview(null); })
        .finally(() => { if (!controller.signal.aborted) setPending(false); });
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, enabled]);

  return { preview, pending };
}

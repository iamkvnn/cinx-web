import { createContext, useContext, useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { aiBuildsOptions, useCourseDrafts } from "../lesson-ai/queries";

/** What CozX holds for a lesson, for its tree chip and the banner above it. */
export interface LessonAiStatus {
  kind: "writing" | "draft" | "building" | "attached";
  lessonType: "VIDEO" | "ARTICLE";
  /** writing: the share of scenes written; building: the build's percent */
  percent?: number;
  scenes: number;
  /** scenes written and planned, while the first draft is being written */
  progress: { done: number; total: number } | null;
}

const NONE = new Map<string, LessonAiStatus>();
const AiStatusContext = createContext<Map<string, LessonAiStatus>>(NONE);

export const AiStatusProvider = AiStatusContext.Provider;

/** The lesson's AI status, or null when CozX holds nothing for it (or the column is off). */
export function useLessonAiStatus(lessonId: string | undefined): LessonAiStatus | null {
  const map = useContext(AiStatusContext);
  return (lessonId && map.get(lessonId)) || null;
}

// the course's drafts are few; builds are read per draft, so the cap bounds the requests
const MAX_DRAFTS = 20;

/** Per lesson: writing, a draft waiting, building, or a CozX file attached; from the course's drafts and each draft's builds. */
export function useAiStatusMap(courseId: string, enabled: boolean): Map<string, LessonAiStatus> {
  const drafts = useCourseDrafts(courseId, enabled).data;
  const list = useMemo(() => (drafts ?? []).slice(0, MAX_DRAFTS), [drafts]);
  const builds = useQueries({ queries: list.map((draft) => ({ ...aiBuildsOptions(courseId, draft.lessonId), enabled, staleTime: 15_000 })) });
  const key = builds.map((q) => q.dataUpdatedAt).join(",");
  return useMemo(() => {
    if (!enabled || list.length === 0) return NONE;
    const map = new Map<string, LessonAiStatus>();
    list.forEach((draft, index) => {
      const newest = builds[index]?.data?.builds[0];
      const base = { lessonType: draft.lessonType, scenes: draft.sceneCount, progress: draft.progress };
      if (draft.status === "DRAFTING") {
        const percent = draft.progress && draft.progress.total ? Math.round((draft.progress.done / draft.progress.total) * 100) : undefined;
        map.set(draft.lessonId, { kind: "writing", percent, ...base });
      } else if (newest && (newest.status === "QUEUED" || newest.status === "RUNNING")) map.set(draft.lessonId, { kind: "building", percent: newest.percent, ...base });
      else if (newest?.status === "ATTACHED") map.set(draft.lessonId, { kind: "attached", ...base });
      else if (draft.status === "OPEN") map.set(draft.lessonId, { kind: "draft", ...base });
    });
    return map;
    // `builds` is a new array every render; its content changes only when a query's data does
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, list, key]);
}

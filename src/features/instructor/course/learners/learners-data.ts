import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { InstructorCoursesApi } from "@/shared/api/endpoints/instructor-courses-api";
import { LearningProgressApi } from "@/shared/api/endpoints/learning-api";
import type { CourseLearnerParams, CourseLearnerRow, LearnerFilter, LearnerSort, SortDir } from "@/shared/types";
import { studioKeys } from "../../lib/studio-keys";
import { serverTime } from "@/shared/lib/server-date";

export const LEARNER_FILTERS: LearnerFilter[] = ["all", "active", "completed", "inactive"];
const SORTS: LearnerSort[] = ["joined", "progress", "lastActivity", "score"];
export const PAGE_SIZE = 50;
/** "Lâu không học" and the red "Học gần nhất": no activity for 14 days (operator: "14 ngày"). */
export const INACTIVE_DAYS = 14;

export interface LearnerListState {
  q: string;
  filter: LearnerFilter;
  sort: LearnerSort;
  dir: SortDir;
  page: number;
}

/** ?q=&filter=&sort=&dir=&page=&learner=<userId> */
export function parseLearnerState(params: URLSearchParams): LearnerListState {
  const filter = params.get("filter") as LearnerFilter | null;
  const sort = params.get("sort") as LearnerSort | null;
  const page = Number(params.get("page"));
  return {
    q: params.get("q") ?? "",
    filter: filter && LEARNER_FILTERS.includes(filter) ? filter : "all",
    sort: sort && SORTS.includes(sort) ? sort : "joined",
    dir: params.get("dir") === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function useCourseLearners(courseId: string, params: CourseLearnerParams) {
  return useQuery({
    queryKey: studioKeys.courseLearners(courseId, JSON.stringify(params)),
    queryFn: async ({ signal }) => (await InstructorCoursesApi.learners(courseId, params, { signal })).data ?? null,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  });
}

/** Every page of the current filter and search, for "Xuất CSV" (the endpoint pages by 100 at most). */
export async function fetchAllLearners(courseId: string, params: Omit<CourseLearnerParams, "page" | "size">) {
  const rows: CourseLearnerRow[] = [];
  for (let page = 1; ; page++) {
    const res = (await InstructorCoursesApi.learners(courseId, { ...params, page, size: 100 })).data;
    rows.push(...(res?.items ?? []));
    const pages = res?.page.totalPages ?? 1;
    if (!res || page >= pages) break;
  }
  return rows;
}

/** The drawer: the learner's item progress and the readable curriculum it maps onto. */
export function useLearnerProgress(courseId: string, userId: string) {
  return useQuery({
    queryKey: [...studioKeys.course(courseId), "learner", userId],
    queryFn: async () => {
      const [items, curriculum] = await Promise.all([
        LearningProgressApi.getStudentProgress(courseId, userId),
        CourseApi.getReadableCurriculum(courseId),
      ]);
      return { items: items.data ?? [], sections: curriculum.data?.sections ?? [] };
    },
    enabled: Boolean(courseId && userId),
    staleTime: 30_000,
    retry: false,
  });
}

export function isInactive(row: Pick<CourseLearnerRow, "lastActivityAt">, now: number) {
  if (!row.lastActivityAt) return false;
  const time = serverTime(row.lastActivityAt);
  return Number.isFinite(time) && now - time > INACTIVE_DAYS * 86_400_000;
}

/** The average score, or null when there is none to show: no score, or a learner who has not started (the server sends 0). */
export function shownScore(row: Pick<CourseLearnerRow, "avgScore" | "progressPercent" | "lastActivityAt">) {
  if (row.avgScore === null || (row.progressPercent === 0 && !row.lastActivityAt)) return null;
  return row.avgScore;
}

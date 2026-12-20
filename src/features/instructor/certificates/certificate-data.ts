import { pendingPage } from "./pending-page";
import { useQueries, useQuery } from "@tanstack/react-query";
import { CourseLearnerApi, type LearnerSummary } from "@/shared/api/endpoints/course-api";
import { CertificateApi } from "@/shared/api/endpoints/learning-api";
import type { CertificateConditions, CertificateRequestResponse } from "@/shared/types";
import { PAGE_SIZES } from "../courses/courses-data";
import { studioKeys } from "../lib/studio-keys";

export type CertStatus = "PENDING" | "APPROVED" | "REJECTED";
export type CertView = "all" | "eligible" | "review";
export type CertDir = "asc" | "desc";

export const CERT_STATUSES: CertStatus[] = ["PENDING", "APPROVED", "REJECTED"];
export const DEFAULT_SIZE = 30;

/** The page's state lives in the URL: status, course, view (pending only), sort direction, page, size. */
export interface CertState {
  status: CertStatus;
  course?: string;
  view: CertView;
  dir: CertDir;
  page: number;
  size: number;
}

/** Pending is worked oldest first; the decided tabs show the latest first. */
export const defaultDir = (status: CertStatus): CertDir => (status === "PENDING" ? "asc" : "desc");

export function parseCertState(params: URLSearchParams): CertState {
  const status = CERT_STATUSES.find((s) => s === params.get("status")) ?? "PENDING";
  const view = (["eligible", "review"] as const).find((v) => v === params.get("view")) ?? "all";
  const dir = params.get("dir") === "asc" || params.get("dir") === "desc" ? (params.get("dir") as CertDir) : defaultDir(status);
  const page = Number(params.get("page"));
  const size = Number(params.get("size"));
  return {
    status,
    course: params.get("course") || undefined,
    view: status === "PENDING" ? view : "all",
    dir,
    page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
    size: PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
  };
}

/** Defaults are left out of the URL. */
export function writeCertState(state: CertState): string {
  const params = new URLSearchParams();
  if (state.status !== "PENDING") params.set("status", state.status);
  if (state.course) params.set("course", state.course);
  if (state.status === "PENDING" && state.view !== "all") params.set("view", state.view);
  if (state.dir !== defaultDir(state.status)) params.set("dir", state.dir);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.size !== DEFAULT_SIZE) params.set("size", String(state.size));
  return params.toString();
}

const SORT_FIELD: Record<CertStatus, string> = { PENDING: "requestedAt", APPROVED: "approvedAt", REJECTED: "rejectedAt" };

/** The backend's JSON sort, on the request field that matches the tab. */
export function sortJson(status: CertStatus, dir: CertDir) {
  return JSON.stringify({ [SORT_FIELD[status]]: dir.toUpperCase() });
}

export const certKeys = {
  all: ["studio", "certificates"] as const,
  list: (state: CertState) => ["studio", "certificates", "list", state.status, state.course ?? "", state.dir, state.page, state.size] as const,
  count: (status: CertStatus, course: string) => ["studio", "certificates", "count", status, course] as const,
};

export function useCertificateList(state: CertState) {
  const pending = state.status === "PENDING";
  return useQuery({
    // Share the same pending snapshot across views and page changes.
    queryKey: certKeys.list(pending ? { ...state, page: 1, size: 100 } : state),
    queryFn: async ({ signal }) => {
      const load = (page: number) => {
        const params = { status: state.status, page, size: pending ? 100 : state.size, sort: sortJson(state.status, state.dir) };
        return state.course ? CertificateApi.getRequestsByCourse(state.course, params) : CertificateApi.getAllRequests(params);
      };
      const res = await load(pending ? 1 : state.page);
      const pages = res.meta?.totalPages ?? 1;
      const rows = [...(res.data ?? [])];
      if (pending && pages > 1) {
        for (let page = 2; page <= pages; page++) {
          signal.throwIfAborted();
          rows.push(...((await load(page)).data ?? []));
        }
      }
      return { rows, total: res.meta?.totalElements ?? rows.length, pages };
    },
    select: (data) => pending ? pendingPage(data.rows, state) : { ...data, allCount: data.total, eligibleCount: 0 },
    staleTime: 15_000,
  });
}

/** The three tab numbers: a request for one row per status, reading the total. */
export function useCertificateCounts(course?: string) {
  const results = useQueries({
    queries: CERT_STATUSES.map((status) => ({
      queryKey: certKeys.count(status, course ?? ""),
      queryFn: async () => {
        const params = { status, page: 1, size: 1 };
        const res = course ? await CertificateApi.getRequestsByCourse(course, params) : await CertificateApi.getAllRequests(params);
        return res.meta?.totalElements ?? 0;
      },
      staleTime: 15_000,
      retry: false,
    })),
  });
  return { PENDING: results[0].data, APPROVED: results[1].data, REJECTED: results[2].data } as Record<CertStatus, number | undefined>;
}

/** Learner names and photos, one lookup per course (only a course's managers may ask); `failed` is true when a lookup failed. */
export function useLearnerDirectory(rows: CertificateRequestResponse[]) {
  const byCourse = new Map<string, string[]>();
  for (const r of rows) {
    if (r.courseId && r.userId) byCourse.set(r.courseId, [...(byCourse.get(r.courseId) ?? []), r.userId]);
  }
  const entries = [...byCourse].map(([courseId, ids]) => [courseId, [...new Set(ids)].sort((a, b) => a.localeCompare(b))] as const);
  const results = useQueries({
    queries: entries.map(([courseId, ids]) => ({
      queryKey: studioKeys.learners(courseId, ids.join(",")),
      queryFn: () => CourseLearnerApi.getSummaries(courseId, ids),
      staleTime: 5 * 60_000,
      retry: false,
    })),
  });
  const people = new Map<string, LearnerSummary>();
  for (const r of results) r.data?.forEach((person, id) => people.set(id, person));
  return { people, failed: results.some((r) => r.isError), retry: () => results.forEach((r) => void r.refetch()) };
}

/** The conditions of each course on the page, to judge a row's lessons, quiz and assignments. */
export function useConditionsByCourse(courseIds: string[]) {
  const ids = [...new Set(courseIds)].sort((a, b) => a.localeCompare(b));
  const results = useQueries({
    queries: ids.map((courseId) => ({
      queryKey: studioKeys.certConditions(courseId),
      queryFn: async ({ signal }: { signal: AbortSignal }) => (await CertificateApi.getConditions(courseId, { signal })).data ?? null,
      staleTime: 60_000,
    })),
  });
  const map = new Map<string, CertificateConditions>();
  results.forEach((r, i) => {
    if (r.data) map.set(ids[i], r.data);
  });
  return map;
}

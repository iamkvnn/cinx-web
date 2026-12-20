import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { InstructorRevenueApi } from "@/shared/api/endpoints/commerce-api";
import { serverDate } from "@/shared/lib/server-date";
import { CategoryApi, CourseApi } from "@/shared/api/endpoints/course-api";
import { CourseCollaboratorApi, InstructorCoursesApi } from "@/shared/api/endpoints/instructor-courses-api";
import {
  COURSE_LIFECYCLES,
  COURSE_ROLES,
  type CourseLifecycle,
  type CourseRole,
  type InstructorCourseListParams,
  type InstructorCourseRow,
  type InstructorCourseSort,
  type SortDir,
} from "@/shared/types";
import { studioKeys } from "../lib/studio-keys";
import { addDays, isoDay } from "../lib/studio-format";
import { downloadBlob } from "@/shared/lib/download";

// ── the list's URL state ──────────────────────────────────────────

export const PAGE_SIZES = [10, 30, 50, 100];
const SORTS: InstructorCourseSort[] = ["date", "learners", "waiting", "title"];

export interface CourseListState {
  tab: "courses" | "invitations";
  q: string;
  lifecycle: CourseLifecycle[];
  role: CourseRole[];
  categoryId: string;
  sort: InstructorCourseSort;
  dir: SortDir;
  page: number;
  size: number;
}

/**
 * ?tab=courses|invitations&q=&lifecycle=…&role=…&category=&sort=&dir=&page=&size=. The studio search sends ?query=
 * (StudioShell), read here as q.
 */
export function parseListState(params: URLSearchParams): CourseListState {
  const page = Number(params.get("page"));
  const size = Number(params.get("size"));
  const sort = params.get("sort") as InstructorCourseSort | null;
  return {
    tab: params.get("tab") === "invitations" ? "invitations" : "courses",
    q: params.get("q") ?? params.get("query") ?? "",
    lifecycle: params.getAll("lifecycle").filter((v): v is CourseLifecycle => (COURSE_LIFECYCLES as string[]).includes(v)),
    role: params.getAll("role").filter((v): v is CourseRole => (COURSE_ROLES as string[]).includes(v)),
    categoryId: params.get("category") ?? "",
    sort: sort && SORTS.includes(sort) ? sort : "date",
    dir: params.get("dir") === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: PAGE_SIZES.includes(size) ? size : 30,
  };
}

export function hasFilters(state: CourseListState) {
  return Boolean(state.q.trim() || state.lifecycle.length || state.role.length || state.categoryId);
}

export function toListParams(state: CourseListState): InstructorCourseListParams {
  return {
    page: state.page,
    size: state.size,
    q: state.q.trim() || undefined,
    lifecycle: state.lifecycle.length ? state.lifecycle : undefined,
    role: state.role.length ? state.role : undefined,
    categoryId: state.categoryId || undefined,
    sort: state.sort,
    dir: state.dir,
  };
}

// ── queries ───────────────────────────────────────────────────────

export function useInstructorCourses(params: InstructorCourseListParams) {
  return useQuery({
    queryKey: studioKeys.courses(JSON.stringify(params)),
    queryFn: ({ signal }) => InstructorCoursesApi.list(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  });
}

/** One course row (§1b); 404 and 403 are not retried, they mean "not yours". */
export function useInstructorCourse(courseId: string) {
  return useQuery({
    queryKey: studioKeys.course(courseId),
    queryFn: async ({ signal }) => (await InstructorCoursesApi.get(courseId, { signal })).data ?? null,
    staleTime: 30_000,
    retry: false,
    enabled: Boolean(courseId),
  });
}

export function useInvitations() {
  return useQuery({
    queryKey: studioKeys.invitations,
    queryFn: async ({ signal }) => (await CourseCollaboratorApi.myInvitations({ signal })).data ?? [],
    staleTime: 60_000,
    retry: false,
  });
}

/** The last 30 days, today included; fixed for the page's lifetime. */
export function useLast30Days() {
  const [range] = useState(() => {
    const today = new Date();
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return { from: isoDay(addDays(end, -29)), to: isoDay(end) };
  });
  return range;
}

/** "Doanh thu 30N": the built revenue report's byCourse (owner-at-sale), merged into the rows the caller owns. */
export function useRevenue30() {
  const { from, to } = useLast30Days();
  return useQuery({
    queryKey: studioKeys.revenue(from, to, "all"),
    queryFn: async ({ signal }) => (await InstructorRevenueApi.getRevenue({ from, to }, { signal })).data ?? null,
    staleTime: 60_000,
    retry: false,
  });
}

/** The catalogue's categories for the Danh mục filter (the key the course editor's routes use). */
export function useCategories() {
  return useQuery({
    queryKey: ["courses", "categories"],
    queryFn: async () => (await CategoryApi.getAllCategories().catch(() => ({ data: [] }))).data ?? [],
    staleTime: 5 * 60_000,
  });
}

/** The SENT notes of the last rejection, under the inbox's key (useReviewNotes) but only fetched when asked for. */
export function useReviewNotesWhen(courseId: string, enabled: boolean) {
  return useQuery({
    queryKey: studioKeys.reviewNotes(courseId),
    queryFn: async ({ signal }) => (await CourseApi.getReviewNotes(courseId, { signal })).data ?? { reason: null, notes: [] },
    staleTime: 60_000,
    retry: false,
    enabled: Boolean(courseId) && enabled,
  });
}

export function useCourseTeam(courseId: string, enabled = true) {
  return useQuery({
    queryKey: studioKeys.team(courseId),
    queryFn: async ({ signal }) => (await CourseCollaboratorApi.list(courseId, { signal })).data ?? [],
    staleTime: 30_000,
    retry: false,
    enabled: Boolean(courseId) && enabled,
  });
}

/**
 * After a lifecycle or team change: the list, the course and its sub-reads, the invitations and the nav counters.
 * The old ["instructor", …] pages share nothing with these keys.
 */
export function useCoursesRefresh() {
  const queryClient = useQueryClient();
  return useCallback(
    (courseId?: string) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: studioKeys.coursesAll }),
        courseId ? queryClient.invalidateQueries({ queryKey: studioKeys.course(courseId) }) : Promise.resolve(),
        queryClient.invalidateQueries({ queryKey: studioKeys.invitations }),
        queryClient.invalidateQueries({ queryKey: studioKeys.inboxAll }),
        queryClient.invalidateQueries({ queryKey: ["studio", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["studio", "revenue"] }),
        queryClient.invalidateQueries({ queryKey: ["studio", "certificates"] }),
      ]),
    [queryClient],
  );
}

// ── rules the UI mirrors (the server decides) ─────────────────────

export const canTeach = (row: Pick<InstructorCourseRow, "myRole">) => row.myRole === "OWNER" || row.myRole === "MANAGER";

/**
 * Why "Xoá vĩnh viễn" is refused, mirroring contract § 8 with what the row carries; null when it looks deletable.
 * A never-published course sent back (NEEDS_FIX on a DRAFT) is deletable too; the server's 409 has the last word.
 */
export function deleteBlock(row: InstructorCourseRow): "HAS_LEARNERS" | "IN_REVIEW" | "WAS_PUBLISHED" | null {
  if (row.lifecycle === "IN_REVIEW") return "IN_REVIEW";
  if (row.publishedAt || row.lifecycle === "LIVE" || row.lifecycle === "ARCHIVED") return "WAS_PUBLISHED";
  if (row.lifecycle !== "DRAFT" && row.lifecycle !== "NEEDS_FIX") return "WAS_PUBLISHED";
  if (row.learners) return "HAS_LEARNERS";
  return null;
}

/** "Nháp" and "Đang soạn" before the first sale: no numbers to show yet. */
export function isFresh(row: InstructorCourseRow) {
  return !row.publishedAt && !row.learners && row.lifecycle !== "LIVE" && row.lifecycle !== "ARCHIVED";
}

// ── formatting ───────────────────────────────────────────────────

/** dd/MM/yyyy in both languages. */
export function fullDate(value: string | null | undefined) {
  if (!value) return null;
  const date = serverDate(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

/** MM/yyyy */
export function monthFullYear(value: string | null | undefined) {
  if (!value) return null;
  const date = serverDate(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

// ── CSV ──────────────────────────────────────────────────────────

/** CSV-escapes a cell and neutralises a leading formula character (the guard of InstructorOverviewService.quote). */
export function csvCell(value: string | number | null | undefined) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const text = value && "=+-@".includes(value[0]) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const body = [header.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");
  // the BOM lets spreadsheet apps read the Vietnamese titles as UTF-8
  const blob = new Blob(["﻿", body], { type: "text/csv;charset=utf-8" });
  downloadBlob(blob, filename);
}

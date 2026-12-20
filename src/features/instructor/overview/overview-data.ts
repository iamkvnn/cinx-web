import { useQuery } from "@tanstack/react-query";
import { InstructorRevenueApi } from "@/shared/api/endpoints/commerce-api";
import { InstructorOverviewApi } from "@/shared/api/endpoints/instructor-api";
import type { InstructorOverview, InstructorRevenueReport } from "@/shared/types";
import { studioKeys } from "../lib/studio-keys";
import { addDays, isoDay, parseDay } from "../lib/studio-format";
import { downloadBlob } from "@/shared/lib/download";

export type Period = "7d" | "30d" | "90d" | "12m";
export const PERIODS: Period[] = ["7d", "30d", "90d", "12m"];

export function parsePeriod(value: string | null): Period {
  return value && (PERIODS as string[]).includes(value) ? (value as Period) : "30d";
}

export interface PeriodRange {
  from: string;
  to: string;
  /** days in the range, both ends included */
  days: number;
  /** 12T is drawn by month, the others by day */
  byMonth: boolean;
}

/** 7N/30N/90N end today; 12T starts on the first day of the month eleven months back. */
export function periodRange(period: Period, today = new Date()): PeriodRange {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let start: Date;
  if (period === "12m") start = new Date(end.getFullYear(), end.getMonth() - 11, 1);
  else start = addDays(end, -(Number.parseInt(period, 10) - 1));
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  return { from: isoDay(start), to: isoDay(end), days, byMonth: period === "12m" };
}

/** The learning part: KPIs, new learners by day, the course table. */
export function useOverview(range: PeriodRange, courseId: string) {
  return useQuery({
    queryKey: studioKeys.overview(range.from, range.to, courseId || "all"),
    queryFn: async ({ signal }) =>
      (await InstructorOverviewApi.getOverview({ from: range.from, to: range.to, courseId: courseId || undefined }, { signal })).data ?? null,
    staleTime: 60_000,
    retry: false,
  });
}

/** The commerce part; fails on its own (?reverr) while the learning part still renders. */
export function useRevenue(range: PeriodRange, courseId: string) {
  return useQuery({
    queryKey: studioKeys.revenue(range.from, range.to, courseId || "all"),
    queryFn: async ({ signal }) =>
      (await InstructorRevenueApi.getRevenue({ from: range.from, to: range.to, courseId: courseId || undefined }, { signal })).data ?? null,
    staleTime: 60_000,
    retry: false,
  });
}

export interface ChartPoint {
  /** yyyy-MM-dd, or yyyy-MM for a month */
  key: string;
  date: Date;
  gross: number;
  net: number;
  learners: number;
}

/** Joins the two series on the day; 12T folds them into months. Missing days count as zero. */
export function chartPoints(range: PeriodRange, overview: InstructorOverview | null | undefined, revenue: InstructorRevenueReport | null | undefined) {
  const learners = new Map((overview?.newLearnersByDay ?? []).map((d) => [d.date, d.count]));
  const money = new Map((revenue?.byDay ?? []).map((d) => [d.date, d]));
  const days: ChartPoint[] = [];
  for (let date = parseDay(range.from); isoDay(date) <= range.to; date = addDays(date, 1)) {
    const key = isoDay(date);
    days.push({ key, date, gross: money.get(key)?.gross ?? 0, net: money.get(key)?.net ?? 0, learners: learners.get(key) ?? 0 });
  }
  if (!range.byMonth) return days;
  const months = new Map<string, ChartPoint>();
  for (const day of days) {
    const key = day.key.slice(0, 7);
    const month = months.get(key) ?? { key, date: new Date(day.date.getFullYear(), day.date.getMonth(), 1), gross: 0, net: 0, learners: 0 };
    month.gross += day.gross;
    month.net += day.net;
    month.learners += day.learners;
    months.set(key, month);
  }
  return [...months.values()];
}

/** The CSV of the period as a download (the endpoint needs the session token). */
export async function downloadOverviewCsv(range: PeriodRange, courseId?: string) {
  const blob = await InstructorOverviewApi.downloadCsv({ from: range.from, to: range.to, courseId: courseId || undefined });
  downloadBlob(blob, `cinx-studio-${range.from}_${range.to}.csv`);
}

export type CourseStatus = "live" | "back" | "wait" | "draft" | "archived";

export function courseStatus(status: string, publishStatus: string | null): CourseStatus {
  if (publishStatus === "REJECTED") return "back";
  if (publishStatus === "WAITING_APPROVAL") return "wait";
  if (status === "ARCHIVED") return "archived";
  if (status === "PUBLISHED" || publishStatus === "PUBLISHED") return "live";
  return "draft";
}

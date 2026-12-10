import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { ChartNoAxesColumn, CloudOff, ExternalLink, RefreshCw, TriangleAlert } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { InstructorRevenueApi } from "@/shared/api/endpoints/commerce-api";
import { InstructorOverviewApi } from "@/shared/api/endpoints/instructor-api";
import { InstructorCoursesApi } from "@/shared/api/endpoints/instructor-courses-api";
import { LearningEngagementStatisticsApi } from "@/shared/api/endpoints/learning-api";
import { groupKey } from "../../lib/kinds";
import { studioKeys, useInbox } from "../../lib/studio-keys";
import { compactVnd, dayMonth, integer, parseDay, percentChange, score } from "../../lib/studio-format";
import { useNow } from "../../lib/use-now";
import { Select, SelectItem } from "@/shared/ui/Field";
import { btn } from "../../ui/classes";
import { useCourseActions } from "../../courses/course-actions";
import { canTeach, fullDate, isFresh } from "../../courses/courses-data";
import { periodRange, type Period } from "../../overview/overview-data";
import { coursePath, useCourse } from "../course-context";
import { EditorOverview } from "./EditorOverview";
import { LessonReach } from "./LessonReach";
import { MetricTabs, type Metric } from "./MetricTabs";
import { StatusCard } from "./StatusCard";
import { WorkCard } from "./WorkCard";

const DAYS = [7, 30, 90] as const;
type Days = (typeof DAYS)[number];

function parseDays(value: string | null): Days {
  const n = Number(value);
  return (DAYS as readonly number[]).includes(n) ? (n as Days) : 30;
}

/**
 * Tổng quan of one course (kz-course): the metric box (two chart tabs, two tiles), the status card by lifecycle,
 * Việc chờ and "Học viên dừng ở đâu". Learning, commerce, engagement and reach load on their own, so one failing
 * leaves the others standing (?parterr). URL: ?days=7|30|90.
 */
export function CourseOverviewPage() {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const course = useCourse();
  const [params, setParams] = useSearchParams();
  const days = parseDays(params.get("days"));
  const [today] = useState(() => new Date());
  const range = periodRange(`${days}d` as Period, today);
  const now = useNow();
  const teach = canTeach(course);
  const owner = course.myRole === "OWNER";
  const fresh = isFresh(course);
  const live = teach && !fresh;
  const [metric, setMetric] = useState<"learners" | "revenue">("learners");
  const actions = useCourseActions();

  const overview = useQuery({
    queryKey: studioKeys.overview(range.from, range.to, course.id),
    queryFn: async ({ signal }) => (await InstructorOverviewApi.getOverview({ from: range.from, to: range.to, courseId: course.id }, { signal })).data ?? null,
    enabled: live,
    staleTime: 60_000,
    retry: false,
  });
  const revenue = useQuery({
    queryKey: studioKeys.revenue(range.from, range.to, course.id),
    queryFn: async ({ signal }) => (await InstructorRevenueApi.getRevenue({ from: range.from, to: range.to, courseId: course.id }, { signal })).data ?? null,
    enabled: live && owner,
    staleTime: 60_000,
    retry: false,
  });
  const engagement = useQuery({
    queryKey: [...studioKeys.course(course.id), "engagement"],
    queryFn: async () => (await LearningEngagementStatisticsApi.getInstructorCourseEngagement(course.id, { groupBy: "DAY" })).data ?? null,
    enabled: live,
    staleTime: 60_000,
    retry: false,
  });
  const reach = useQuery({
    queryKey: studioKeys.reach(course.id),
    queryFn: async ({ signal }) => (await InstructorCoursesApi.lessonReach(course.id, { signal })).data ?? { learners: 0, lessons: [] },
    enabled: live,
    staleTime: 60_000,
    retry: false,
  });
  const inbox = useInbox("");

  if (!teach) return <EditorOverview course={course} />;

  const o = overview.data;
  const r = revenue.data;
  const row = o?.courses.find((c) => c.courseId === course.id);
  const revenueFailed = owner && revenue.isError;
  const selected = owner ? metric : "learners";

  const head = (
    <div className="mb-[18px] flex flex-wrap items-center gap-3">
      <h1 className="m-0 text-[22px] font-bold leading-tight">{t("course.overview.title")}</h1>
      <span className="flex-1" />
      {fresh ? null : (
        <div className="relative grid justify-items-end text-xs font-normal text-fg-subtle">
          <span>{`${dayMonth(parseDay(range.from))} – ${fullDate(parseDay(range.to).toISOString())}`}</span>
          <span className="relative inline-flex items-center">
            <Select
              value={String(days)}
              onValueChange={(v) =>
                setParams(
                  (prev) => {
                    const next = new URLSearchParams(prev);
                    if (v === "30") next.delete("days");
                    else next.set("days", v);
                    return next;
                  },
                  { replace: true, preventScrollReset: true },
                )
              }
              aria-label={t("overview.periodLabel")}
              className="h-6 w-auto gap-1 rounded-sm bg-transparent p-0 text-sm font-semibold shadow-none"
            >
              {DAYS.map((d) => <SelectItem key={d} value={String(d)}>{t("course.overview.days", { n: d })}</SelectItem>)}
            </Select>
          </span>
        </div>
      )}
      <a href={`/courses/${course.id}`} target="_blank" rel="noreferrer" className={btn("ghost")}><ExternalLink aria-hidden />{t("course.overview.preview")}</a>
    </div>
  );

  if (live && overview.isError) {
    return (
      <div className="px-7 pb-10 pt-[18px] max-md:px-4">
        {head}
        <div role="alert" className="grid justify-items-center gap-2.5 px-6 py-20 text-center">
          <CloudOff aria-hidden className="size-10 text-line-strong" strokeWidth={1.5} />
          <b className="text-[17px] font-semibold">{t("course.error.title")}</b>
          <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("course.error.text")}</p>
          <button type="button" onClick={() => void overview.refetch()} className={btn("ghost", "md", "mt-1.5")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </div>
      </div>
    );
  }

  const dash = "—";
  const wait = "…";
  let metrics: Metric[];
  if (fresh) {
    metrics = [
      { key: "learners", label: t("course.overview.newLearners"), value: "0", sub: t("course.overview.notOpen"), tone: "dim", chartable: true },
      { key: "revenue", label: t("course.overview.revenue"), value: owner ? "0 ₫" : dash, sub: owner ? dash : t("course.overview.ownerOnly"), tone: "dim", chartable: owner },
      { key: "completion", label: t("course.overview.completion"), value: dash, sub: dash, tone: "dim", chartable: false },
      { key: "rating", label: t("course.overview.rating"), value: dash, sub: dash, tone: "dim", chartable: false },
    ];
  } else {
    const change = o ? percentChange(o.newLearners, o.newLearnersPrevious) : null;
    const progress = engagement.data?.averageProgressPercent;
    let revenueValue: string;
    let revenueSub: ReactNode;
    if (!owner) {
      revenueValue = dash;
      revenueSub = t("course.overview.ownerOnly");
    } else if (revenue.isPending) {
      revenueValue = wait;
      revenueSub = wait;
    } else if (revenueFailed || !r) {
      revenueValue = dash;
      revenueSub = (
        <button type="button" onClick={(e) => { e.stopPropagation(); void revenue.refetch(); }} className="font-semibold text-warn-strong hover:underline">
          {t("course.overview.revenueError")}
        </button>
      );
    } else {
      revenueValue = `${compactVnd(r.net, t, lang)} ₫`;
      revenueSub = t("course.overview.split", { g: compactVnd(r.gross, t, lang), p: score(r.feePercent, lang) });
    }
    metrics = [
      {
        key: "learners",
        label: t("course.overview.newLearners"),
        value: o ? integer(o.newLearners, lang) : wait,
        sub: !o ? wait : change === null ? dash : `${change >= 0 ? "+" : "−"}${score(Math.abs(change), lang)}% ${t("course.overview.vsPrevious")}`,
        tone: change === null ? undefined : change >= 0 ? "up" : "down",
        chartable: true,
      },
      { key: "revenue", label: t("course.overview.revenue"), value: revenueValue, sub: revenueSub, tone: owner && !revenueFailed ? undefined : "dim", chartable: owner && !revenueFailed },
      {
        key: "completion",
        label: t("course.overview.completion"),
        value: !o ? wait : row?.completionPercent !== null && row?.completionPercent !== undefined ? `${integer(row.completionPercent, lang)}%` : dash,
        sub: engagement.isPending ? wait : progress !== undefined ? t("course.overview.avgProgress", { n: integer(progress, lang) }) : dash,
        chartable: false,
      },
      {
        key: "rating",
        label: t("course.overview.rating"),
        value: !o ? wait : o.rating !== null ? score(o.rating, lang) : dash,
        sub: o ? t("course.overview.ratingCount", { n: integer(o.reviews, lang), count: o.reviews }) : wait,
        chartable: false,
      },
    ];
  }

  const series =
    selected === "revenue"
      ? r ? r.byDay.map((d) => ({ date: d.date, value: d.net })) : null
      : o ? o.newLearnersByDay.map((d) => ({ date: d.date, value: d.count })) : null;
  const format = (v: number) => (selected === "revenue" ? compactVnd(v, t, lang) : integer(v, lang));

  return (
    // pb-24 lets the last controls scroll clear of the fixed Trợ lý launcher
    <div className="px-7 pb-24 pt-[18px] max-md:px-4">
      {head}
      <div className="grid grid-cols-[minmax(0,1fr)_330px] items-start gap-5 max-[1100px]:grid-cols-1">
        <div className="min-w-0">
          <MetricTabs
            metrics={metrics}
            selected={selected}
            series={series}
            onSelect={(key) => setMetric(key === "revenue" ? "revenue" : "learners")}
            format={format}
            counts={selected === "learners"}
            empty={
              fresh ? (
                <div className="grid h-[220px] place-content-center justify-items-center gap-1.5 text-center text-[13px] font-normal text-fg-subtle">
                  <ChartNoAxesColumn aria-hidden className="size-7 text-line-strong" />
                  {t("course.overview.empty")}
                </div>
              ) : undefined
            }
            notice={
              revenueFailed ? (
                <div role="status" className="mx-[18px] mt-3 flex items-center gap-2 rounded-lg bg-warn-subtle px-3 py-2 text-[12.5px] font-medium text-warn-strong [&>svg]:size-3.5 [&>svg]:shrink-0">
                  <TriangleAlert aria-hidden />
                  {t("course.overview.partial")} ·
                  <button type="button" onClick={() => void revenue.refetch()} className="font-semibold text-brand hover:underline">{t("common.retry")}</button>
                </div>
              ) : null
            }
            footer={
              fresh ? null : (
                <Link to={coursePath(course.id, "learners")} className="block px-[18px] pb-3.5 pt-2.5 text-[13px] font-semibold text-brand hover:underline">
                  {t("course.overview.seeLearners")}
                </Link>
              )
            }
          />
          {fresh ? null : (
            <LessonReach
              data={reach.data}
              loading={reach.isPending}
              error={reach.isError}
              onRetry={() => void reach.refetch()}
              questionsHref={(lessonId) => `${coursePath(course.id, "work")}?kind=q&group=${encodeURIComponent(groupKey("QUESTIONS", course.id, lessonId))}`}
            />
          )}
        </div>
        <div className="grid content-start gap-4">
          <StatusCard course={course} now={now} onAction={actions.start} submitting={actions.submitting} />
          {fresh ? null : <WorkCard courseId={course.id} inbox={inbox.data} loading={inbox.isPending} error={inbox.isError} />}
        </div>
      </div>
      {overview.isPending && live ? <span className="sr-only" aria-live="polite">{t("common.loading")}</span> : null}
      {actions.dialogs}
    </div>
  );
}

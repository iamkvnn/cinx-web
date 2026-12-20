import { useState } from "react";
import { useSearchParams } from "react-router";
import { Calendar, Download, Library, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/features/profile/api/queries";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { useInbox } from "../lib/studio-keys";
import { clockTime, dayMonth, parseDay } from "../lib/studio-format";
import { useNow } from "../lib/use-now";
import { Select, SelectItem } from "@/shared/ui/Field";
import { Segmented } from "@/shared/ui/Tabs";
import { ctl } from "../ui/classes";
import { CourseTable } from "./CourseTable";
import { KpiStrip } from "./KpiStrip";
import { chartPoints, downloadOverviewCsv, parsePeriod, periodRange, PERIODS, useOverview, useRevenue, type Period } from "./overview-data";
import { OverviewError, OverviewOnboarding, OverviewSkeleton } from "./OverviewStates";
import { QueueSummary } from "./QueueSummary";
import { RevenueChart, type RevenueMode } from "./RevenueChart";

const ALL_COURSES = "__all__";

/**
 * Tổng quan (/instructor/dashboard, SA2 in sd-studio): the period controls, the KPI strip, revenue and new learners
 * by day, the queue by kind and the course table. Learning (overview) and commerce (revenue) load independently,
 * so each part shows its own error (?overr, ?reverr). URL: ?period=7d|30d|90d|12m&course=<id>.
 */
export function StudioOverviewPage() {
  const { t, i18n } = useTranslation("studio");
  usePageTitle(t("overview.pageTitle"));
  const lang = i18n.language;
  const [params, setParams] = useSearchParams();
  const period = parsePeriod(params.get("period"));
  const courseId = params.get("course") ?? "";
  const now = useNow();
  const [range] = useRangeFor(period);
  const [mode, setMode] = useState<RevenueMode>("net");
  const [exporting, setExporting] = useState(false);
  const addToast = useToastStore((s) => s.addToast);
  const { data: user } = useCurrentUser();

  const overview = useOverview(range, courseId);
  const revenue = useRevenue(range, courseId);
  const inbox = useInbox("");

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  async function exportCsv() {
    setExporting(true);
    try {
      await downloadOverviewCsv(range, courseId);
    } catch {
      addToast(t("overview.csvFailed"), "error");
    } finally {
      setExporting(false);
    }
  }

  // the given name (last word), as the learner pages greet
  const givenName = user?.name?.trim().split(/\s+/).pop() ?? "";
  const o = overview.data;
  const r = revenue.isError ? null : revenue.data;
  const points = chartPoints(range, o, r);
  const courseOptions = inbox.data?.courses.map((c) => ({ id: c.courseId, title: c.title })) ?? o?.courses.map((c) => ({ id: c.courseId, title: c.title })) ?? [];
  const noCourse = o && o.courses.length === 0 && !courseId;
  const empty = Boolean(o && o.newLearners === 0 && (revenue.isError || (r && r.gross === 0)));

  const head = (
    <div className="flex flex-wrap items-end gap-3 pb-4">
      <div className="mr-auto">
        <small className="block text-[11.5px] font-bold uppercase tracking-[.06em] text-fg-subtle">{t("overview.kicker")}</small>
        <h1 className="m-0 mt-1.5 text-[22px] font-extrabold leading-tight tracking-[-0.015em]">
          {givenName ? t("overview.hello", { name: givenName }) : t("overview.helloAnon")}
        </h1>
      </div>
      {noCourse ? null : (
        <>
          <Segmented<Period>
            size="sm"
            aria-label={t("overview.periodLabel")}
            value={period}
            onChange={(p) => setParam("period", p === "30d" ? null : p)}
            options={PERIODS.map((p) => ({ value: p, label: <span title={t(`overview.periodsLong.${p}`)}>{t(`overview.periods.${p}`)}</span> }))}
          />
          <span className={cn(ctl, "hover:bg-surface")}>
            <Calendar aria-hidden />
            {t("overview.range", { from: dayMonth(parseDay(range.from)), to: dayMonth(parseDay(range.to)) })}
          </span>
          <div className={cn(ctl, "max-w-[260px]")}>
            <Library aria-hidden />
            <Select
              size="sm"
              value={courseId || ALL_COURSES}
              onValueChange={(v) => setParam("course", v === ALL_COURSES ? null : v)}
              aria-label={t("overview.courseFilter")}
              className="h-full min-w-0 max-w-[200px] gap-2 bg-transparent px-0 text-xs font-bold shadow-none"
            >
              <SelectItem value={ALL_COURSES}>{t("overview.allCourses")}</SelectItem>
              {courseOptions.map((c) => <SelectItem key={c.id} value={c.id}><span className="block max-w-80 truncate">{c.title}</span></SelectItem>)}
            </Select>
          </div>
          <button type="button" onClick={() => void exportCsv()} disabled={exporting} aria-busy={exporting} className={cn(ctl, "disabled:opacity-60")}>
            {exporting ? <LoaderCircle aria-hidden className="animate-spin" /> : <Download aria-hidden />}
            {t("overview.csv")}
          </button>
        </>
      )}
    </div>
  );

  let body;
  if (overview.isPending) body = <OverviewSkeleton />;
  else if (overview.isError || !o) {
    body = <OverviewError code={toApiError(overview.error)?.code} at={clockTime(new Date(overview.errorUpdatedAt || now).toISOString(), lang)} onRetry={() => void overview.refetch()} />;
  } else if (noCourse) body = <OverviewOnboarding />;
  else {
    body = (
      <>
        <KpiStrip
          overview={o}
          revenue={{ data: r, isPending: revenue.isPending, isError: revenue.isError, retry: () => void revenue.refetch() }}
          days={range.days}
          points={points}
        />
        <div className="mt-4 grid grid-cols-[minmax(0,8fr)_minmax(0,4fr)] items-start gap-4 max-xl:grid-cols-1">
          <RevenueChart
            points={points}
            mode={mode}
            onModeChange={setMode}
            revenue={revenue.isPending ? "loading" : revenue.isError ? "error" : "ok"}
            onRetryRevenue={() => void revenue.refetch()}
            byMonth={range.byMonth}
            empty={empty}
            days={range.days}
            onPickLonger={(p) => setParam("period", p)}
          />
          <QueueSummary inbox={inbox.data} loading={inbox.isPending} error={inbox.isError} courseId={courseId} now={now} />
        </div>
        <CourseTable courses={o.courses} revenue={r ?? null} />
      </>
    );
  }

  return (
    <div className="px-7 pb-14 pt-5 max-md:px-4 [&_p]:font-learn">
      {head}
      {body}
    </div>
  );
}

/** The range of a period, fixed for the page's lifetime (today does not move under an open page). */
function useRangeFor(period: Period) {
  const [today] = useState(() => new Date());
  return [periodRange(period, today)] as const;
}

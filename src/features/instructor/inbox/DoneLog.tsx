import { Link } from "react-router";
import { ArrowLeft, CloudOff, History, RefreshCw } from "lucide-react";
import { Select, SelectItem } from "@/shared/ui/Field";
import { useTranslation } from "react-i18next";
import type { InboxKind, InstructorActivity } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { CHIP_CODES, type KindCode } from "../lib/kinds";
import { clockTime, weekdayDay } from "../lib/studio-format";
import { btn, chip } from "../ui/classes";
import { KindTile } from "../ui/StudioBits";
import { serverDate } from "@/shared/lib/server-date";

const DAY_OPTIONS = [1, 7, 30, 90];

interface DoneLogProps {
  rows: InstructorActivity[] | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  kind: KindCode | null;
  days: number;
  onKind: (kind: KindCode | null) => void;
  onDays: (days: number) => void;
  now: number;
}

/** Where "Xem" opens the lesson, review list, certificate history or the rejected course. */
function viewHref(a: InstructorActivity) {
  const course = `/instructor/courses/${encodeURIComponent(a.courseId)}`;
  const map: Record<InboxKind, string> = {
    GRADING: `${course}/work?done=${encodeURIComponent(a.targetId)}`,
    QUIZ_ESSAYS: `${course}/quizzes?quiz=${encodeURIComponent(a.targetId)}`,
    QUESTIONS: `/learning/${encodeURIComponent(a.courseId)}?lessonId=${encodeURIComponent(a.targetId)}&tab=qna`,
    REVIEWS: `/courses/${encodeURIComponent(a.courseId)}#reviews`,
    CERTIFICATES: `/instructor/certificates?course=${encodeURIComponent(a.courseId)}${a.action === "CERTIFICATE_APPROVED" ? "&status=APPROVED" : a.action === "CERTIFICATE_REJECTED" ? "&status=REJECTED" : ""}`,
    COURSE_REJECTED: `${course}/edit`,
  };
  return map[a.kind] ?? course;
}

/** Đã xử lý (sg-studio ?done): the activity log by day, filterable by kind and period. */
export function DoneLog({ rows, loading, error, onRetry, kind, days, onKind, onDays, now }: DoneLogProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const today = new Date(now).toDateString();
  const yesterday = new Date(now - 86_400_000).toDateString();

  const byDay = new Map<string, InstructorActivity[]>();
  for (const row of rows ?? []) {
    const day = serverDate(row.createdAt).toDateString();
    byDay.set(day, [...(byDay.get(day) ?? []), row]);
  }
  const dayLabel = (day: string, n: number) =>
    day === today
      ? t("done.today", { n })
      : day === yesterday
        ? t("done.yesterday", { n })
        : t("done.day", { date: weekdayDay(new Date(day), lang), n });

  let body;
  if (loading) {
    body = (
      <>
        <Skeleton className="mx-1.5 mb-2 mt-4 h-2.5 w-24" />
        <div className="grid gap-px overflow-hidden rounded-[14px] bg-line shadow-[0_0_0_1px_var(--color-line)]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grid grid-cols-[36px_minmax(0,1fr)_60px] items-center gap-3 bg-surface px-4 py-2.5">
              <Skeleton className="size-9 rounded-[10px]" />
              <span className="grid gap-2"><Skeleton className="h-3 w-2/5" /><Skeleton className="h-2.5 w-3/5" /></span>
              <Skeleton className="h-2.5" />
            </div>
          ))}
        </div>
      </>
    );
  } else if (error) {
    body = (
      <StateCard
        framed
        tone="error"
        icon={<CloudOff />}
        title={t("done.error")}
        actions={<button type="button" onClick={onRetry} className={btn("ghost")}><RefreshCw aria-hidden />{t("common.retry")}</button>}
        className="mt-4"
      />
    );
  } else if (!byDay.size) {
    body = (
      <StateCard
        framed
        icon={<History />}
        title={t("done.empty", { n: days })}
        actions={<Link to="/instructor/inbox" className={btn("primary")}>{t("done.backToQueue")}</Link>}
        className="mt-4"
      />
    );
  } else {
    body = [...byDay.entries()].map(([day, list]) => (
      <section key={day}>
        <h3 className="mx-1.5 mb-1.5 mt-4 text-[11px] font-extrabold uppercase tracking-[.06em] text-fg-muted">
          {dayLabel(day, list.reduce((sum, a) => sum + Math.max(1, a.itemCount), 0))}
        </h3>
        <ul className="m-0 grid list-none gap-px overflow-hidden rounded-[14px] bg-line p-0 shadow-[0_0_0_1px_var(--color-line)]">
          {list.map((a) => {
            const target = a.summary.split(" · ")[0] || a.courseTitle;
            return (
              <li key={a.id}>
                <Link to={viewHref(a)} className="grid grid-cols-[36px_minmax(0,1fr)_auto_40px] items-center gap-3 bg-surface px-4 py-2.5 hover:bg-[#fafafe]">
                  <KindTile kind={a.kind} />
                  <span className="min-w-0">
                    <b className="block truncate text-[13.5px] font-bold">{t(`done.action.${a.action}`, { count: a.itemCount })}</b>
                    <small className="block truncate text-xs font-medium text-fg-subtle">{target === a.courseTitle ? a.courseTitle : `${target} · ${a.courseTitle}`}</small>
                  </span>
                  <span className="text-xs font-bold text-fg-subtle tabular-nums">{clockTime(a.createdAt, lang)}</span>
                  <em className="text-right text-xs font-extrabold not-italic text-brand">{t("done.view")}</em>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ));
  }

  return (
    <div className="px-7 pb-10 pt-[18px] max-md:px-4">
      <div className="mb-2 flex flex-wrap items-center gap-3.5">
        <Link to="/instructor/inbox" className="inline-flex min-h-6 items-center gap-1.5 text-[13px] font-bold text-fg-muted hover:text-fg [&_svg]:size-[15px]">
          <ArrowLeft aria-hidden />
          {t("done.queue")}
        </Link>
        <h2 className="m-0 text-lg font-extrabold">{t("done.title")}</h2>
        <span className="flex-1" />
        <div role="group" aria-label={t("inbox.queue.kinds")} className="flex flex-wrap gap-1">
          {CHIP_CODES.map((code) => (
            <button key={code} type="button" aria-pressed={kind === code} onClick={() => onKind(kind === code ? null : code)} className={cn(chip(kind === code), "h-[26px] rounded-[7px]")}>
              {t(`chip.${code}`)}
            </button>
          ))}
        </div>
        <Select
          size="sm"
          value={String(days)}
          onValueChange={(v) => onDays(Number(v))}
          aria-label={t("done.period")}
          className="h-[30px] w-auto gap-1.5 rounded-lg text-xs font-bold text-fg-muted shadow-none ring-1 ring-inset ring-line"
        >
          {DAY_OPTIONS.map((d) => <SelectItem key={d} value={String(d)}>{d === 1 ? t("done.todayOnly") : t("done.days", { n: d })}</SelectItem>)}
        </Select>
      </div>
      {body}
    </div>
  );
}

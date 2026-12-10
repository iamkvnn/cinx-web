import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InboxGroup, InboxKind, InboxResponse, Urgency } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { KIND_META, URGENCY_BADGE, URGENCY_ORDER } from "../lib/kinds";
import { integer, waitShort } from "../lib/studio-format";
import { KindTile } from "../ui/StudioBits";

const ORDER: InboxKind[] = ["QUESTIONS", "GRADING", "QUIZ_ESSAYS", "REVIEWS", "CERTIFICATES", "COURSE_REJECTED"];

interface Row {
  kind: InboxKind;
  count: number;
  urgency: Urgency;
  oldestAt: string;
}

function summarise(groups: InboxGroup[]): Row[] {
  const rows = new Map<InboxKind, Row>();
  for (const g of groups) {
    const row = rows.get(g.kind);
    if (!row) {
      rows.set(g.kind, { kind: g.kind, count: g.count, urgency: g.urgency, oldestAt: g.oldestAt });
      continue;
    }
    row.count += g.count;
    if (URGENCY_ORDER.indexOf(g.urgency) < URGENCY_ORDER.indexOf(row.urgency)) row.urgency = g.urgency;
    if (g.oldestAt < row.oldestAt) row.oldestAt = g.oldestAt;
  }
  return ORDER.flatMap((k) => (rows.get(k) ? [rows.get(k)!] : []));
}

interface QueueSummaryProps {
  inbox: InboxResponse | null | undefined;
  loading: boolean;
  error: boolean;
  /** The overview's course filter, "" for every course. */
  courseId: string;
  now: number;
}

/** "Cần bạn xử lý": the inbox by kind, each row opening the queue filtered to it. */
export function QueueSummary({ inbox, loading, error, courseId, now }: QueueSummaryProps) {
  const { t, i18n } = useTranslation("studio");
  const groups = (inbox?.groups ?? []).filter((g) => !courseId || g.courseId === courseId);
  const rows = summarise(groups);
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const course = courseId || "all";

  return (
    <section className="flex min-w-0 flex-col rounded-xl bg-surface shadow-[0_0_0_1px_var(--color-line)]">
      <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5">
        <h2 className="m-0 text-sm font-extrabold">{t("overview.queue.title")}</h2>
        {inbox ? <small className="text-xs font-medium text-fg-subtle">{t("overview.queue.count", { n: total })}</small> : null}
        <span className="flex-1" />
        <Link to={`/instructor/inbox?course=${encodeURIComponent(course)}`} className="inline-flex min-h-6 items-center gap-1 text-[12.5px] font-bold text-brand hover:underline [&_svg]:size-3.5">
          {t("overview.queue.open")}
          <ArrowRight aria-hidden />
        </Link>
      </div>
      <div className="flex flex-1 flex-col px-2 pb-2.5 pt-1.5">
        {loading ? (
          <div className="grid gap-3 p-2">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 rounded-lg" />)}
          </div>
        ) : error ? (
          <p className="m-0 p-3 text-[13px] font-semibold text-fg-muted">{t("overview.queue.error")}</p>
        ) : rows.length === 0 ? (
          <p className="m-0 p-3 text-[13px] font-semibold text-fg-muted">{t("overview.queue.empty")}</p>
        ) : (
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {rows.map((row) => (
              <li key={row.kind}>
                <Link
                  to={`/instructor/inbox?course=${encodeURIComponent(course)}&kind=${KIND_META[row.kind].code}`}
                  className="grid grid-cols-[30px_minmax(0,1fr)_auto_auto] items-center gap-2.5 rounded-[10px] px-2 py-2.5 hover:bg-soft"
                >
                  <KindTile kind={row.kind} size={30} />
                  <span className="min-w-0">
                    <b className="block truncate text-[13px] font-bold">{t(`kindLong.${row.kind}`)}</b>
                    <small className="text-[11.5px] font-medium text-fg-subtle">{t("overview.queue.oldest", { wait: waitShort(row.oldestAt, now, t) })}</small>
                  </span>
                  <span className={cn("h-5 whitespace-nowrap rounded-md px-[7px] text-[11px] font-extrabold leading-5", URGENCY_BADGE[row.urgency])}>{t(`sla.${row.urgency}`)}</span>
                  <span className="min-w-[22px] text-right text-[15px] font-extrabold tabular-nums">{integer(row.count, i18n.language)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {inbox ? (
          <div className="mx-2 mt-auto flex items-center justify-between border-t border-line pt-2.5 text-xs font-medium text-fg-subtle">
            <span>{t("overview.queue.doneToday", { n: inbox.doneToday })}</span>
            <Link to="/instructor/inbox/done" className="inline-flex min-h-6 items-center gap-1 font-extrabold text-brand hover:underline [&_svg]:size-3.5">
              {t("overview.queue.seeDone")}
              <ArrowRight aria-hidden />
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}

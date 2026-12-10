import { useState } from "react";
import { Link } from "react-router";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LessonReachResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { integer, score } from "../../lib/studio-format";
import { btn } from "../../ui/classes";

interface LessonReachProps {
  /** rows in course order */
  data: LessonReachResponse | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  /** the footer link to a lesson's questions */
  questionsHref: (lessonId: string) => string;
}

const FIRST = 7;
const ROW = "grid min-h-[42px] grid-cols-[34px_minmax(0,3fr)_minmax(48px,2fr)_56px_160px] items-center py-1.5 gap-3.5 border-t border-line px-[18px] text-[13px] max-md:grid-cols-[28px_minmax(0,1fr)_56px_90px] max-md:[&>.bar]:hidden";

/**
 * "Học viên dừng ở đâu" (Thinkific's engagement report): the share of learners who completed each lesson, in course
 * order, with the change against the lesson before; the biggest drop is red and named in the footer.
 */
export function LessonReach({ data, loading, error, onRetry, questionsHref }: LessonReachProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const [all, setAll] = useState(false);
  const lessons = data?.lessons ?? [];
  const learners = data?.learners ?? 0;

  // the biggest fall from one lesson to the next
  let drop = -1;
  let dropBy = 0;
  for (let i = 1; i < lessons.length; i++) {
    const by = lessons[i - 1].percent - lessons[i].percent;
    if (by > dropBy) {
      dropBy = by;
      drop = i;
    }
  }
  const maxQuestions = Math.max(0, ...lessons.map((l) => l.questionCount));
  const dropped = drop >= 0 ? lessons[drop] : undefined;
  const shown = all ? lessons : lessons.slice(0, FIRST);
  const pct = (v: number) => `${score(v, lang)}%`;

  return (
    <section className="mt-5 rounded-xl shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div className="flex flex-wrap items-baseline gap-2.5 px-[18px] pb-2.5 pt-4">
        <h2 className="m-0 text-[15px] font-semibold">{t("course.reach.title")}</h2>
        {data ? <small className="text-[12.5px] font-normal text-fg-subtle">{t("course.reach.sub", { n: integer(learners, lang), count: learners })}</small> : null}
        <span className="flex-1" />
        {lessons.length > FIRST && !all ? (
          <button type="button" onClick={() => setAll(true)} className="inline-flex min-h-6 items-center text-[12.5px] font-semibold text-brand hover:underline">
            {t("course.reach.all", { n: lessons.length })}
          </button>
        ) : null}
      </div>
      {loading ? (
        <div className="grid gap-2 px-[18px] pb-4">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-7" />)}</div>
      ) : error ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2.5 border-t border-line px-[18px] py-4 text-[13px] font-semibold text-fg-muted">
          {t("course.reach.error")}
          <button type="button" onClick={onRetry} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </p>
      ) : !learners || !lessons.length ? (
        <p className="m-0 border-t border-line px-[18px] py-6 text-[13px] font-medium text-fg-muted">{t("course.reach.empty")}</p>
      ) : (
        <>
          <ol className="m-0 list-none p-0">
            {shown.map((l, i) => {
              const red = i === drop;
              const delta = i > 0 ? l.percent - lessons[i - 1].percent : null;
              return (
                <li key={l.lessonId} className={ROW}>
                  <span className="text-fg-subtle tabular-nums">{l.position}</span>
                  <span className="min-w-0 truncate" title={l.sectionTitle ? `${l.sectionTitle} · ${l.title}` : l.title}>{l.title}</span>
                  <span aria-hidden className="bar block h-1.5 overflow-hidden rounded-full bg-soft">
                    <span className={cn("block h-full rounded-full", red ? "bg-bad" : "bg-brand/40")} style={{ width: `${Math.min(100, Math.max(0, l.percent))}%` }} />
                  </span>
                  <span className={cn("text-right tabular-nums", red && "font-semibold text-bad-strong")}>{pct(l.percent)}</span>
                  <span className={cn("text-right text-xs leading-tight tabular-nums text-fg-subtle", red && "font-semibold text-bad-strong")}>
                    {delta !== null && Math.abs(delta) >= 0.05 ? t("course.reach.delta", { d: `${delta > 0 ? "+" : "−"}${score(Math.abs(delta), lang)}` }) : ""}
                  </span>
                </li>
              );
            })}
          </ol>
          {dropped ? (
            <p className="m-0 border-t border-line px-[18px] pb-3.5 pt-2.5 text-[12.5px] font-normal leading-snug text-fg-muted">
              {dropped.questionCount > 0 && dropped.questionCount === maxQuestions
                ? t("course.reach.drop", { n: dropped.position, d: score(dropBy, lang) })
                : t("course.reach.dropOnly", { n: dropped.position, d: score(dropBy, lang) })}
              {dropped.questionCount > 0 ? (
                <>
                  {" · "}
                  <Link to={questionsHref(dropped.lessonId)} className="whitespace-nowrap font-semibold text-brand hover:underline">
                    {t("course.reach.questions", { n: dropped.questionCount, count: dropped.questionCount })}
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

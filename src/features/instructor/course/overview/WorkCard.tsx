import { Link } from "react-router";
import { Award, ClipboardCheck, MessageCircleQuestionMark, Star, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InboxKind, InboxResponse } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { integer } from "../../lib/studio-format";
import { btn } from "../../ui/classes";
import { coursePath } from "../course-context";

const ROWS: { key: "QUESTIONS" | "GRADING" | "REVIEWS" | "CERTIFICATES"; kinds: InboxKind[]; code: string; icon: LucideIcon }[] = [
  { key: "QUESTIONS", kinds: ["QUESTIONS"], code: "q", icon: MessageCircleQuestionMark },
  { key: "GRADING", kinds: ["GRADING", "QUIZ_ESSAYS"], code: "g", icon: ClipboardCheck },
  { key: "REVIEWS", kinds: ["REVIEWS"], code: "r", icon: Star },
  { key: "CERTIFICATES", kinds: ["CERTIFICATES"], code: "c", icon: Award },
];

interface WorkCardProps {
  courseId: string;
  inbox: InboxResponse | null | undefined;
  loading: boolean;
  error: boolean;
}

/** "Việc chờ" of one course (kz-course): the total, four kinds with their overdue items, and "Mở Việc". */
export function WorkCard({ courseId, inbox, loading, error }: WorkCardProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const groups = (inbox?.groups ?? []).filter((g) => g.courseId === courseId);
  const total = groups.reduce((sum, g) => sum + g.count, 0);
  const work = coursePath(courseId, "work");

  return (
    <section className="rounded-xl p-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
      <h3 className="m-0 mb-1 text-[15px] font-semibold leading-snug">{t("course.workCard.title")}</h3>
      <p className="m-0 text-[12.5px] font-normal leading-normal text-fg-subtle">{t("course.workCard.sub")}</p>
      {loading ? (
        <div className="mt-3 grid gap-2">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-8" />)}</div>
      ) : error ? (
        <p className="m-0 mt-3 text-[13px] font-semibold text-fg-muted">{t("overview.queue.error")}</p>
      ) : (
        <>
          <b className="mb-3 mt-2 block text-[28px] font-semibold leading-none tabular-nums">{integer(total, lang)}</b>
          {ROWS.map((row) => {
            const mine = groups.filter((g) => row.kinds.includes(g.kind));
            const count = mine.reduce((sum, g) => sum + g.count, 0);
            const late = mine.filter((g) => g.urgency === "OVERDUE").reduce((sum, g) => sum + g.count, 0);
            const Icon = row.icon;
            return (
              <Link key={row.key} to={`${work}?kind=${row.code}`} className="flex min-h-10 items-center gap-2.5 border-t border-line text-[13px] font-normal hover:text-brand [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-fg-subtle">
                <Icon aria-hidden />
                {t(`course.workCard.${row.key}`)}
                <span className="flex-1" />
                {late ? <span className="text-xs text-bad-strong">{t("course.workCard.overdue", { n: late })}</span> : null}
                <b className="min-w-5 text-right font-semibold tabular-nums">{integer(count, lang)}</b>
              </Link>
            );
          })}
        </>
      )}
      <Link to={work} className={btn("ghost", "md", "mt-3 w-full")}>{t("course.workCard.open")}</Link>
    </section>
  );
}

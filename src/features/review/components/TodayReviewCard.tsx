import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReviewToday } from "@/shared/types/review";
import { Button } from "@/shared/ui/Button";

// about half a minute a question, rounded up
const minutesFor = (n: number) => Math.max(1, Math.ceil(n / 2));

/** Hôm nay: today's questions as a small deck, the count on its top card. */
export function TodayReviewCard({ queue, due }: { queue: ReviewToday; due: number }) {
  const { t } = useTranslation("review");
  const courses = new Set(queue.items.map((i) => i.courseId)).size;
  return (
    <section aria-label={t("title")} className="flex items-center gap-4 rounded-lg bg-surface p-4 shadow-sm">
      <span aria-hidden className="relative grid h-16 w-14 shrink-0 place-items-center">
        <i className="absolute inset-0 translate-x-1.5 translate-y-1 rotate-6 rounded-md bg-brand-subtle" />
        <i className="absolute inset-0 translate-x-0.5 rotate-2 rounded-md bg-brand/30" />
        <b className="relative grid size-full place-items-center rounded-md bg-brand text-2xl font-extrabold tabular-nums text-on-brand shadow-sm">{due}</b>
      </span>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-base font-bold text-fg">{t("card.title", { count: due })}</p>
        <p className="m-0 text-sm text-fg-muted">{t("v2.card.minutes", { count: minutesFor(due) })}{courses ? <> · {t("v2.card.courses", { count: courses })}</> : null}</p>
      </div>
      <Button asChild variant="tactile" size="sm"><Link to="/review">{t("card.start")}<ArrowRight aria-hidden /></Link></Button>
    </section>
  );
}

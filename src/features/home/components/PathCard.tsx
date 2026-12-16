import { Link } from "react-router";
import { ArrowRight, Flag, MapPin, Route } from "lucide-react";
import { useTranslation } from "react-i18next";
import { dayMonth } from "@/features/my-learning/lib/my-learning-data";
import type { LearningPathResponse, StudyPlan } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { pathStep, type PathStop } from "../lib/home-data";

/** The learner's path in a card: where they are, one segment per course, and the finish date against the plan. */
export function PathCard({ path, stops, plan }: { path: LearningPathResponse | null; stops: PathStop[]; plan: StudyPlan | null }) {
  const { t } = useTranslation("learnerHome");
  if (!path || !stops.length) {
    return (
      <section className="flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-sm">
        <h2 className="m-0 text-lg font-extrabold text-fg">{t("path.title")}</h2>
        <p className="m-0 text-sm font-medium text-fg-muted">{t("path.none")}</p>
        <Button asChild variant="soft" className="mt-auto self-start"><Link to="/learning-paths"><Route aria-hidden />{t("path.noneCta")}</Link></Button>
      </section>
    );
  }
  const at = stops.findIndex((s) => s.state === "current");
  const current = stops[at] ?? stops[stops.length - 1];
  // the same count PathDetail shows: the path's own lessons, not whole courses
  const done = stops.reduce((n, s) => n + s.done, 0), total = stops.reduce((n, s) => n + s.total, 0);
  const step = pathStep(path);
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-sm">
      <header className="flex items-baseline gap-3">
        <h2 className="m-0 text-lg font-extrabold text-fg">{t("path.title")}</h2>
        <span className="text-sm font-semibold text-fg-muted">{t("path.step", step)}</span>
      </header>
      <b className="line-clamp-2 text-base font-bold text-fg">{path.title}</b>
      <div role="img" aria-label={t("path.progressLabel", { path: path.title ?? "" }) + ": " + t("path.progress", { done, total, pct })} className="flex gap-1.5">
        {stops.map((s) => (
          <span key={s.courseId} className="h-2 flex-1 overflow-hidden rounded-full bg-soft">
            <span className={cn("block h-full rounded-full", s.state === "done" ? "bg-pop" : "bg-brand")} style={{ width: `${s.total ? (s.done / s.total) * 100 : 0}%` }} />
          </span>
        ))}
      </div>
      <ul className="m-0 grid list-none gap-1.5 p-0 text-sm font-medium text-fg-muted">
        <li className="flex items-start gap-2"><MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" /><span className="line-clamp-2">{(current.phase || current.title) ? <>{t("path.phase", { phase: current.phase || current.title })} · </> : null}{t("path.progress", { done, total, pct })}</span></li>
        {plan ? (
          <li className="flex items-start gap-2">
            <Flag aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>{t("path.finish", { date: dayMonth(plan.finishDate) })} · <b className={cn("font-bold", plan.lateDays > 0 ? "text-warn-strong" : "text-ok-strong")}>{plan.lateDays > 0 ? t("path.late", { n: plan.lateDays }) : t("path.onTrack")}</b></span>
          </li>
        ) : null}
      </ul>
      <Link to="/learning-paths" className="mt-auto inline-flex min-h-6 items-center gap-1 text-sm font-bold text-brand hover:underline">{t("path.open")}<ArrowRight aria-hidden className="size-4" /></Link>
    </section>
  );
}

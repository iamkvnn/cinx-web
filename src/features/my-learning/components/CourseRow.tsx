import type { CSSProperties } from "react";
import { Link } from "react-router";
import { Play } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { MyCourse } from "@/shared/types/my-learning";
import { finishedOn, percentOf, playerHref, round1, stateOf, tintOf, whenLabel } from "../lib/my-learning-data";
import { DonePill, NewPill } from "./course-bits";

interface CourseRowProps {
  course: MyCourse;
  pathStep?: { step: number; title: string } | null;
}

/** One line per course (the list view): cover · title and topic · progress or status · last studied · one action. */
export function CourseRow({ course, pathStep }: CourseRowProps) {
  const { t } = useTranslation("myLearning");
  const state = stateOf(course);
  const pct = percentOf(course);
  const action = state === "done" ? t("course.review") : state === "new" ? t("course.startShort") : t("course.resume");
  const lead = pathStep ? t("course.path", { step: pathStep.step, path: pathStep.title }) : course.instructor?.name;
  return (
    <div
      className="grid min-h-[72px] grid-cols-[minmax(0,2.6fr)_minmax(0,1.3fr)_minmax(0,1.4fr)_132px] items-center gap-5 px-5 py-2 shadow-[inset_0_1px_0_var(--color-line)] transition-colors hover:bg-[color-mix(in_srgb,var(--tint)_5%,transparent)] max-lg:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_auto]"
      style={{ "--tint": tintOf(course) } as CSSProperties}
    >
      <span className="flex min-w-0 items-center gap-3.5">
        {course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" className="h-[50px] w-[76px] shrink-0 rounded-[11px] object-cover" /> : <span aria-hidden className="h-[50px] w-[76px] shrink-0 rounded-[11px]" style={{ background: "var(--tint)" }} />}
        <span className="flex min-w-0 flex-col gap-1">
          <b className="truncate text-[14.5px] font-extrabold leading-snug text-fg">{course.title}</b>
          <span className="flex items-center gap-1.5 truncate text-xs font-semibold text-fg-subtle">
            <i aria-hidden className="size-[7px] shrink-0 rounded-full" style={{ background: "var(--tint)" }} />
            {[course.category?.name, lead].filter(Boolean).join(" · ")}
          </span>
        </span>
      </span>
      <span>
        {state === "doing" ? (
          <span className="flex items-center gap-2.5 text-[12.5px] font-extrabold text-fg-muted">
            <i role="img" aria-label={t("course.progressLabel", { pct })} className="h-[7px] min-w-8 max-w-[140px] flex-1 overflow-hidden rounded-[7px] bg-soft">
              <b className="block h-full rounded-[7px]" style={{ width: `${pct}%`, background: "var(--tint)" }} />
            </i>
            <span className="shrink-0 whitespace-nowrap">{pct}% · {course.completedItems}/{course.totalItems}</span>
          </span>
        ) : state === "new" ? <NewPill label={t("course.pill.notStarted")} /> : <DonePill course={course} />}
      </span>
      <span className="flex min-w-0 flex-col gap-1 text-[12.5px] font-bold leading-tight text-fg max-lg:hidden">
        {state === "doing" ? (
          <>
            {course.lastActivityAt ? whenLabel(course.lastActivityAt, t) : ""}
            {course.next ? <span className="truncate font-semibold text-fg-muted [&_b]:text-fg"><Trans t={t} i18nKey="course.next" values={{ lesson: course.next.lessonTitle }} components={{ b: <b /> }} /></span> : null}
          </>
        ) : state === "new" ? (
          <>{t("course.notStudied")}<span className="font-semibold text-fg-muted">{t("course.lessons", { n: course.totalItems })}</span></>
        ) : (
          <>
            {t("course.doneMeta", { date: finishedOn(course) })}
            <span className="font-semibold text-fg-muted">{course.avgScore != null ? t("course.score", { score: round1(course.avgScore) }) : t("course.lessons", { n: course.totalItems })}</span>
          </>
        )}
      </span>
      <Link
        to={state === "done" ? `/learning/${course.courseId}` : playerHref(course)}
        aria-label={t("course.actionLabel", { action, title: course.title })}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 justify-self-end rounded-[11px] px-3.5 text-[13px] font-extrabold",
          state === "done" ? "bg-soft text-fg hover:bg-line" : state === "new" ? "bg-pop text-on-pop" : "bg-brand-subtle text-brand hover:bg-[#dcdaf8]",
        )}
      >
        {state !== "done" ? <Play aria-hidden className="size-[13px]" /> : null}{action}
      </Link>
    </div>
  );
}

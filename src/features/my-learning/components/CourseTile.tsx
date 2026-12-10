import type { CSSProperties } from "react";
import { Link } from "react-router";
import { Play } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { MyCourse } from "@/shared/types/my-learning";
import { finishedOn, percentOf, playerHref, round1, stateOf, tintOf } from "../lib/my-learning-data";
import { DarkPill, DonePill, NewPill } from "./course-bits";
import { ProgressRing } from "./ProgressRing";

interface CourseTileProps {
  course: MyCourse;
  pathStep?: { step: number; title: string } | null;
}

/** A course as a cover card with a big ring, its next step and one action (the grid view). */
export function CourseTile({ course, pathStep }: CourseTileProps) {
  const { t } = useTranslation("myLearning");
  const state = stateOf(course);
  const pct = percentOf(course);
  const tint = tintOf(course);
  const action = state === "done" ? t("course.review") : state === "new" ? t("course.start") : t("course.resume");
  return (
    <article
      className="relative overflow-hidden rounded-[22px] bg-surface shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_14px_30px_rgba(20,19,43,.12),0_0_0_1px_var(--color-line)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ "--tint": tint } as CSSProperties}
    >
      <div className="relative aspect-[4/3]">
        {course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" className="block size-full object-cover" /> : <span aria-hidden className="block size-full" style={{ background: tint }} />}
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,color-mix(in_srgb,var(--tint)_70%,rgba(14,12,40,.9)))]" />
        <span className="absolute left-3 top-3 z-[1]">
          {state === "done" ? <DonePill course={course} /> : state === "new" ? <NewPill label={t("course.pill.new")} /> : <DarkPill>{course.category?.name}</DarkPill>}
        </span>
        {pathStep ? (
          <span className="absolute bottom-3 left-3.5 right-[88px] z-[1] truncate text-[11px] font-extrabold tracking-[.04em] text-white/90">
            {t("course.pathCap", { step: pathStep.step, path: pathStep.title.toLocaleUpperCase() })}
          </span>
        ) : null}
        <ProgressRing
          value={pct}
          color={state === "done" ? "var(--color-ok)" : "var(--tint)"}
          label={t("course.progressLabel", { pct })}
          className="absolute -bottom-7 right-3 z-[1] shadow-[0_6px_16px_rgba(20,19,43,.18)]"
          textClassName="text-fg"
        />
      </div>
      <div className="flex flex-col gap-2 p-4">
        <b className="min-h-[2.7em] pr-16 text-[15.5px] font-extrabold leading-snug text-fg">{course.title}</b>
        <span className="text-[12.5px] font-semibold leading-snug text-fg-muted [&_b]:text-fg">
          {state === "doing" && course.next ? <Trans t={t} i18nKey="course.next" values={{ lesson: course.next.lessonTitle }} components={{ b: <b /> }} />
            : state === "new" ? (course.instructor ? t("course.newMeta", { total: course.totalItems, instructor: course.instructor.name }) : t("course.newMetaNoInstructor", { total: course.totalItems }))
            : state === "done" ? <>{t("course.doneMeta", { date: finishedOn(course) })}{course.avgScore != null ? t("course.doneScore", { score: round1(course.avgScore) }) : ""}</>
            : null}
        </span>
        <Link
          to={state === "done" ? `/learning/${course.courseId}` : playerHref(course)}
          aria-label={t("course.actionLabel", { action, title: course.title })}
          className={cn(
            "mt-1 flex h-[42px] items-center justify-center gap-[7px] rounded-[13px] text-[13.5px] font-extrabold",
            state === "done" ? "bg-soft text-fg hover:bg-line" : state === "new" ? "bg-pop text-on-pop" : "bg-brand text-on-brand hover:bg-brand-hover",
          )}
        >
          {state !== "done" ? <Play aria-hidden className="size-3.5" /> : null}{action}
        </Link>
      </div>
    </article>
  );
}

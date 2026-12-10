import type { CSSProperties } from "react";
import { Link } from "react-router";
import { Play, Route } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { MyCourse } from "@/shared/types/my-learning";
import { percentOf, playerHref, tintOf, whenLabel } from "../lib/my-learning-data";
import { DarkPill } from "./course-bits";
import { ProgressRing } from "./ProgressRing";

interface CoursePosterProps {
  course: MyCourse;
  pathStep?: { step: number; title: string } | null;
}

/** A course in progress as a tall cover you press once to resume ("Đang học dở"). */
export function CoursePoster({ course, pathStep }: CoursePosterProps) {
  const { t } = useTranslation("myLearning");
  const pct = percentOf(course);
  const tint = tintOf(course);
  return (
    <Link
      to={playerHref(course)}
      aria-label={t("course.actionLabel", { action: t("course.resume"), title: course.title })}
      className="group relative block h-[340px] overflow-hidden rounded-[26px] text-white shadow-[0_18px_40px_rgba(20,19,43,.16)] transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ "--tint": tint } as CSSProperties}
    >
      {course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" className="absolute inset-0 size-full object-cover" /> : <span aria-hidden className="absolute inset-0" style={{ background: tint }} />}
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,12,40,.05)_25%,color-mix(in_srgb,var(--tint)_45%,rgba(14,12,40,.95))_72%)]" />
      <span className="absolute inset-x-4 top-4 flex items-start justify-between gap-2">
        <DarkPill>{pathStep ? <><Route aria-hidden />{t("course.path", { step: pathStep.step, path: pathStep.title })}</> : course.category?.name}</DarkPill>
        <ProgressRing value={pct} size={56} color="var(--color-pop)" track="rgba(255,255,255,.22)" hole="rgba(14,12,40,.85)" label={t("course.progressLabel", { pct })} textClassName="text-white" />
      </span>
      <span className="absolute inset-x-[18px] bottom-[18px] flex flex-col gap-2">
        {course.lastActivityAt ? <small className="text-[11px] font-extrabold tracking-[.05em] text-pop">{t("rail.studied", { when: whenLabel(course.lastActivityAt, t).toLocaleUpperCase() })}</small> : null}
        <h3 className="m-0 text-xl font-extrabold leading-tight [text-wrap:balance]">{course.title}</h3>
        {course.next ? (
          <span className="text-[13px] font-semibold leading-snug text-white/80 [&_b]:text-white">
            <Trans t={t} i18nKey="rail.next" values={{ lesson: course.next.lessonTitle }} components={{ b: <b /> }} />
          </span>
        ) : null}
        <span className="mt-1 flex items-center gap-3">
          <span className="text-[12.5px] font-bold text-white/75">
            {t("rail.meta2", { ch: course.next?.sectionPosition ?? 1, done: course.completedItems, total: course.totalItems })}
          </span>
          <span aria-hidden className="ml-auto grid size-12 shrink-0 place-items-center rounded-full bg-pop text-on-pop shadow-[0_5px_0_var(--color-pop-depth)]">
            <Play className="ml-0.5 size-5" />
          </span>
        </span>
      </span>
    </Link>
  );
}

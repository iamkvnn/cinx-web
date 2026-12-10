import { Link } from "react-router";
import { Check, Lock, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { type JourneyLesson } from "./course-model";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";


interface LessonRowProps {
  courseId: string;
  lesson: JourneyLesson;
  owned: boolean;
  done: boolean;
  onPreview: (lessonId: string) => void;
  /** The action chip and icon move a little on hover. */
  lively?: boolean;
  /** Inside a chapter card: no dividers, medium weight, inset, so the chapter title leads. */
  nested?: boolean;
}

export function LessonRow({ courseId, lesson, owned, done, onPreview, lively, nested }: LessonRowProps) {
  const { t } = useTranslation("course");
  const Icon = LESSON_KIND_ICON[lesson.kind];
  const meta = [t(`journey.type.${lesson.kind}`), lesson.minutes ? t("journey.minutes", { m: lesson.minutes }) : null].filter(Boolean).join(" · ");
  // below sm the type/minutes line and the action chip drop under the title so it keeps the full column
  const row = cn(
    "grid min-h-12 w-full grid-cols-[30px_minmax(0,1fr)_auto_auto] items-center gap-3 border-0 border-b border-line px-4 text-left text-sm font-semibold leading-snug text-fg last:border-b-0 max-sm:grid-cols-[30px_minmax(0,1fr)_auto] max-sm:py-2.5",
    nested && "min-h-11 border-b-0 px-5 font-medium text-fg-muted",
    lively && "group/row transition-colors duration-fast [&>span:first-child]:transition-transform [&>span:first-child]:duration-fast hover:[&>span:first-child]:scale-110 motion-reduce:[&>span:first-child]:transition-none",
  );
  // inside a chapter card the action stays at the right on a phone too, so the rows keep one rhythm
  const stack = nested ? "max-sm:px-4" : "max-sm:grid-cols-[30px_minmax(0,1fr)]";
  const chipAt = nested ? "" : "max-sm:col-start-2 max-sm:justify-self-start";
  const metaLine = <em className="hidden whitespace-normal text-xs font-semibold not-italic text-fg-subtle max-sm:block">{meta}</em>;
  const metaCell = "whitespace-nowrap text-[12.5px] font-semibold not-italic text-fg-subtle max-sm:hidden";

  if (owned) {
    return (
      <Link to={`/learning/${courseId}?lessonId=${lesson.id}`} className={cn(row, "hover:bg-soft", stack)}>
        <span className={cn("grid size-[30px] place-items-center rounded-[9px]", done ? "bg-pop text-on-pop" : "bg-brand-subtle text-brand")}>
          {done ? <Check aria-hidden className="size-[15px]" /> : <Icon aria-hidden className="size-[15px]" />}
        </span>
        <span className={cn("min-w-0", done && "text-fg-muted")}>{lesson.title}{metaLine}</span>
        <em className={metaCell}>{meta}</em>
        <span className={cn("inline-flex h-[30px] items-center gap-1.5 rounded-full bg-brand-subtle px-3 text-xs font-extrabold text-brand", chipAt)}>
          <Play aria-hidden className="size-3" />{done ? t("journey.rewatch") : t("journey.start")}
        </span>
      </Link>
    );
  }
  if (lesson.preview) {
    return (
      <button type="button" onClick={() => onPreview(lesson.id)} aria-label={t("journey.rowPreview", { title: lesson.title })}
        className={cn(row, "bg-[color-mix(in_srgb,var(--color-pop-subtle)_55%,var(--color-surface))] hover:brightness-[.98]", stack)}>
        <span className="grid size-[30px] place-items-center rounded-[9px] bg-pop text-on-pop"><Icon aria-hidden className="size-[15px]" /></span>
        <span className="min-w-0">{lesson.title}{metaLine}</span>
        <em className={metaCell}>{meta}</em>
        <span className={cn("inline-flex h-[30px] items-center gap-1.5 rounded-full bg-pop px-3 text-xs font-extrabold text-on-pop shadow-[0_3px_0_var(--color-pop-depth)]", chipAt)}>
          <Play aria-hidden className="size-3" />{t("journey.try")}
        </span>
      </button>
    );
  }
  return (
    <div className={cn(row, nested && "max-sm:px-4")} aria-label={t("journey.rowLocked", { title: lesson.title })}>
      <span className="grid size-[30px] place-items-center rounded-[9px] bg-soft text-fg-subtle"><Icon aria-hidden className="size-[15px]" /></span>
      <span className="min-w-0">{lesson.title}{metaLine}</span>
      <em className={metaCell}>{meta}</em>
      <Lock aria-hidden className="size-[15px] text-line-strong" />
    </div>
  );
}

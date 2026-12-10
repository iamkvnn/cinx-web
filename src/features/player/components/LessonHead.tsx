import type { ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";

interface LessonHeadProps {
  lesson: JourneyLesson;
  chapterSize: number;
  /** The completion rule or state, next to the type · minutes */
  rule?: string | null;
  /** Extra actions before prev/next (the article's "Đánh dấu đã đọc") */
  actions?: ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  /** Locked lessons show no nav buttons */
  showNav?: boolean;
  nextIsPrimary?: boolean;
  /** the lesson's media came from an AI build the instructor reviewed and attached */
  aiAssisted?: boolean;
}

/** "CHƯƠNG c · BÀI b/n", the title, type · minutes · completion rule, and Bài trước / Bài tiếp. */
export function LessonHead({ lesson, chapterSize, rule, actions, onPrev, onNext, showNav = true, nextIsPrimary = true, aiAssisted = false }: LessonHeadProps) {
  const { t } = useTranslation("player");
  const ghost = "inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-surface px-3.5 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft disabled:opacity-50";
  const primary = "tactile inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-start gap-4 font-learn">
      <div className="min-w-0">
        <span className="text-[11.5px] font-extrabold tracking-[.05em] text-brand">{t("head.where", { c: lesson.chapter, b: lesson.index, n: chapterSize })}</span>
        <h1 className="m-0 mt-1.5 text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-fg">{lesson.title}</h1>
        <div className="mt-[7px] flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px] font-semibold text-fg-subtle">
          <span>{[t(`head.type.${lesson.kind}`), lesson.minutes ? t("head.minutes", { m: lesson.minutes }) : null].filter(Boolean).join(" · ")}</span>
          {aiAssisted ? <span className="inline-flex items-center gap-1.5 text-ai"><Sparkles aria-hidden className="size-3.5" />{t("studio:lessonAi.aiLabel")}</span> : null}
          {rule ? <span className="inline-flex items-center gap-1.5 text-fg-muted"><Check aria-hidden className="size-3.5 text-brand" />{rule}</span> : null}
        </div>
      </div>
      <span className="flex-1" />
      {showNav ? (
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full [&>*]:whitespace-nowrap">
          {actions}
          <button type="button" onClick={onPrev} disabled={!onPrev} className={ghost}><ChevronLeft aria-hidden className="size-4" />{t("head.prev")}</button>
          <button type="button" onClick={onNext} disabled={!onNext} className={nextIsPrimary ? primary : ghost}>{t("head.next")}<ChevronRight aria-hidden className="size-4" /></button>
        </div>
      ) : null}
    </div>
  );
}

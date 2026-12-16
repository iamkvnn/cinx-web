import type { ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft, PanelLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { JourneyChapter, JourneyLesson } from "@/features/catalog/components/course/course-model";
import { isEmbedded } from "@/shared/config/embed";
import { cn } from "@/shared/lib/utils";
import { markBack } from "@/shared/lib/view-transition";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";

interface PlayerHeaderProps {
  courseTitle: string;
  lesson?: JourneyLesson;
  chapters: JourneyChapter[];
  completed: Set<string>;
  percent: number;
  /** An action beside the progress, such as the way to study this lesson with others. */
  action?: ReactNode;
  /** Shown while the outline is folded: opens it again from the header instead of a tab glued to the edge. */
  onOpenOutline?: () => void;
}

/** The player's own compact header (D46, UI v2): back to "Học tập", where you are, chapter segments, the course ring. */
export function PlayerHeader({ courseTitle, lesson, chapters, completed, percent, action, onOpenOutline }: PlayerHeaderProps) {
  const { t } = useTranslation("player");
  const chapter = lesson ? chapters[lesson.chapter - 1] : undefined;
  return (
    <header className="flex h-[60px] items-center gap-4 bg-surface px-5 font-learn shadow-[0_1px_0_var(--color-line)]">
      {isEmbedded() ? null : (
        <Tooltip content={t("header.toLearning")}>
          <Button asChild variant="ghost" size="sm" className="max-md:w-10 max-md:px-0">
            <Link viewTransition onClick={markBack} to="/my-learning" aria-label={t("header.toLearning")}><ArrowLeft aria-hidden /><span className="max-md:sr-only">{t("header.toLearning")}</span></Link>
          </Button>
        </Tooltip>
      )}
      {onOpenOutline ? (
        <Tooltip content={<span className="flex items-center gap-1.5">{t("header.toggleOutline")}<Kbd>[</Kbd></span>}>
          <Button variant="ghost" size="icon" aria-label={t("header.toggleOutline")} onClick={onOpenOutline}><PanelLeft /></Button>
        </Tooltip>
      ) : null}
      <span className="min-w-0">
        <b className="block truncate text-[14.5px] font-extrabold leading-tight text-fg">{courseTitle}</b>
        {lesson && chapter ? (
          <small className="block truncate text-xs font-semibold text-fg-subtle">
            {fold(chapter.title) && fold(chapter.title) !== fold(t("header.chapter", { c: lesson.chapter }))
              ? t("header.where", { c: lesson.chapter, b: lesson.index, n: chapter.lessons.length, chapter: chapter.title })
              : t("header.whereShort", { c: lesson.chapter, b: lesson.index, n: chapter.lessons.length })}
          </small>
        ) : null}
      </span>
      <span className="flex-1" />
      {action}
      <span className="flex items-center gap-1 max-lg:hidden" aria-hidden>
        {chapters.map((c, k) => {
          const done = c.lessons.filter((l) => completed.has(l.id)).length;
          return (
            <i key={c.id} title={t("header.chapter", { c: k + 1 })} className={cn("relative h-2 w-[46px] overflow-hidden rounded-lg bg-soft", lesson?.chapter === k + 1 && "shadow-[0_0_0_2px_var(--color-brand-subtle)]")}>
              <b className={cn("absolute inset-y-0 left-0", lesson?.chapter === k + 1 ? "bg-brand" : "bg-pop")} style={{ width: `${c.lessons.length ? Math.round((done / c.lessons.length) * 100) : 0}%` }} />
            </i>
          );
        })}
      </span>
      <span
        role="img"
        aria-label={t("header.percent", { x: percent })}
        className="grid size-10 shrink-0 place-items-center rounded-full max-md:hidden"
        style={{ background: `conic-gradient(var(--color-pop) ${percent}%, var(--color-soft) 0)` }}
      >
        <span className="grid size-[30px] place-items-center rounded-full bg-surface text-[10.5px] font-extrabold text-fg">{percent}%</span>
      </span>
    </header>
  );
}

/** Lowercase without diacritics or punctuation, so "Chuong 1" matches the generic "Chương 1". */
function fold(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

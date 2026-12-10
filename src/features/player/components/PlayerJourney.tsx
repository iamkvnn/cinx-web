import { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronsLeft, ChevronUp, Lock, Play, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { sumMinutes, type JourneyChapter, type JourneyLesson } from "@/features/catalog/components/course/course-model";
import { cn } from "@/shared/lib/utils";
import type { LearningItemProgressResponse } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Progress } from "@/shared/ui/Progress";
import { Tooltip } from "@/shared/ui/Tooltip";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";

interface PlayerJourneyProps {
  chapters: JourneyChapter[];
  currentId: string;
  completed: Set<string>;
  items: Map<string, LearningItemProgressResponse>;
  locks: Map<string, string[]>;
  /** Collapses the column (`[`), or closes the sheet. */
  onClose: () => void;
  onOpen: (lessonId: string) => void;
  /** The course's progress, shown at the top. */
  progress: { done: number; total: number; percent: number };
  /** In a sheet the header button reads "close" (X); in the column, "collapse" («). */
  inSheet?: boolean;
}


/**
 * The course outline (D47, UI v2): the course's progress on top, chapters as progress rings, the current chapter open,
 * the current lesson marked by a bar, titles on two lines at most.
 */
export function PlayerJourney({ chapters, currentId, completed, items, locks, onClose, onOpen, progress, inSheet = false }: PlayerJourneyProps) {
  const { t } = useTranslation("player");
  const byId = new Map(chapters.flatMap((c) => c.lessons).map((l) => [l.id, l]));
  const currentChapter = byId.get(currentId)?.chapter ?? 1;
  const [open, setOpen] = useState<Set<number>>(new Set([currentChapter]));
  useEffect(() => { setOpen((s) => new Set(s).add(currentChapter)); }, [currentChapter]);

  const hours = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}′` : ""}` : `${minutes}′`);
  const lockReason = (missing: string[]) =>
    missing.length === 1 ? t("journey.lockLesson", { title: byId.get(missing[0])?.title ?? "" }) : t("journey.lockMany", { n: missing.length });

  function badge(lesson: JourneyLesson) {
    const item = items.get(lesson.id);
    if ((lesson.kind !== "QUIZ" && lesson.kind !== "ASSIGNMENT" && lesson.kind !== "LAB") || !item?.isCompleted) return null;
    const passed = item.isPassed === true;
    return (
      <span className={cn("h-5 whitespace-nowrap rounded-full px-[7px] text-[11px] font-extrabold leading-5", passed ? "bg-ok-subtle text-ok-strong" : "bg-bad-subtle text-bad")}>
        {passed ? t("journey.passed", { s: Math.round((item.score ?? 0) * 10) / 10 }) : t("journey.failed")}
      </span>
    );
  }

  return (
    <nav
      aria-label={t("journey.label")}
      className={cn("min-w-0 overflow-y-auto overflow-x-hidden bg-surface px-3.5 pb-7 pt-[18px] font-learn", inSheet ? "h-full" : "sticky top-[60px] z-[5] h-[calc(100dvh-60px)] shadow-[1px_0_0_var(--color-line)]")}
    >
      <div className="mb-4 grid gap-2.5 px-1">
        <div className="flex items-center gap-2">
          <h2 className="m-0 flex-1 text-sm font-extrabold text-fg">{t("journey.title")}</h2>
          {inSheet ? (
            <Tooltip content={t("journey.close")}>
              <Button variant="ghost" size="iconSm" aria-label={t("journey.close")} onClick={onClose}><X /></Button>
            </Tooltip>
          ) : (
            <Tooltip content={<span className="flex items-center gap-1.5">{t("journey.collapse")}<Kbd>[</Kbd></span>}>
              <Button variant="ghost" size="iconSm" aria-label={t("journey.collapse")} onClick={onClose}><ChevronsLeft /></Button>
            </Tooltip>
          )}
        </div>
        <Progress value={progress.done} max={progress.total || 1} size="sm" label={t("journey.title")} valueText={`${progress.done}/${progress.total} · ${progress.percent}%`} />
      </div>

      <ol className="m-0 list-none p-0">
        {chapters.map((chapter, k) => {
          const number = k + 1;
          const done = chapter.lessons.filter((l) => completed.has(l.id)).length;
          const allDone = chapter.lessons.length > 0 && done === chapter.lessons.length;
          const isCurrent = number === currentChapter;
          const allLocked = chapter.lessons.length > 0 && chapter.lessons.every((l) => locks.has(l.id));
          const isOpen = open.has(number);
          const minutes = sumMinutes(chapter.lessons);
          const ring = chapter.lessons.length ? Math.round((done / chapter.lessons.length) * 360) : 0;
          return (
            <li key={chapter.id} className="relative grid grid-cols-[36px_minmax(0,1fr)] gap-2.5 pb-3">
              <span className="relative grid size-9 place-items-center rounded-full" style={{ background: `conic-gradient(var(--color-pop) ${ring}deg, var(--color-soft) 0)` }}>
                <span className={cn("grid size-7 place-items-center rounded-full text-xs font-extrabold", allDone ? "bg-pop text-on-pop" : isCurrent ? "bg-brand text-on-brand" : "bg-surface text-fg-muted")}>
                  {allDone ? <Check aria-hidden className="size-3.5" /> : allLocked ? <Lock aria-hidden className="size-3.5" /> : number}
                </span>
              </span>
              <div className="min-w-0">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(number)) n.delete(number); else n.add(number); return n; })}
                  className="flex w-full items-start gap-2 pt-[3px] text-left">
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm font-extrabold leading-snug text-fg">{chapter.title}</b>
                    <small className={cn("text-[11.5px] font-semibold", allLocked ? "text-warn-strong" : "text-fg-subtle")}>
                      {allLocked ? t("journey.chapterLocked") : minutes > 0 ? t("journey.chapterMeta", { d: done, n: chapter.lessons.length, time: hours(minutes) }) : t("journey.chapterMetaNoTime", { d: done, n: chapter.lessons.length })}
                    </small>
                  </span>
                  {isOpen ? <ChevronUp aria-hidden className="mt-0.5 size-4 text-fg-subtle" /> : <ChevronDown aria-hidden className="mt-0.5 size-4 text-fg-subtle" />}
                </button>
                {isOpen ? (
                  <ol className="-ml-12 mt-2 grid min-w-0 list-none gap-0.5 p-0 py-1">
                    {chapter.lessons.map((lesson) => {
                      const isDone = completed.has(lesson.id);
                      const missing = locks.get(lesson.id);
                      const now = lesson.id === currentId;
                      const Icon = isDone ? Check : missing ? Lock : now ? Play : LESSON_KIND_ICON[lesson.kind];
                      return (
                        <li key={lesson.id}>
                          <button
                            type="button"
                            onClick={() => onOpen(lesson.id)}
                            aria-current={now ? "step" : undefined}
                            aria-disabled={missing ? true : undefined}
                            className={cn(
                              "grid min-h-[42px] w-full grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-sm py-1.5 pl-4 pr-3.5 text-left text-[13.5px] font-semibold leading-snug",
                              now ? "bg-brand-subtle shadow-[inset_3px_0_0_var(--color-brand)]" : "hover:bg-soft",
                              missing && !now && "text-fg-subtle",
                            )}
                          >
                            <span className={cn("grid size-[26px] place-items-center rounded-lg", isDone ? "bg-pop text-on-pop" : now ? "bg-brand text-on-brand" : "bg-soft text-fg-subtle")}>
                              <Icon aria-hidden className="size-3.5" />
                            </span>
                            <span className={cn("min-w-0", now && "font-extrabold text-brand", isDone && !now && "text-fg-muted")}>
                              <span className="line-clamp-2">{lesson.title}</span>
                              {missing ? <small className="mt-0.5 block text-[11.5px] font-semibold text-warn-strong">{lockReason(missing)}</small> : null}
                            </span>
                            {now ? (
                              lesson.minutes ? <em className="text-xs font-bold not-italic text-brand">{t("journey.minutes", { m: lesson.minutes })}</em> : <span />
                            ) : badge(lesson) ?? (lesson.minutes ? <em className="text-[11.5px] font-semibold not-italic text-fg-subtle">{t("journey.minutes", { m: lesson.minutes })}</em> : <span />)}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

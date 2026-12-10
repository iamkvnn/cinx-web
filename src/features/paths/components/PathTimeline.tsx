import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Check, ChevronDown, CirclePlay, Lock, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { Stage, StageLesson } from "../lib/paths-data";
import "./paths.css";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";

interface PathTimelineProps {
  stages: Stage[];
  title: string;
  count: string;
  /** "BẠN Ở ĐÂY", "BÀI ĐẦU TIÊN", or null for a draft (no playable row) */
  hereLabel: string | null;
  /** price text per stage index, for locked stages */
  priceOf?: (stageIndex: number) => string | null;
  onPlay?: (lesson: StageLesson) => void;
}

export interface PathTimelineHandle {
  /** Scroll to a stage, unfold it and flash it (a billboard was clicked). */
  focusStage: (index: number) => void;
}


/** Every lesson of the path as a vertical timeline by stage; finished stages start folded. */
export const PathTimeline = forwardRef<PathTimelineHandle, PathTimelineProps>(function PathTimeline(
  { stages, title, count, hereLabel, priceOf, onPlay },
  ref,
) {
  const { t } = useTranslation("paths");
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [flash, setFlash] = useState<number | null>(null);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);

  useImperativeHandle(ref, () => ({
    focusStage(index) {
      setOpen((prev) => new Set(prev).add(index));
      setFlash(null);
      requestAnimationFrame(() => {
        setFlash(index);
        const node = nodes.current[index];
        node?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        node?.focus({ preventScroll: true });
      });
    },
  }));

  // the first unfinished lesson of an owned stage is "here"
  let hereTaken = hereLabel == null;

  return (
    <section aria-label={title} className="rounded-3xl bg-surface px-5 pb-3 pt-2 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
      <h2 className="mb-1 mt-3 flex items-center gap-2.5 text-[17px] font-extrabold leading-normal">
        {title}
        <small className="text-[12.5px] font-bold text-fg-subtle">{count}</small>
        <span className="flex-1" />
        <button type="button" onClick={() => setOpen(new Set(stages.map((_, i) => i)))} className="min-h-6 text-[13px] font-extrabold text-brand">
          {t("timeline.openAll")}
        </button>
      </h2>
      {stages.map((stage, i) => {
        const done = stage.lessons.filter((l) => l.done).length;
        const full = stage.lessons.length > 0 && done === stage.lessons.length;
        const folded = full && !open.has(i);
        const price = !stage.entitled ? priceOf?.(i) ?? null : null;
        return (
          <div
            key={`${stage.courseId}-${i}`}
            ref={(node) => {
              nodes.current[i] = node;
            }}
            tabIndex={-1}
            id={`path-stage-${i}`}
            className={cn("ptl__stage -mx-2 grid scroll-mt-4 grid-cols-[56px_minmax(0,1fr)] gap-4 rounded-2xl px-2 py-4 outline-none [&+&]:shadow-[inset_0_1px_0_var(--color-line)]", flash === i && "is-flash")}
          >
            <span className={cn("relative size-14 overflow-hidden rounded-[18px] bg-soft", full && "shadow-[inset_0_0_0_3px_var(--color-pop)]")}>
              {stage.cover ? <img src={stage.cover} alt="" className={cn("size-full object-cover", !stage.entitled && "grayscale")} /> : null}
              <b className="absolute left-1 top-1 grid size-[22px] place-items-center rounded-full bg-white text-[11px] font-extrabold text-ink">{i + 1}</b>
            </span>
            <div className="min-w-0">
              <h3 className="mt-1 flex flex-wrap items-center gap-2.5 text-[15.5px] font-extrabold leading-snug">
                {stage.courseTitle}
                <small className="text-xs font-bold text-fg-subtle">{t("scene.lessons", { done, total: stage.lessons.length })}</small>
                {full ? (
                  <span className="inline-flex h-6 items-center gap-1 rounded-full bg-pop-subtle px-2.5 text-[11px] font-extrabold text-on-pop [&_svg]:size-3"><Check />{t("timeline.done")}</span>
                ) : null}
                {!stage.entitled ? (
                  <span className="inline-flex h-6 items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 text-[11px] font-extrabold text-[#b45309] [&_svg]:size-3"><Lock />{t("timeline.locked", { price: price ?? "" })}</span>
                ) : null}
                {full ? (
                  <button type="button" aria-expanded={!folded} onClick={() => setOpen((prev) => { const next = new Set(prev); if (next.has(i)) next.delete(i); else next.add(i); return next; })} className="ml-auto inline-flex min-h-6 items-center gap-1 text-xs font-extrabold text-brand [&_svg]:size-3.5">
                    {t("timeline.show", { count: stage.lessons.length })}
                    <ChevronDown className={cn("transition-transform", !folded && "rotate-180")} />
                  </button>
                ) : null}
              </h3>
              {folded ? null : (
                <ol className="mt-2.5 flex flex-col">
                  {stage.lessons.map((lesson) => {
                    const Icon = LESSON_KIND_ICON[lesson.type ?? "VIDEO"] ?? CirclePlay;
                    if (!hereTaken && !lesson.done && stage.entitled) {
                      hereTaken = true;
                      return (
                        <li key={lesson.lessonId} className="ptl__row my-1 grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] bg-brand/5 py-2.5 pl-0 pr-3 shadow-[inset_0_0_0_1.5px_var(--color-brand)]">
                          <span className="relative z-[1] grid size-6 place-items-center rounded-full bg-brand text-on-brand shadow-[0_0_0_4px_var(--color-brand-subtle)] [&_svg]:size-3"><Play /></span>
                          <span className="min-w-0">
                            <em className="text-[11px] font-extrabold not-italic tracking-[.06em] text-brand">{hereLabel}</em>
                            <b className="block truncate text-[13.5px] font-extrabold">{lesson.title}</b>
                          </span>
                          <button type="button" onClick={() => onPlay?.(lesson)} className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-brand px-3 text-[12.5px] font-extrabold text-on-brand [&_svg]:size-3.5">
                            <Play />{t("timeline.play", { minutes: lesson.minutes })}
                          </button>
                        </li>
                      );
                    }
                    return (
                      <li key={lesson.lessonId} className={cn("ptl__row grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 py-2 pr-2.5 text-[13.5px] font-semibold", lesson.done && "is-done")}>
                        <span className={cn("relative z-[1] grid size-6 place-items-center rounded-full bg-surface text-fg-subtle shadow-[inset_0_0_0_2px_var(--color-line-strong)] [&_svg]:size-3", lesson.done && "bg-pop text-on-pop shadow-none")}>
                          {lesson.done ? <Check /> : !stage.entitled ? <Lock /> : <Icon />}
                        </span>
                        <span className={cn("truncate", (lesson.done || !stage.entitled) && "text-fg-subtle")}>{lesson.title}</span>
                        <small className="text-xs font-bold text-fg-subtle">{t("timeline.minutes", { minutes: lesson.minutes })}</small>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
});

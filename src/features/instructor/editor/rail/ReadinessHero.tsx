import { useEffect, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseReadiness } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { TYPE_ICON } from "../editor-model";

interface ReadinessHeroProps {
  readiness: CourseReadiness | null | undefined;
  done: number;
  total: number;
  ready: boolean;
  onOpenLesson: (lessonId: string) => void;
  onQueue?: () => void;
}

const R = 26;
const C = 2 * Math.PI * R;

/**
 * The readiness card: a ring that fills on arrival and turns into a tick when everything is in,
 * and each missing lesson named with a way to open it, plus the queue that walks through them.
 */
export function ReadinessHero({ readiness, done, total, ready, onOpenLesson, onQueue }: ReadinessHeroProps) {
  const { t } = useTranslation("studio");
  // the ring starts empty and fills once mounted, so the fill reads as progress, not as decoration
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(total ? done / total : 0));
    return () => cancelAnimationFrame(id);
  }, [done, total]);
  const lessonsMissing = readiness ? readiness.totalLessons - readiness.readyLessons : 0;
  const empty = (readiness?.problems ?? []).filter((p) => p.code === "LESSON_EMPTY" && p.lessonId);

  return (
    <section aria-label={t("editor.rail.title")} className="mb-3 rounded-md bg-surface p-4 shadow-xs ring-1 ring-line">
      <div className="flex items-center gap-3.5">
        <span role="img" aria-label={t("editor.rail.ringLabel", { done, total })} className="relative grid size-16 shrink-0 place-items-center">
          <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r={R} fill="none" stroke="var(--color-line)" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r={R}
              fill="none"
              stroke={ready ? "var(--color-ok)" : "var(--color-brand)"}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - shown)}
              className="transition-[stroke-dashoffset,stroke] duration-slow ease-standard motion-reduce:transition-none"
            />
          </svg>
          {ready ? (
            <span className="grid size-9 place-items-center rounded-full bg-ok text-white animate-pop-in motion-reduce:animate-none [&_svg]:size-5"><Check aria-hidden strokeWidth={3} /></span>
          ) : (
            <b className="text-sm font-bold tabular-nums">{done}/{total}</b>
          )}
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-base font-bold leading-snug">{ready ? t("editor.rail.ready") : t("editor.rail.v2.remaining", { count: total - done })}</h2>
          <p className="m-0 mt-0.5 text-xs leading-snug text-fg-muted">{t("editor.rail.sub")}</p>
        </div>
      </div>

      {empty.length ? (
        <div className="mb-1.5 mt-4 flex flex-wrap items-center gap-x-2">
          <b className="whitespace-nowrap text-sm font-semibold">{t("editor.rail.v2.missingCount", { count: lessonsMissing })}</b>
          {onQueue ? <button type="button" onClick={onQueue} className="ml-auto inline-flex h-8 shrink-0 items-center rounded-sm px-2 text-sm font-semibold text-brand hover:bg-brand-subtle">{t("editor.rail.queue")}</button> : null}
        </div>
      ) : null}
      {empty.length ? (
        <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0">
          {empty.slice(0, 3).map((p) => {
            const Icon = TYPE_ICON[p.lessonType ?? "VIDEO"];
            return (
              <li key={p.lessonId} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onOpenLesson(p.lessonId!)}
                  className={cn("group flex min-h-11 w-full items-center gap-2.5 rounded-md bg-warn-subtle/60 px-2.5 text-left text-sm text-fg transition-colors duration-fast hover:bg-warn-subtle", "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30")}
                >
                  <Icon aria-hidden className="size-4 shrink-0 text-warn-strong" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.lessonTitle}</span>
                    <span className="block text-xs text-fg-muted">{t(`editor.rail.v2.missing.${p.lessonType ?? "VIDEO"}`)}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-subtle transition-colors duration-fast group-hover:text-warn-strong" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

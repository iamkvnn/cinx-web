import { Check, Lock, Play } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";
import { cn } from "@/shared/lib/utils";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";


interface LockedLessonProps {
  lesson: JourneyLesson;
  prerequisites: { lesson: JourneyLesson; done: boolean }[];
  onOpen: (lessonId: string) => void;
}

/** What opens a lesson locked by prerequisites ("Hoàn thành là mở": submitted counts). */
export function LockedLesson({ lesson, prerequisites, onOpen }: LockedLessonProps) {
  const { t } = useTranslation("player");
  const firstOpen = prerequisites.find((p) => !p.done);
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-[22px] bg-surface px-7 py-9 text-center font-learn shadow-[0_0_0_1px_var(--color-line)]">
      <span className="grid size-14 place-items-center rounded-[18px] bg-brand-subtle text-brand"><Lock aria-hidden className="size-[26px]" /></span>
      <h2 className="m-0 mt-1 text-[22px] font-extrabold">{t("locked.title")}</h2>
      <p className="m-0 max-w-[520px] text-[14.5px] font-medium leading-relaxed text-fg-muted">
        <Trans t={t} i18nKey="locked.text" values={{ title: lesson.title }} components={{ b: <b className="text-fg" /> }} />
      </p>
      <ul className="m-0 my-2 w-full max-w-[520px] list-none overflow-hidden rounded-2xl p-0 text-left shadow-[0_0_0_1px_var(--color-line)]">
        {prerequisites.map(({ lesson: p, done }) => {
          const Icon = LESSON_KIND_ICON[p.kind];
          return (
            <li key={p.id} className="border-b border-line last:border-b-0">
              <button type="button" onClick={() => onOpen(p.id)} className={cn("grid min-h-[46px] w-full grid-cols-[28px_1fr_auto] items-center gap-2.5 px-3.5 text-left text-sm font-bold hover:bg-soft", done && "text-fg-muted")}>
                <span className={cn("grid size-7 place-items-center rounded-[9px]", done ? "bg-pop text-on-pop" : "bg-soft text-fg-subtle")}>
                  {done ? <Check aria-hidden className="size-3.5" /> : <Icon aria-hidden className="size-3.5" />}
                </span>
                {p.title}
                <em className="text-xs font-semibold not-italic text-fg-subtle">{done ? t("locked.done") : [t(`head.type.${p.kind}`), p.minutes ? t("head.minutes", { m: p.minutes }) : null].filter(Boolean).join(" · ")}</em>
              </button>
            </li>
          );
        })}
      </ul>
      {firstOpen ? (
        <button type="button" onClick={() => onOpen(firstOpen.lesson.id)} className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover">
          <Play aria-hidden className="size-4" />{t("locked.go", { title: firstOpen.lesson.title })}
        </button>
      ) : null}
    </div>
  );
}

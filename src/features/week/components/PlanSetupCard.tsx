import { useState } from "react";
import { Flag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLearningProfile } from "@/features/profile/api/queries";
import type { UpsertStudyPlan } from "@/shared/types/study-plan";
import { fullDate } from "../lib/dates";
import { isPlanValid, usePlanPreview } from "../lib/plan";
import { PlanFields } from "./PlanFields";

interface PlanSetupCardProps {
  pathTitle?: string | null;
  courses: { id: string; title: string }[];
  saving: boolean;
  onCreate: (value: UpsertStudyPlan) => void;
}

/** First-time setup (noplan): the same fields as the settings dialog, inside the page. */
export function PlanSetupCard({ pathTitle, courses, saving, onCreate }: PlanSetupCardProps) {
  const { t } = useTranslation("week");
  const [draft, setDraft] = useState<UpsertStudyPlan>(() => ({
    source: pathTitle ? "PATH" : "COURSES",
    courseIds: pathTitle ? [] : courses.slice(0, 3).map((c) => c.id),
    freeDays: [1, 2, 4, 5, 6],
    minutesPerDay: 30,
  }));
  // the learner's own daily time from their learning profile, until they pick another
  const profileMinutes = useLearningProfile().data?.minutesPerDay ?? null;
  const [minutesPicked, setMinutesPicked] = useState(false);
  const value = !minutesPicked && profileMinutes ? { ...draft, minutesPerDay: profileMinutes } : draft;
  const setValue = (next: UpsertStudyPlan) => {
    if (next.minutesPerDay !== value.minutesPerDay) setMinutesPicked(true);
    setDraft(next);
  };
  const { preview, pending } = usePlanPreview(value, true);
  const valid = isPlanValid(value);

  return (
    <section className="mt-5 rounded-[22px] bg-surface p-6 font-learn shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
      <h2 className="m-0 text-[22px] font-extrabold leading-snug tracking-[-0.01em] text-fg">{t("setup.title")}</h2>
      <p className="m-0 mt-1.5 text-[14.5px] leading-relaxed text-fg-muted">{t("setup.text")}</p>
      <PlanFields value={value} onChange={setValue} pathTitle={pathTitle} courses={courses} />
      <div aria-live="polite" className="mt-5 flex flex-wrap items-center gap-3.5 rounded-2xl bg-pop-subtle px-4 py-3.5 text-on-pop">
        <Flag aria-hidden className="size-[22px] shrink-0" />
        <span className={pending ? "opacity-60" : undefined}>
          {preview && preview.remainingLessons === 0 ? (
            // nothing left to place: finishDate is the day the last lesson was done, not an estimate
            <b className="block text-base font-extrabold leading-tight">{t("setup.allDone")}</b>
          ) : preview ? (
            <>
              <b className="block text-base font-extrabold leading-tight">{t("setup.estimate", { date: fullDate(preview.finishDate) })}</b>
              <small className="text-[12.5px] font-semibold opacity-80">
                {t("setup.estimateMeta", { h: Math.max(1, Math.round(preview.remainingMinutes / 60)), d: value.freeDays.length, m: value.minutesPerDay })}
              </small>
            </>
          ) : (
            <b className="text-sm font-bold">{value.freeDays.length === 0 ? t("setup.needDay") : !valid ? t("setup.needCourse") : "…"}</b>
          )}
        </span>
        <span className="flex-1" />
        <button
          type="button"
          disabled={!valid || saving}
          onClick={() => onCreate(value)}
          className="tactile inline-flex h-12 items-center rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60"
        >
          {t("setup.create")}
        </button>
      </div>
    </section>
  );
}

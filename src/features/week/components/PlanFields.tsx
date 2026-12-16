import { useTranslation } from "react-i18next";
import type { UpsertStudyPlan } from "@/shared/types/study-plan";
import { cn } from "@/shared/lib/utils";
import { MINUTE_CHOICES } from "../lib/plan";

interface PlanFieldsProps {
  value: UpsertStudyPlan;
  onChange: (value: UpsertStudyPlan) => void;
  /** The active personal path; PATH is unavailable without one. */
  pathTitle?: string | null;
  /** Owned courses, for source COURSES. */
  courses: { id: string; title: string }[];
}

/** Settings shared by the first-time setup card and the settings dialog. */
export function PlanFields({ value, onChange, pathTitle, courses }: PlanFieldsProps) {
  const { t } = useTranslation("week");
  const short = t("week.days", { returnObjects: true }) as string[];
  const set = (patch: Partial<UpsertStudyPlan>) => onChange({ ...value, ...patch });
  const picked = value.courseIds ?? [];

  const sourceCard = (source: "PATH" | "COURSES", title: string, meta: string, disabled = false) => {
    const on = value.source === source;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        disabled={disabled}
        onClick={() => set({ source })}
        className={cn(
          "flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
          on ? "bg-[color-mix(in_srgb,var(--color-brand-subtle)_45%,var(--color-surface))] shadow-[0_0_0_2px_var(--color-brand)]" : "shadow-[0_0_0_1.5px_var(--color-line)] hover:shadow-[0_0_0_1.5px_var(--color-line-strong)]",
        )}
      >
        <span aria-hidden className={cn("size-[18px] shrink-0 rounded-full", on ? "shadow-[inset_0_0_0_5px_var(--color-brand)]" : "shadow-[inset_0_0_0_2px_var(--color-line-strong)]")} />
        <span className="min-w-0">
          <b className="block truncate text-[14.5px] font-extrabold leading-snug text-fg">{title}</b>
          <small className="text-[12.5px] font-semibold text-fg-subtle">{meta}</small>
        </span>
      </button>
    );
  };

  return (
    <div className="font-learn">
      <fieldset className="m-0 mt-5 border-0 p-0">
        <legend className="mb-2.5 text-[13px] font-extrabold tracking-[.04em] text-fg-subtle">{t("setup.source")}</legend>
        <div role="radiogroup" className="grid grid-cols-2 gap-2.5 max-sm:grid-cols-1">
          {sourceCard("PATH", pathTitle ? t("setup.sourcePath", { path: pathTitle }) : t("setup.sourceNoPath"), t("setup.sourcePathMeta"), !pathTitle)}
          {sourceCard("COURSES", t("setup.sourceCourses"), t("setup.sourceCoursesMeta", { n: courses.length }), courses.length === 0)}
        </div>
      </fieldset>

      {value.source === "COURSES" ? (
        <fieldset className="m-0 mt-4 border-0 p-0">
          <legend className="mb-2 text-[13px] font-semibold text-fg-muted">{t("setup.pickCourses")}</legend>
          <div className="flex flex-wrap gap-2">
            {courses.map((course) => {
              const order = picked.indexOf(course.id);
              return (
                <button
                  key={course.id}
                  type="button"
                  aria-pressed={order >= 0}
                  disabled={order < 0 && picked.length >= 12}
                  title={order < 0 && picked.length >= 12 ? t("setup.pickLimit") : undefined}
                  onClick={() => set({ courseIds: order >= 0 ? picked.filter((id) => id !== course.id) : [...picked, course.id].slice(0, 12) })}
                  className={cn("inline-flex h-10 max-w-[280px] items-center gap-2 rounded-xl px-3 text-[13px] font-bold", order >= 0 ? "bg-brand-subtle text-brand" : "bg-soft text-fg-muted hover:text-fg", "disabled:opacity-50")}
                >
                  {order >= 0 ? <b className="grid size-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] text-on-brand">{order + 1}</b> : null}
                  <span className="truncate">{course.title}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <fieldset className="m-0 mt-5 border-0 p-0">
        <legend className="mb-2.5 text-[13px] font-extrabold tracking-[.04em] text-fg-subtle">{t("setup.freeDays")}</legend>
        <div className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-7 max-sm:gap-1.5">
          {short.map((label, index) => {
            const iso = index + 1;
            const on = value.freeDays.includes(iso);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                onClick={() => set({ freeDays: on ? value.freeDays.filter((d) => d !== iso) : [...value.freeDays, iso].sort((a, b) => a - b) })}
                className={cn("grid h-11 w-[52px] place-items-center rounded-xl text-sm font-extrabold transition max-sm:w-auto", on ? "bg-brand text-on-brand shadow-[0_3px_0_var(--color-brand-depth)]" : "bg-soft text-fg-muted hover:text-fg")}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="m-0 mt-5 border-0 p-0">
        <legend className="mb-2.5 text-[13px] font-extrabold tracking-[.04em] text-fg-subtle">{t("setup.perDay")}</legend>
        <div role="radiogroup" className="flex flex-wrap gap-2">
          {MINUTE_CHOICES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={value.minutesPerDay === m}
              onClick={() => set({ minutesPerDay: m })}
              className={cn("grid h-11 place-items-center rounded-xl px-4 text-sm font-extrabold transition", value.minutesPerDay === m ? "bg-brand text-on-brand shadow-[0_3px_0_var(--color-brand-depth)]" : "bg-soft text-fg-muted hover:text-fg")}
            >
              {t("setup.minutes", { m })}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

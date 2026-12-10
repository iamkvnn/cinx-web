import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { OUTCOME_MAX, filledOutcomes, type CourseForm, type CourseFormErrors } from "../lib/course-form";
import { Card } from "../ui/fields";

/** Học viên sẽ học được gì (ew-editor ?cover, ?goalserr): 1–5 lines of at most 120 characters, with the buyer's preview. */
export function GoalsCard({ form, errors, onChange }: { form: CourseForm; errors: CourseFormErrors; onChange: (patch: Partial<CourseForm>) => void }) {
  const { t } = useTranslation("studio");
  const filled = filledOutcomes(form);
  const first = errors.outcomes[0];
  const preview = filled.length ? filled : [t("editor.intro.goalsPreviewEmpty")];

  return (
    <Card title={t("editor.intro.goals")} note={t("editor.intro.goalsCount", { n: filled.length })}>
      <div className="@container">
      <div className="grid grid-cols-1 items-start gap-[18px] @2xl:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          {form.outcomes.map((line, index) => {
            const over = line.trim().length > OUTCOME_MAX;
            return (
              <div
                key={index}
                className={cn(
                  "mb-2 grid min-h-[42px] grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-[9px] px-3 max-@sm:grid-cols-[16px_minmax(0,1fr)] max-@sm:py-1 shadow-[inset_0_0_0_1px_var(--color-line-strong)] focus-within:shadow-[inset_0_0_0_1.5px_var(--color-brand)]",
                  !line && "bg-canvas shadow-[inset_0_0_0_1px_var(--color-line)]",
                  over && "shadow-[inset_0_0_0_1.5px_var(--color-bad)] focus-within:shadow-[inset_0_0_0_1.5px_var(--color-bad)]",
                )}
              >
                <span aria-hidden className="w-4 text-xs font-medium text-fg-subtle">{index + 1}</span>
                <input
                  value={line}
                  onChange={(e) => onChange({ outcomes: form.outcomes.map((l, i) => (i === index ? e.target.value : l)) })}
                  placeholder={t("editor.intro.goalPlaceholder")}
                  aria-label={t("editor.intro.goalLabel", { n: index + 1 })}
                  aria-invalid={over || undefined}
                  aria-describedby={first ? "goals-error" : undefined}
                  className="h-8 min-w-0 flex-1 border-0 bg-transparent p-0 text-[13.5px] font-normal text-fg placeholder:text-fg-subtle focus:ring-0"
                />
                {line ? <span className={cn("shrink-0 text-xs max-@sm:col-start-2 max-@sm:justify-self-end", over ? "font-semibold text-bad-strong" : "text-fg-subtle")}>{line.trim().length}/{OUTCOME_MAX}</span> : null}
              </div>
            );
          })}
          {first ? <p id="goals-error" role="alert" className="m-0 text-xs font-medium leading-snug text-bad-strong">{t("editor.intro.goalTooLong", { n: first.index + 1, len: first.length })}</p> : null}
        </div>

        <aside aria-label={t("editor.intro.goalsPreview")} className="rounded-xl bg-canvas p-3.5">
          <small className="mb-2 block text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t("editor.intro.goalsPreview")}</small>
          <h3 className="m-0 mb-2.5 text-sm font-bold">{t("editor.intro.goalsHeading")}</h3>
          {preview.map((line, i) => (
            <div key={i} className={cn("mb-[7px] grid grid-cols-[16px_1fr] gap-2 text-[12.5px] leading-snug", filled.length ? "text-fg" : "text-fg-subtle")}>
              <Check aria-hidden className={cn("mt-0.5 size-3.5", filled.length ? "text-ok" : "text-line-strong")} strokeWidth={2.6} />
              <span>{line.length > 90 ? `${line.slice(0, 90)}…` : line}</span>
            </div>
          ))}
        </aside>
      </div>
      </div>
    </Card>
  );
}

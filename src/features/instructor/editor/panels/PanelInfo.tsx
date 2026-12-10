import { useTranslation } from "react-i18next";
import { useCategories } from "../../courses/courses-data";
import { TITLE_MAX, type CourseForm, type CourseFormErrors } from "../lib/course-form";
import { hoursMinutes } from "../lib/format";
import { inputClass } from "../ui/field-classes";
import { Field } from "../ui/fields";
import { STUDIO_SELECT } from "../ui/settings";
import { Select, SelectItem } from "@/shared/ui/Field";
import { cn } from "@/shared/lib/utils";

interface PanelInfoProps {
  form: CourseForm;
  errors: CourseFormErrors;
  onChange: (patch: Partial<CourseForm>) => void;
  /** computed from the videos, in minutes */
  duration: number;
  videoCount: number;
}

/** Thông tin cơ bản (ew-editor ?info, ?infoerr): name, category, the computed duration, description. */
export function PanelInfo({ form, errors, onChange, duration, videoCount }: PanelInfoProps) {
  const { t } = useTranslation("studio");
  const categories = useCategories();
  const { h, m } = hoursMinutes(duration);

  return (
    <div>
      <Field
        id="info-title"
        label={t("editor.info.title")}
        counter={`${form.title.trim().length}/${TITLE_MAX}`}
        hint={t("editor.info.titleHint")}
        error={errors.title ? t("editor.info.titleError") : undefined}
      >
        <input
          id="info-title"
          value={form.title}
          maxLength={TITLE_MAX + 20}
          onChange={(e) => onChange({ title: e.target.value })}
          aria-invalid={errors.title || undefined}
          aria-describedby="info-title-d"
          className={inputClass(errors.title)}
        />
      </Field>

      <div className="grid grid-cols-2 items-start gap-4 max-sm:grid-cols-1">
        <Field id="info-category" label={t("editor.info.category")} error={errors.categoryId ? t("editor.info.categoryError") : undefined}>
          <Select
            id="info-category"
            value={form.categoryId}
            onValueChange={(categoryId) => onChange({ categoryId })}
            placeholder={t("editor.info.categoryPlaceholder")}
            aria-invalid={errors.categoryId || undefined}
            aria-describedby="info-category-d"
            className={cn(STUDIO_SELECT, "aria-invalid:ring-bad")}
          >
            {(categories.data ?? []).filter((c) => c.id).map((c) => (
              <SelectItem key={c.id} value={c.id ?? ""}>{c.name}</SelectItem>
            ))}
          </Select>
        </Field>
        <Field id="info-duration" label={t("editor.info.duration")}>
          <output id="info-duration" className="flex min-h-10 items-center gap-2.5 rounded-[9px] bg-canvas px-3 text-sm font-medium">
            {duration > 0 ? t("editor.info.durationValue", { h, m }) : t("editor.info.durationNone")}
            <small className="ml-auto text-xs font-normal text-fg-subtle">{t("editor.info.durationFrom", { count: videoCount })}</small>
          </output>
        </Field>
      </div>

      <Field id="info-description" label={t("editor.info.description")} error={errors.description ? t("editor.info.descriptionError") : undefined}>
        <textarea
          id="info-description"
          value={form.description}
          rows={5}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder={t("editor.info.descriptionPlaceholder")}
          aria-invalid={errors.description || undefined}
          aria-describedby="info-description-d"
          className={inputClass(errors.description, "min-h-[120px] resize-y leading-relaxed")}
        />
      </Field>
    </div>
  );
}

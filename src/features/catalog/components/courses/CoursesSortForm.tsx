import { useTranslation } from "react-i18next";
import { Select, SelectItem } from "@/shared/ui/Field";
import type { CatalogSort } from "./catalogUrl";

interface CoursesSortFormProps<T extends CatalogSort> {
  value: T;
  onChange: (value: T) => void;
  /** Offer "Liên quan nhất": only a query has a relevance order. */
  relevance?: boolean;
}

/** Sort select; applies on change (a read, not a mutation). */
export function CoursesSortForm<T extends CatalogSort>({ value, onChange, relevance }: CoursesSortFormProps<T>) {
  const { t } = useTranslation("catalog");
  const options: { value: CatalogSort; label: string }[] = [
    ...(relevance ? [{ value: "relevance" as const, label: t("sort.relevance") }] : []),
    { value: "rating,desc", label: t("sort.rating") },
    { value: "enrollmentCount,desc", label: t("sort.learners") },
    { value: "createdAt,desc", label: t("sort.newest") },
    { value: "price,asc", label: t("sort.priceAsc") },
    { value: "price,desc", label: t("sort.priceDesc") },
  ];

  return (
    <div className="inline-flex h-11 items-center gap-2 rounded-xl bg-canvas pl-3.5 text-sm font-bold text-fg">
      <span aria-hidden className="font-semibold text-fg-subtle">{t("sort.label")}</span>
      <Select value={value} onValueChange={(v) => onChange(v as T)} aria-label={t("sort.label")} className="h-11 w-auto rounded-xl bg-transparent pl-0 pr-3 font-bold shadow-none focus:ring-0 focus-visible:ring-2">
        {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
      </Select>
    </div>
  );
}

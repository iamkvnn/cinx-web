import { useTranslation } from "react-i18next";
import type { InstructorPublicCategory } from "@/shared/types";
import { Chip } from "@/shared/ui/Chip";

interface CategoryChipsProps {
  categories: InstructorPublicCategory[];
  /** The selected category id; undefined is "Tất cả". */
  value?: string;
  total: number;
  onChange: (categoryId?: string) => void;
}

/** Filter by category, applied on click; one scrolling row on a phone instead of wrapped lines. */
export function CategoryChips({ categories, value, total, onChange }: CategoryChipsProps) {
  const { t } = useTranslation("instructors");
  return (
    <div role="group" aria-label={t("filters.label")} className="quiet-scroll flex min-w-0 gap-2 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 sm:flex-wrap">
      <Chip pressed={!value} count={total} className="scroll-mt-32" onClick={() => onChange(undefined)}>{t("filters.all")}</Chip>
      {categories.map((category) => (
        <Chip key={category.id} pressed={value === category.id} count={category.courseCount} className="scroll-mt-32" onClick={() => onChange(category.id)}>{category.name}</Chip>
      ))}
    </div>
  );
}

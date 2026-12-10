import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CategoryResponse } from "@/shared/types";
import { formatNumber } from "@/shared/i18n";
import { BottomSheet } from "@/shared/ui/learn/BottomSheet";
import { activeFilters, withoutFilters, type CatalogState } from "./catalogUrl";
import { CatalogFiltersRich } from "./CatalogFiltersRich";

interface CoursesFilterSheetProps {
  open: boolean;
  onClose: () => void;
  state: CatalogState;
  categories: CategoryResponse[];
  totalCount?: number;
  /** Result count for the close button; omitted while loading. */
  total?: number;
  onChange: (next: CatalogState) => void;
}

/** Below lg: the sidebar's filters in a sheet. Each choice applies at once, as in the sidebar; the footer closes it. */
export function CoursesFilterSheet({ open, onClose, state, categories, totalCount, total, onChange }: CoursesFilterSheetProps) {
  const { t } = useTranslation("catalog");
  const applied = activeFilters(state).length;

  return (
    <BottomSheet open={open} onClose={onClose} label={t("filters.open")}>
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 pb-3">
          <h2 className="m-0 text-lg font-extrabold leading-tight text-fg">{t("filters.open")}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("filters.close")}
            className="grid size-10 place-items-center rounded-full text-fg-muted hover:bg-surface hover:text-fg"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
          <CatalogFiltersRich state={state} categories={categories} totalCount={totalCount} onChange={onChange} heading={false} />
        </div>
        <div className="flex shrink-0 items-center gap-3 border-t border-line bg-surface px-5 py-3">
          {applied > 0 ? (
            <button type="button" onClick={() => onChange(withoutFilters(state))} className="text-sm font-bold text-fg-muted underline underline-offset-[3px] hover:text-fg">
              {t("filters.clearAll")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="tactile ml-auto inline-flex h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand hover:bg-brand-hover"
          >
            {total !== undefined ? t("filters.showResults", { n: formatNumber(total) }) : t("filters.showResultsNoCount")}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

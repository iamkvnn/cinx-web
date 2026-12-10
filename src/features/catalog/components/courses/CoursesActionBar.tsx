import { SlidersHorizontal, X } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { CategoryResponse } from "@/shared/types";
import { formatNumber } from "@/shared/i18n";
import { activeFilters, withoutFilter, withoutFilters, type CatalogState } from "./catalogUrl";
import { filterLabel } from "./filterLabel";
import { CoursesSearchForm } from "./CoursesSearchForm";
import { CoursesSortForm } from "./CoursesSortForm";
import { ViewToggle } from "./ViewToggle";

interface CoursesActionBarProps {
  state: CatalogState;
  categories: CategoryResponse[];
  /** Result count; hidden while the first page loads. */
  total?: number;
  searchMode: boolean;
  searchPlaceholder: string;
  onChange: (next: CatalogState) => void;
  /** Opens the filter sheet; its button shows below lg only, where the sidebar is hidden. */
  onOpenFilters: () => void;
}

/** Sticky toolbar (search, filters below lg, count, sort, grid/list) and, in search mode, the active filter chips. */
export function CoursesActionBar({ state, categories, total, searchMode, searchPlaceholder, onChange, onOpenFilters }: CoursesActionBarProps) {
  const { t } = useTranslation("catalog");
  const filters = activeFilters(state);

  return (
    <>
      <div className="sticky top-16 z-[3] flex flex-wrap items-center gap-2.5 border-b border-line-strong bg-surface/95 py-3 pl-6 pr-8 backdrop-blur-md max-sm:px-4">
        <CoursesSearchForm value={state.query} placeholder={searchPlaceholder} onChange={(query) => onChange({ ...state, query, page: 1 })} />
        <button
          type="button"
          onClick={onOpenFilters}
          aria-haspopup="dialog"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-surface px-3.5 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft lg:hidden"
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          {t("filters.open")}
          {filters.length > 0 ? (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-extrabold tabular-nums text-on-brand">
              <span aria-hidden>{filters.length}</span>
              <span className="sr-only">{t("filters.applied", { count: filters.length })}</span>
            </span>
          ) : null}
        </button>
        {total !== undefined ? (
          <span aria-live="polite" className="whitespace-nowrap text-sm font-bold text-fg-muted max-sm:hidden">
            <Trans t={t} i18nKey={searchMode ? "search.count" : "search.countAll"} values={{ n: formatNumber(total) }} components={{ b: <b className="text-fg" /> }} />
          </span>
        ) : null}
        <span className="flex-1" />
        <CoursesSortForm value={state.sort} relevance={Boolean(state.query)} onChange={(sort) => onChange({ ...state, sort, page: 1 })} />
        {/* on a phone the count and the grid/list toggle leave the bar, so it stays two rows */}
        <span className="max-sm:hidden"><ViewToggle value={state.view} onChange={(view) => onChange({ ...state, view })} /></span>
      </div>
      {filters.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 pl-6 pr-8 pt-3 max-sm:px-4">
          {filters.map((key) => {
            const label = filterLabel(key, state, categories, t);
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChange(withoutFilter(state, key))}
                className="inline-flex min-h-[30px] max-w-full items-center gap-1.5 rounded-full bg-brand-subtle py-1 pl-3 pr-2 text-left text-[13px] font-bold leading-tight text-brand hover:bg-[color-mix(in_srgb,var(--color-brand)_16%,white)]"
              >
                {label}
                <X aria-hidden className="size-3.5 shrink-0" />
                <span className="sr-only">{t("nores.remove", { filter: label })}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => onChange(withoutFilters(state))} className="min-h-6 text-[13px] font-bold text-fg-muted underline underline-offset-[3px] hover:text-fg">
            {t("filters.clearAll")}
          </button>
        </div>
      ) : null}
    </>
  );
}

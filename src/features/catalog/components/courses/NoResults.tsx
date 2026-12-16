import { useQueries, useQuery } from "@tanstack/react-query";
import { SearchX, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import type { CategoryResponse } from "@/shared/types";
import { formatNumber } from "@/shared/i18n";
import { CourseCard } from "@/shared/ui/learn/CourseCard";
import { activeFilters, listParams, sortParam, withoutFilter, withoutFilters, type CatalogState, type FilterKey } from "./catalogUrl";
import { filterLabel } from "./filterLabel";

const MAX_RELAXATIONS = 3;

interface NoResultsProps {
  state: CatalogState;
  categories: CategoryResponse[];
  onChange: (next: CatalogState) => void;
}

/** `nores`: up to three one-tap relaxations with the count each would return, then suggestions. */
export function NoResults({ state, categories, onChange }: NoResultsProps) {
  const { t } = useTranslation("catalog");
  const filters = activeFilters(state);
  // The most recently narrowing filters first: sale, certificate, price, rating, topic.
  const candidates = [...filters].reverse().slice(0, MAX_RELAXATIONS);

  const counts = useQueries({
    queries: candidates.map((key) => {
      const params = { ...listParams(withoutFilter(state, key)), page: 1, size: 1 };
      return {
        queryKey: ["courses", "catalog", "count", params],
        queryFn: async ({ signal }: { signal: AbortSignal }) => (await CourseApi.getAllCourses(params, { signal })).meta?.totalElements ?? 0,
        retry: false,
      };
    }),
  });
  const suggested = useQuery({
    queryKey: ["courses", "catalog", "suggested"],
    queryFn: async ({ signal }) => (await CourseApi.getAllCourses({ page: 1, size: 4, sort: sortParam("rating,desc") }, { signal })).data ?? [],
    retry: false,
  });

  // a page past the last one is not a filter problem
  const pastEnd = state.page > 1;
  const title = pastEnd
    ? t("nores.titlePage")
    : !state.query && filters.length === 0
    ? t("nores.titleEmpty")
    : state.query
    ? filters.length > 0
      ? t("nores.title", { q: state.query, n: filters.length })
      : t("nores.titleQueryOnly", { q: state.query })
    : t("nores.titleNoQuery", { n: filters.length });

  function relaxLabel(key: FilterKey) {
    if (key === "categoryId" && state.query) return t("nores.allTopics", { q: state.query });
    return t("nores.remove", { filter: filterLabel(key, state, categories, t) });
  }

  return (
    <div>
      <div className="mx-auto my-10 flex max-w-[560px] flex-col items-center gap-2.5 px-6 text-center">
        <span className="mb-1 grid size-16 place-items-center rounded-[20px] bg-brand-subtle text-brand"><SearchX aria-hidden className="size-7" /></span>
        <h2 className="m-0 text-xl font-extrabold leading-snug text-fg">{title}</h2>
        {pastEnd ? (
          <button
            type="button"
            onClick={() => onChange({ ...state, page: 1 })}
            className="mt-2 inline-flex h-11 items-center rounded-xl px-4 text-sm font-extrabold text-brand inset-ring inset-ring-line-strong hover:bg-soft"
          >
            {t("nores.firstPage")}
          </button>
        ) : candidates.length > 0 ? (
          <>
            <p className="m-0 text-sm leading-relaxed text-fg-muted">{t("nores.hint")}</p>
            <ul className="m-0 mt-1.5 flex w-full max-w-[420px] list-none flex-col gap-1.5 p-0">
              {candidates.map((key, i) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => onChange(withoutFilter(state, key))}
                    className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-canvas px-3.5 text-left text-sm font-bold text-fg hover:bg-soft"
                  >
                    <X aria-hidden className="size-4 text-fg-subtle" />
                    <span className="min-w-0 flex-1 truncate">{relaxLabel(key)}</span>
                    {counts[i]?.data !== undefined ? (
                      <em className="text-xs font-bold not-italic text-brand">{t("nores.courses", { n: formatNumber(counts[i].data!) })}</em>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onChange(withoutFilters(state))}
              className="mt-2 inline-flex h-11 items-center rounded-[14px] px-4 text-sm font-extrabold text-brand shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft"
            >
              {t("nores.clearAll")}
            </button>
          </>
        ) : state.query ? (
          <button
            type="button"
            onClick={() => onChange({ ...state, query: undefined, page: 1 })}
            className="mt-2 inline-flex h-11 items-center rounded-[14px] px-4 text-sm font-extrabold text-brand shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft"
          >
            {t("search.clear")}
          </button>
        ) : null}
      </div>
      {suggested.data && suggested.data.length > 0 ? (
        <section className="pl-6 pr-8 pt-2">
          <h3 className="mb-3 mt-6 text-base font-extrabold text-fg">{t("nores.suggested")}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-[18px]">
            {suggested.data.map((course) => <CourseCard key={course.id} course={course} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}

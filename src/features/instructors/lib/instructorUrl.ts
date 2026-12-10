// The instructor page keeps its state in the URL (spec § Interaction flows): tab, categoryId, sort, view, page.
// Sort, view and page size are the catalog's, so the same course list behaves the same on both pages.
import { PAGE_SIZE, SORT_KEYS, sortParam, type CatalogView, type SortKey } from "@/features/catalog/components/courses/catalogUrl";

export type InstructorTab = "courses" | "about";

/** "Phổ biến nhất": the most-enrolled first, where the catalog's own default is the best rated. */
export const DEFAULT_SORT: SortKey = "enrollmentCount,desc";

export interface InstructorPageState {
  tab: InstructorTab;
  page: number;
  sort: SortKey;
  categoryId?: string;
  view: CatalogView;
}

export function readInstructorPage(params: URLSearchParams): InstructorPageState {
  const sort = params.get("sort");
  const page = Number(params.get("page"));
  return {
    tab: params.get("tab") === "about" ? "about" : "courses",
    page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
    sort: SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : DEFAULT_SORT,
    categoryId: params.get("categoryId") || undefined,
    view: params.get("view") === "list" ? "list" : "grid",
  };
}

export function writeInstructorPage(state: InstructorPageState): string {
  const params = new URLSearchParams();
  if (state.tab === "about") params.set("tab", "about");
  if (state.page > 1) params.set("page", String(state.page));
  if (state.sort !== DEFAULT_SORT) params.set("sort", state.sort);
  if (state.categoryId) params.set("categoryId", state.categoryId);
  if (state.view === "list") params.set("view", "list");
  return params.toString();
}

/** The query for `GET /api/v1/courses`, pinned to one instructor. */
export function instructorCourseParams(instructorId: string, state: InstructorPageState) {
  return {
    instructorId,
    page: state.page,
    size: PAGE_SIZE,
    sort: sortParam(state.sort),
    categoryId: state.categoryId,
  };
}

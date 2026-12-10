// The catalog's state lives in the URL (spec § Interaction flows). Kept keys: page, size, query, sort,
// rating, priceFrom, priceTo, categoryId. New keys: cert, sale, view, instructorId (the course page's "n khoá →"), duration.
import type { CourseSearchParams, CourseSearchSort } from "@/shared/types/course-recommendation";

export type CatalogView = "grid" | "list";

export const SORT_KEYS = ["rating,desc", "enrollmentCount,desc", "createdAt,desc", "price,asc", "price,desc"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
/** The catalog adds "relevance", which only a query has (the hybrid search's order); it is then the default. */
export type CatalogSort = SortKey | "relevance";

export const PAGE_SIZE = 12;

export interface CatalogState {
  page: number;
  size: number;
  query?: string;
  sort: CatalogSort;
  rating?: number;
  priceFrom?: number;
  priceTo?: number;
  categoryId?: string;
  instructorId?: string;
  cert: boolean;
  sale: boolean;
  view: CatalogView;
  duration?: DurationId;
}

export type FilterKey = "categoryId" | "instructorId" | "rating" | "price" | "duration" | "cert" | "sale";

/** Course length buckets, in minutes (`CourseResponse.duration`); the upper bound is exclusive. */
export const DURATION_PRESETS = [
  { id: "lt2", from: undefined, to: 120, labelKey: "filters.durationLt2" },
  { id: "2to5", from: 120, to: 300, labelKey: "filters.duration2to5" },
  { id: "5to10", from: 300, to: 600, labelKey: "filters.duration5to10" },
  { id: "gt10", from: 600, to: undefined, labelKey: "filters.durationGt10" },
] as const;
export type DurationId = (typeof DURATION_PRESETS)[number]["id"];

export const durationPreset = (state: CatalogState) => DURATION_PRESETS.find((d) => d.id === state.duration);

// No "free" preset: cinx sells no free courses (operator, 2026-09-29).
export const PRICE_PRESETS = [
  { id: "under300", from: undefined, to: 300000, labelKey: "filters.priceUnder300" },
  { id: "300to500", from: 300000, to: 500000, labelKey: "filters.price300to500" },
  { id: "over500", from: 500000, to: undefined, labelKey: "filters.priceOver500" },
] as const;

function numberParam(value: string | null) {
  if (value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function defaultSort(query: string | undefined): CatalogSort {
  return query ? "relevance" : "rating,desc";
}

export function readCatalog(params: URLSearchParams): CatalogState {
  const sort = params.get("sort");
  const query = params.get("query")?.trim() || undefined;
  return {
    page: Math.max(1, numberParam(params.get("page")) ?? 1),
    size: numberParam(params.get("size")) ?? PAGE_SIZE,
    query,
    sort: SORT_KEYS.includes(sort as SortKey) || (sort === "relevance" && query) ? (sort as CatalogSort) : defaultSort(query),
    rating: numberParam(params.get("rating")),
    priceFrom: numberParam(params.get("priceFrom")),
    priceTo: numberParam(params.get("priceTo")),
    categoryId: params.get("categoryId") || undefined,
    instructorId: params.get("instructorId") || undefined,
    cert: params.get("cert") === "1",
    sale: params.get("sale") === "1",
    view: params.get("view") === "list" ? "list" : "grid",
    duration: DURATION_PRESETS.find((d) => d.id === params.get("duration"))?.id,
  };
}

export function writeCatalog(state: CatalogState): string {
  const params = new URLSearchParams();
  if (state.page > 1) params.set("page", String(state.page));
  if (state.size !== PAGE_SIZE) params.set("size", String(state.size));
  if (state.query) params.set("query", state.query);
  if (state.sort !== defaultSort(state.query)) params.set("sort", state.sort);
  if (state.rating) params.set("rating", String(state.rating));
  if (state.priceFrom !== undefined) params.set("priceFrom", String(state.priceFrom));
  if (state.priceTo !== undefined) params.set("priceTo", String(state.priceTo));
  if (state.categoryId) params.set("categoryId", state.categoryId);
  if (state.instructorId) params.set("instructorId", state.instructorId);
  if (state.cert) params.set("cert", "1");
  if (state.sale) params.set("sale", "1");
  if (state.view === "list") params.set("view", "list");
  if (state.duration) params.set("duration", state.duration);
  return params.toString();
}

/** Removes one filter; the page resets because the result set changes. */
export function withoutFilter(state: CatalogState, key: FilterKey): CatalogState {
  const next = { ...state, page: 1 };
  if (key === "categoryId") next.categoryId = undefined;
  if (key === "instructorId") next.instructorId = undefined;
  if (key === "rating") next.rating = undefined;
  if (key === "price") { next.priceFrom = undefined; next.priceTo = undefined; }
  if (key === "duration") next.duration = undefined;
  if (key === "cert") next.cert = false;
  if (key === "sale") next.sale = false;
  return next;
}

/** "Xoá tất cả" clears filters but keeps the query, sort and view. */
export function withoutFilters(state: CatalogState): CatalogState {
  return { ...state, page: 1, categoryId: undefined, instructorId: undefined, rating: undefined, priceFrom: undefined, priceTo: undefined, duration: undefined, cert: false, sale: false };
}

export function activeFilters(state: CatalogState): FilterKey[] {
  const keys: FilterKey[] = [];
  if (state.categoryId) keys.push("categoryId");
  if (state.instructorId) keys.push("instructorId");
  if (state.rating) keys.push("rating");
  if (state.priceFrom !== undefined || state.priceTo !== undefined) keys.push("price");
  if (state.duration) keys.push("duration");
  if (state.cert) keys.push("cert");
  if (state.sale) keys.push("sale");
  return keys;
}

/** Browse = first visit (no query, no filter): the featured-path header shows. Otherwise search mode. */
export function isSearchMode(state: CatalogState) {
  return Boolean(state.query) || activeFilters(state).length > 0;
}

export function pricePreset(state: CatalogState) {
  return PRICE_PRESETS.find((preset) => preset.from === state.priceFrom && preset.to === state.priceTo);
}

/** The backend's JSON sort; the price shorthands sort on `discountedPrice`, as the old route did. */
export function sortParam(sort: SortKey) {
  const [field, direction] = sort.split(",");
  return JSON.stringify({ [field === "price" ? "discountedPrice" : field]: direction.toUpperCase() });
}

/** Learning's list has no relevance order; the keyword fallback sorts by rating instead. */
export function listParams(state: CatalogState) {
  return {
    page: state.page,
    size: state.size,
    query: state.query,
    sort: sortParam(state.sort === "relevance" ? "rating,desc" : state.sort),
    rating: state.rating,
    priceFrom: state.priceFrom,
    priceTo: state.priceTo,
    categoryId: state.categoryId,
    instructorId: state.instructorId,
    hasCertificate: state.cert || undefined,
    onSale: state.sale || undefined,
    durationFrom: durationPreset(state)?.from,
    durationTo: durationPreset(state)?.to,
  };
}

const SEARCH_SORTS: Record<CatalogSort, CourseSearchSort> = {
  relevance: "relevance",
  "rating,desc": "rating",
  "enrollmentCount,desc": "popular",
  "createdAt,desc": "newest",
  "price,asc": "priceAsc",
  "price,desc": "priceDesc",
};

/** A query goes to the hybrid search unless a filter it lacks is set (an instructor's courses, a length bucket). */
export function usesHybridSearch(state: CatalogState) {
  return Boolean(state.query) && !state.instructorId && !state.duration;
}

export function searchParams(state: CatalogState): CourseSearchParams {
  return {
    query: state.query ?? "",
    categoryId: state.categoryId,
    minRating: state.rating,
    minPrice: state.priceFrom,
    maxPrice: state.priceTo,
    hasCertificate: state.cert || undefined,
    onSale: state.sale || undefined,
    sort: SEARCH_SORTS[state.sort],
    limit: HYBRID_LIMIT,
  };
}

export const HYBRID_LIMIT = 24;

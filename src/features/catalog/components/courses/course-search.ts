import { CourseApi } from "@/shared/api/endpoints/course-api";
import { RecommendationApi } from "@/shared/api/endpoints/recommendation-api";
import type { CourseResponse, PaginatedApiResponse } from "@/shared/types";
import type { CourseSearchResult } from "@/shared/types/course-recommendation";
import { listParams, searchParams, usesHybridSearch, type CatalogState } from "./catalogUrl";

/** The hybrid search waits this long before the page falls back to the keyword list (a cold model can be slow). */
const HYBRID_TIMEOUT_MS = 8_000;

export type CatalogPage = PaginatedApiResponse<CourseResponse> & { hybrid?: boolean };

/**
 * The catalog's courses for one URL state. A query goes to the hybrid search (relevance, up to 24, no pages), whose
 * hits carry their own card fields; learning's `/courses/ids` would not do, it returns only courses the caller may
 * read, so a guest would get no paid course. Any failure, or nothing matching the words, falls back to learning's
 * keyword list, so search never breaks the page.
 */
export async function loadCatalog(state: CatalogState, signal: AbortSignal): Promise<CatalogPage> {
  if (usesHybridSearch(state)) {
    try {
      const found = await RecommendationApi.search(searchParams(state), AbortSignal.any([signal, AbortSignal.timeout(HYBRID_TIMEOUT_MS)]));
      if (found.topicMatched) return hybridPage(found.results.map(toCourse));
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  return CourseApi.getAllCourses(listParams(state), { signal });
}

function toCourse(hit: CourseSearchResult): CourseResponse {
  return {
    id: hit.courseId,
    title: hit.title,
    description: hit.description ?? undefined,
    category: hit.categoryId ? { id: hit.categoryId, name: hit.categoryName ?? undefined } : undefined,
    instructor: hit.instructorId ? { id: hit.instructorId, name: hit.instructorName ?? undefined } : undefined,
    images: hit.imageUrls.map((imageUrl) => ({ imageUrl })),
    price: hit.price ?? undefined,
    discountedPrice: hit.discountedPrice ?? undefined,
    rating: hit.rating ?? undefined,
    enrollmentCount: hit.enrollmentCount ?? undefined,
    duration: hit.duration ?? undefined,
    hasCertificate: hit.hasCertificate,
    certificateTitle: hit.certificateTitle ?? undefined,
    isInSubscription: hit.isInSubscription,
    status: "PUBLISHED",
  };
}

function hybridPage(courses: CourseResponse[]): CatalogPage {
  return {
    success: true,
    message: "",
    data: courses,
    meta: { page: 1, limit: courses.length, totalElements: courses.length, totalPages: 1 },
    hybrid: true,
  };
}

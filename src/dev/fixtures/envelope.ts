import type { ApiResponse, PaginatedApiResponse } from "@/shared/types/shared";

/** The `ApiResponse` envelope most endpoints use; bare-body endpoints return the value itself. */
export function ok<T>(data: T): { body: ApiResponse<T> } {
  return { body: { success: true, data } };
}

/** A `PaginatedApiResponse` holding every item on one page. */
export function paged<T>(items: T[], limit = 20): { body: PaginatedApiResponse<T> } {
  return {
    body: {
      success: true,
      data: items,
      meta: { page: 1, limit, totalElements: items.length, totalPages: items.length ? Math.ceil(items.length / limit) : 0 },
    },
  };
}

/** An RFC 9457 problem, as the gateway sends it. */
export function problem(status: number, title: string, code?: string) {
  return { status, body: { type: "about:blank", title, status, detail: title, ...(code ? { code } : {}) }, contentType: "application/problem+json" };
}

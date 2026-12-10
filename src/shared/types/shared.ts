// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).

// ── Generic wrapper types (shared, not prefixed) ──────────────

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export interface PaginatedApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T[];
  meta?: PaginatedMetadata;
}

export interface PaginatedMetadata {
  page?: number;
  limit?: number;
  totalElements?: number;
  totalPages?: number;
}

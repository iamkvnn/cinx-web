// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).

// ── Domain types ───────────────────────────────────────────────

export interface PaginatedMetadata {
  page?: number;
  limit?: number;
  totalElements?: number;
  totalPages?: number;
}

/** GET /api/v1/notifications/counts: the caller's inbox in numbers. */
export interface NotificationCounts {
  total: number;
  unread: number;
  /** notifications of each type, read or not */
  byType: Record<string, number>;
}

export interface UserNotificationResponse {
  id?: string;
  userId?: string;
  title?: string;
  message?: string;
  type?: string;
  referenceId?: string;
  actionUrl?: string;
  metadata?: Record<string, Record<string, unknown>>;
  isRead?: boolean;
  sentAt?: string;
}

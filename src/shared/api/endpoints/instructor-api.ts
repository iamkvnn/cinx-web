import { apiClient } from "@/shared/api/client";
import { http } from "@/shared/api/http";
import type {
  ApiResponse,
  CommentTemplate,
  CommentTemplateKind,
  CreateCommentTemplateRequest,
  InboxKind,
  InboxResponse,
  InboxSummary,
  InstructorActivity,
  InstructorOverview,
} from "@/shared/types";

// The instructor studio's own learning routes (/api/v1/learning/instructor/**, api-contract-studio.md).

type Signal = { signal?: AbortSignal };

export const InstructorInboxApi = {
  /** Every waiting group of the caller's courses; courseId "all" or absent means every course. */
  async getInbox(params: { courseId?: string; kind?: InboxKind; q?: string }, options?: Signal): Promise<ApiResponse<InboxResponse>> {
    return apiClient.get("/api/v1/learning/instructor/inbox", { params, signal: options?.signal });
  },

  async getSummary(options?: Signal): Promise<ApiResponse<InboxSummary>> {
    return apiClient.get("/api/v1/learning/instructor/inbox/summary", { signal: options?.signal });
  },
};

export const InstructorOverviewApi = {
  /** from/to are inclusive dates (yyyy-MM-dd), at most 400 days apart. */
  async getOverview(params: { from: string; to: string; courseId?: string }, options?: Signal): Promise<ApiResponse<InstructorOverview>> {
    return apiClient.get("/api/v1/learning/instructor/overview", { params, signal: options?.signal });
  },

  /** text/csv, one row per course; fetched with the session token, so the browser cannot follow a plain link. */
  async downloadCsv(params: { from: string; to: string; courseId?: string }): Promise<Blob> {
    const response = await http.get<Blob>("/api/v1/learning/instructor/overview.csv", {
      params,
      responseType: "blob",
      headers: { Accept: "text/csv" },
    });
    return response.data;
  },
};

export const InstructorActivityApi = {
  /** Newest first, at most 500 rows; days 1–90 (default 7). */
  async list(params: { kind?: InboxKind; courseId?: string; days?: number }, options?: Signal): Promise<ApiResponse<InstructorActivity[]>> {
    return apiClient.get("/api/v1/learning/instructor/activity", { params, signal: options?.signal });
  },
};

export const CommentTemplateApi = {
  async list(kind: CommentTemplateKind, options?: Signal): Promise<ApiResponse<CommentTemplate[]>> {
    return apiClient.get("/api/v1/learning/instructor/comment-templates", { params: { kind }, signal: options?.signal });
  },

  async create(body: CreateCommentTemplateRequest): Promise<ApiResponse<CommentTemplate>> {
    return apiClient.post("/api/v1/learning/instructor/comment-templates", body);
  },

  /** Owner only; anyone else gets 404. */
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/api/v1/learning/instructor/comment-templates/${id}`);
  },
};

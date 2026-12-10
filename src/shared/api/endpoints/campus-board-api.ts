import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { BoardPlaceKind, BoardReply, BoardReportReason, BoardThread, BoardThreadPage, BoardThreadView, ZoneCourse } from "@/shared/types/campus-board";

const BASE = "/api/v1/campus";
const id = (v: string) => encodeURIComponent(v);

/** The community board on the campus service (contracts-j § J1); writes answer 429 past 5 threads or 30 replies an hour. */
export const CampusBoardApi = {
  /** 502 when learning cannot be read. */
  zoneCourses(zoneId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<ZoneCourse[]>> {
    return apiClient.get(`${BASE}/zones/${id(zoneId)}/courses`, { signal: options?.signal });
  },
  threads(kind: BoardPlaceKind, placeId: string, cursor?: string | null, options?: { signal?: AbortSignal }): Promise<ApiResponse<BoardThreadPage>> {
    return apiClient.get(`${BASE}/places/${kind}/${id(placeId)}/threads`, { params: { cursor: cursor ?? undefined, limit: 20 }, signal: options?.signal });
  },
  createThread(kind: BoardPlaceKind, placeId: string, body: { title: string; body: string }): Promise<ApiResponse<BoardThread>> {
    return apiClient.post(`${BASE}/places/${kind}/${id(placeId)}/threads`, body);
  },
  thread(threadId: string, cursor?: string | null, options?: { signal?: AbortSignal }): Promise<ApiResponse<BoardThreadView>> {
    return apiClient.get(`${BASE}/threads/${id(threadId)}`, { params: { cursor: cursor ?? undefined, limit: 30 }, signal: options?.signal });
  },
  /** 423 when the thread is locked. */
  reply(threadId: string, body: string): Promise<ApiResponse<BoardReply>> {
    return apiClient.post(`${BASE}/threads/${id(threadId)}/replies`, { body });
  },
  /** The author only. */
  editThread(threadId: string, body: { title?: string; body?: string }): Promise<ApiResponse<BoardThread>> {
    return apiClient.patch(`${BASE}/threads/${id(threadId)}`, body);
  },
  /** The place's host or owner only. */
  moderate(threadId: string, body: { pinned?: boolean; locked?: boolean }): Promise<ApiResponse<BoardThread>> {
    return apiClient.patch(`${BASE}/threads/${id(threadId)}/moderation`, body);
  },
  /** The author, or the place's host or owner. */
  deleteThread(threadId: string): Promise<unknown> {
    return apiClient.delete(`${BASE}/threads/${id(threadId)}`);
  },
  editReply(replyId: string, body: string): Promise<ApiResponse<BoardReply>> {
    return apiClient.patch(`${BASE}/replies/${id(replyId)}`, { body });
  },
  deleteReply(replyId: string): Promise<unknown> {
    return apiClient.delete(`${BASE}/replies/${id(replyId)}`);
  },
  /** 204. */
  report(target: "threads" | "replies", targetId: string, body: { reason: BoardReportReason; note?: string }): Promise<unknown> {
    return apiClient.post(`${BASE}/${target}/${id(targetId)}/report`, body);
  },
};

import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { FriendPage, FriendRelations, FriendRequest, FriendRequestDirection, SentFriendRequest } from "@/shared/types/friends";

const ME = "/api/v1/users/me";

/**
 * The caller's friends and friend requests (cinx `user` › `FriendController`). Errors: 400 self, 404 unknown user or
 * request, 409 (code FRIEND_LIMIT at 500 friends), 429 after 20 new requests in 24 h.
 */
export const FriendsApi = {
  list(params: { cursor?: string | null; limit?: number } = {}): Promise<ApiResponse<FriendPage>> {
    return apiClient.get(`${ME}/friends`, { params: { cursor: params.cursor ?? undefined, limit: params.limit } });
  },
  /** At most 50 ids per call. */
  relations(userIds: string[]): Promise<ApiResponse<FriendRelations>> {
    return apiClient.get(`${ME}/friends/relations`, { params: { userIds: userIds.join(",") } });
  },
  /** 204; the other user is not told. */
  unfriend(userId: string): Promise<unknown> {
    return apiClient.delete(`${ME}/friends/${encodeURIComponent(userId)}`);
  },
  requests(direction: FriendRequestDirection): Promise<ApiResponse<FriendRequest[]>> {
    return apiClient.get(`${ME}/friend-requests`, { params: { direction } });
  },
  send(userId: string): Promise<ApiResponse<SentFriendRequest>> {
    return apiClient.post(`${ME}/friend-requests`, { userId });
  },
  accept(id: string): Promise<unknown> {
    return apiClient.post(`${ME}/friend-requests/${encodeURIComponent(id)}/accept`);
  },
  /** 204; the sender is not told, their request just disappears. */
  decline(id: string): Promise<unknown> {
    return apiClient.post(`${ME}/friend-requests/${encodeURIComponent(id)}/decline`);
  },
  /** Cancels a request the caller sent (204). */
  cancel(id: string): Promise<unknown> {
    return apiClient.delete(`${ME}/friend-requests/${encodeURIComponent(id)}`);
  },
};

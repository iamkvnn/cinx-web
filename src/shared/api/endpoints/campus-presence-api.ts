import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { CampusPresencePrefs, OnlineFriend } from "@/shared/types/campus-presence";

const BASE = "/api/v1/campus";

/** Friends on the campus and the viewer's status line and visibility (campus service). */
export const CampusPresenceApi = {
  /** 502 when the friends list cannot be read. */
  friendsOnline(): Promise<ApiResponse<OnlineFriend[]>> {
    return apiClient.get(`${BASE}/friends/online`);
  },
  mine(): Promise<ApiResponse<CampusPresencePrefs>> {
    return apiClient.get(`${BASE}/me/presence`);
  },
  /** 204; 400 for a status over 60 characters. */
  save(body: Partial<CampusPresencePrefs>): Promise<void> {
    return apiClient.put(`${BASE}/me/presence`, body);
  },
};

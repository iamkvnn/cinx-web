import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { CampusClub, ClubDraft, ClubLessons, MyClubs } from "@/shared/types/campus-club";

const BASE = "/api/v1/campus/clubs";
const club = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

/** Learner clubs on the campus service; the club rooms themselves are Colyseus (`club`). */
export const CampusClubsApi = {
  list(): Promise<ApiResponse<CampusClub[]>> {
    return apiClient.get(BASE);
  },
  mine(): Promise<ApiResponse<MyClubs>> {
    return apiClient.get(`${BASE}/mine`);
  },
  create(body: ClubDraft): Promise<ApiResponse<CampusClub>> {
    return apiClient.post(BASE, body);
  },
  update(id: string, body: Partial<ClubDraft>): Promise<ApiResponse<CampusClub>> {
    return apiClient.patch(club(id), body);
  },
  /** Archives the club (204). */
  archive(id: string): Promise<unknown> {
    return apiClient.delete(club(id));
  },
  /** A new invite code; the old one stops working. */
  rotateCode(id: string): Promise<ApiResponse<{ code: string }>> {
    return apiClient.post(`${club(id)}/code`);
  },
  join(code: string): Promise<ApiResponse<CampusClub>> {
    return apiClient.post(`${BASE}/join`, { code });
  },
  lessons(id: string): Promise<ApiResponse<ClubLessons>> {
    return apiClient.get(`${club(id)}/lessons`);
  },
};

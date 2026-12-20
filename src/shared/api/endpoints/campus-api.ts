import { apiClient } from "@/shared/api/client";
import type { ApiResponse, CampusEvent, CampusPresence, CampusSeasonNow, CampusZone, MyCampusZone, ScheduleCampusEvent, VideoLessons } from "@/shared/types";

/** The campus service's HTTP API through the gateway (`/api/v1/campus`); the rooms themselves are Colyseus. */
export const CampusApi = {
  presence(): Promise<ApiResponse<CampusPresence>> {
    return apiClient.get("/api/v1/campus/presence");
  },
  zones(): Promise<ApiResponse<CampusZone[]>> {
    return apiClient.get("/api/v1/campus/zones");
  },
  events(): Promise<ApiResponse<CampusEvent[]>> {
    return apiClient.get("/api/v1/campus/events");
  },
  myZone(): Promise<ApiResponse<MyCampusZone>> {
    return apiClient.get("/api/v1/campus/zones/mine");
  },
  myLessons(): Promise<ApiResponse<VideoLessons>> {
    return apiClient.get("/api/v1/campus/zones/mine/lessons");
  },
  saveMyZone(body: { title: string; subtitle: string }): Promise<ApiResponse<CampusZone>> {
    return apiClient.put("/api/v1/campus/zones/mine", body);
  },
  schedule(body: ScheduleCampusEvent): Promise<ApiResponse<CampusEvent>> {
    return apiClient.post("/api/v1/campus/events", body);
  },
  /** 409 once the event has started. */
  updateEvent(eventId: string, body: Omit<ScheduleCampusEvent, "courseId">): Promise<ApiResponse<CampusEvent>> {
    return apiClient.put(`/api/v1/campus/events/${encodeURIComponent(eventId)}`, body);
  },
  cancel(eventId: string): Promise<ApiResponse<null>> {
    return apiClient.delete(`/api/v1/campus/events/${encodeURIComponent(eventId)}`);
  },
  /** 204; 409 once the event started or its reminder went out, 404 for an unknown or cancelled one. */
  remind(eventId: string): Promise<void> {
    return apiClient.put(`/api/v1/campus/events/${encodeURIComponent(eventId)}/reminder`);
  },
  /** 204, also when no reminder was set. */
  unremind(eventId: string): Promise<void> {
    return apiClient.delete(`/api/v1/campus/events/${encodeURIComponent(eventId)}/reminder`);
  },
  season(): Promise<ApiResponse<CampusSeasonNow>> {
    return apiClient.get("/api/v1/campus/seasons/current");
  },
};

import { apiClient } from "@/shared/api/client";
import { getAccessToken } from "@/shared/api/http";
import { env } from "@/shared/config/env";
import type { ApiResponse } from "@/shared/types";
import type { ExperimentAssignment, ProductEventPayload } from "@/shared/types/analytics";

const EVENTS = "/api/v1/reporting/events";

export const AnalyticsApi = {
  /** A batch of up to 50 events of the signed-in user; 401 never redirects, analytics is best effort. */
  record(events: ProductEventPayload[]): Promise<unknown> {
    return apiClient.post(EVENTS, { events }, { auth: "optional" });
  },

  /** The same batch from a closing page: fetch with keepalive outlives the tab, and unlike sendBeacon it carries the token. */
  recordOnExit(events: ProductEventPayload[]) {
    const token = getAccessToken();
    if (!token) return;
    // joined like axios joins baseURL, so a base with a path keeps it
    void fetch(`${env.apiUrl.replace(/\/$/, "")}${EVENTS}`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ events }),
    }).catch(() => undefined);
  },

  assignments(signal?: AbortSignal): Promise<ApiResponse<ExperimentAssignment[]>> {
    return apiClient.get("/api/v1/reporting/experiments/me", { signal });
  },
};

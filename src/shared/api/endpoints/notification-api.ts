import { apiClient } from "@/shared/api/client";
import type {
  ApiResponse,
  NotificationCounts,
  PaginatedApiResponse,
  UserNotificationResponse,
} from "@/shared/types";

export const NotificationApi = {
  async toggleRead(notificationId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/notifications/${notificationId}/toggle-read`);
  },

  async testPushNotification(params: { title: string; body: string }): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post("/api/v1/notifications/test-push", undefined, { params });
  },

  async testInAppNotification(params: { userId: string; title: string; body: string }): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post("/api/v1/notifications/test-in-app", undefined, { params });
  },

  async getNotifications(params: {
    page?: number;
    size?: number;
    query?: string;
    sort?: string;
    /** only read (true) or unread (false) ones */
    isRead?: boolean;
    /** only this notification type */
    type?: string;
  }): Promise<PaginatedApiResponse<UserNotificationResponse>> {
    return apiClient.get("/api/v1/notifications", { params });
  },

  async getCounts(): Promise<ApiResponse<NotificationCounts>> {
    return apiClient.get("/api/v1/notifications/counts");
  },

  async countUnreadNotifications(): Promise<ApiResponse<number>> {
    return apiClient.get("/api/v1/notifications/unread-count");
  },

  async deleteNotification(notificationId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/notifications/${notificationId}`);
  },

  async markAllAsRead(): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post("/api/v1/notifications/mark-all-read");
  },

  async markAllAsUnread(): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post("/api/v1/notifications/mark-all-unread");
  },
};

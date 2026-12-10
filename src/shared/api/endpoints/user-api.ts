import { apiClient } from "@/shared/api/client";
import type {
  ApiResponse,
  CvLink,
  InstructorApplicationRequest,
  DeviceTokenRequest,
  LearningProfile,
  LearningProfileRequest,
  PresignedUrlResponse,
  UpdateEffectsRequest,
  UpdatePreferredCategoriesRequest,
  UpdateProfileRequest,
  UserDto,
} from "@/shared/types";

/** The user service (profiles). There is no public lookup of other users any more. */
export const UserApi = {
  getCurrentUser(): Promise<ApiResponse<UserDto>> {
    return apiClient.get("/api/v1/profiles/me");
  },
  /** Self only: the backend allows it when `id` is the caller's uid. */
  updateUser(id: string, body: UpdateProfileRequest): Promise<ApiResponse<UserDto>> {
    return apiClient.put(`/api/v1/profiles/${id}`, body);
  },
  updatePreferredCategories(body: UpdatePreferredCategoriesRequest): Promise<ApiResponse<void>> {
    return apiClient.put("/api/v1/profiles/me/preferred-categories", body);
  },
  /** The caller's "Hiệu ứng trang trí" switch; answers with the updated profile. */
  updateEffects(body: UpdateEffectsRequest): Promise<ApiResponse<UserDto>> {
    return apiClient.put("/api/v1/profiles/me/effects", body);
  },
  learningProfile(): Promise<ApiResponse<LearningProfile>> {
    return apiClient.get("/api/v1/profiles/me/learning-profile");
  },
  saveLearningProfile(body: LearningProfileRequest): Promise<ApiResponse<LearningProfile>> {
    return apiClient.put("/api/v1/profiles/me/learning-profile", body);
  },
  /** "Để sau" on the week page's invite; a completed profile is left as it is. */
  skipLearningProfile(): Promise<ApiResponse<LearningProfile>> {
    return apiClient.post("/api/v1/profiles/me/learning-profile/skip");
  },
  /** A 10-minute link to the caller's own CV. */
  ownCvLink(): Promise<ApiResponse<CvLink>> {
    return apiClient.get("/api/v1/profiles/me/cv-url");
  },
  saveDeviceToken(body: DeviceTokenRequest): Promise<ApiResponse<void>> {
    return apiClient.post("/api/v1/notifications/device-tokens", body);
  },
};

export const InstructorApplicationApi = {
  /** A private PUT for a PDF of exactly `size` bytes (at most 5 MB); the key comes back with it. */
  cvUploadUrl(size: number): Promise<ApiResponse<PresignedUrlResponse>> {
    return apiClient.get("/api/v1/profiles/upload/cv-presigned-url", { params: { size } });
  },
  /** Sends or resends the application; answers with the updated profile. */
  apply(body: InstructorApplicationRequest): Promise<ApiResponse<UserDto>> {
    return apiClient.post("/api/v1/instructor-applications", body);
  },
};

export const PresignedUrlApi = {
  /** Images only (avatars). */
  getPresignedUrl(params: { fileName: string; contentType: string }): Promise<ApiResponse<PresignedUrlResponse>> {
    return apiClient.get("/api/v1/profiles/upload/presigned-url", { params });
  },
};

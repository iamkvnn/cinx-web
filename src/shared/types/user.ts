// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).

// ── Domain types ───────────────────────────────────────────────

export interface UpdateProfileRequest {
  name: string;
  gender?: "MALE" | "FEMALE";
  phoneNumber?: string;
  bio?: string;
  isReceivePushNotification?: boolean;
  avatarFileKey?: string;
  cvFileKey?: string;
}

/** cinx user service UserDto (user/dto/UserDto.java). Roles are not here: read them from the access token. */
export interface UserDto {
  userId?: string;
  name?: string;
  email?: string;
  gender?: "MALE" | "FEMALE";
  isReceivePushNotification?: boolean;
  isInstructorVerified?: boolean;
  instructorApplicationStatus?: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
  instructorApplicationSubmittedAt?: string;
  instructorApplicationRejectionReason?: string;
  avatarUrl?: string;
  phoneNumber?: string;
  bio?: string;
  /** A CV is on file; it is private, so open it through `UserApi.ownCvLink` (or the admin's cv-url). */
  hasCv?: boolean;
  createdAt?: string;
  updatedAt?: string;
  lastAccessAt?: string;
  instructorVerifiedAt?: string;
  partnershipTerminatedAt?: string;
  partnershipTerminationReasonType?: "POLICY_VIOLATION" | "FRAUD_OR_MISCONDUCT" | "COPYRIGHT_VIOLATION" | "INACTIVE_INSTRUCTOR" | "OTHER";
  partnershipTerminationReasonDetail?: string;
  isPartnershipTerminated?: boolean;
  /** The "Hiệu ứng trang trí" switch (profile tab Hiển thị); true when the owl and celebrations may animate. */
  effectsEnabled?: boolean;
}

/** POST /instructor-applications: `cvFileKey` from the CV presign, omitted to keep the CV on file. */
export interface InstructorApplicationRequest {
  cvFileKey?: string;
  bio: string;
}

/** A signed link to a private CV; it stops working at `expiresAt` (UTC). */
export interface CvLink {
  url: string;
  expiresAt: string;
}

export interface UpdateEffectsRequest {
  enabled: boolean;
}

export interface UpdatePreferredCategoriesRequest {
  categoryIds: string[];
}

export type LearningGoal = "CAREER_START" | "SKILL_UP" | "CERTIFICATE" | "PERSONAL";
export type LearnerLevel = "BEGINNER" | "BASIC" | "ADVANCED";
export type ContentLanguage = "VI" | "EN" | "BOTH";

/** The four questions of the onboarding step "Mục tiêu học"; every answer may be missing. */
export interface LearningProfileAnswers {
  goal?: LearningGoal | null;
  level?: LearnerLevel | null;
  minutesPerDay?: number | null;
  contentLanguage?: ContentLanguage | null;
}

/** GET/PUT /api/v1/profiles/me/learning-profile (P1-06). */
export interface LearningProfile extends LearningProfileAnswers {
  categoryIds: string[];
  /** Whether cinx may personalize with it; on until the learner switches it off. */
  personalizationConsent: boolean;
  /** "Thống kê sử dụng": whether product events about the learner may be recorded; on until switched off. */
  usageAnalyticsConsent: boolean;
  /** NONE until the learner answers or skips the questions: the week page invites them meanwhile. */
  status: "NONE" | "SKIPPED" | "COMPLETED";
  updatedAt: string | null;
}

export type LearningProfileRequest = LearningProfileAnswers & {
  categoryIds: string[];
  personalizationConsent?: boolean;
  usageAnalyticsConsent?: boolean;
};

export interface PolicySectionRequest {
  heading: string;
  anchor?: string;
  bodyMarkdown: string;
  orderIndex: number;
}

export interface UpdatePolicyRequest {
  policyType?: "PRIVACY" | "TERMS" | "REFUND" | "COOKIE" | "GENERAL";
  title: string;
  summary?: string;
  effectiveAt?: string;
  displayOrder?: number;
  sections: PolicySectionRequest[];
}

export interface PolicyDetailResponse {
  id?: string;
  policyType?: "PRIVACY" | "TERMS" | "REFUND" | "COOKIE" | "GENERAL";
  slug?: string;
  title?: string;
  summary?: string;
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  versionNumber?: number;
  effectiveAt?: string;
  publishedAt?: string;
  displayOrder?: number;
  sections?: PolicySectionResponse[];
}

export interface PolicySectionResponse {
  id?: string;
  heading?: string;
  anchor?: string;
  bodyMarkdown?: string;
  orderIndex?: number;
}

export interface TerminatePartnershipRequest {
  reasonType: "POLICY_VIOLATION" | "FRAUD_OR_MISCONDUCT" | "COPYRIGHT_VIOLATION" | "INACTIVE_INSTRUCTOR" | "OTHER";
  reasonDetail?: string;
}

export interface DeviceTokenRequest {
  fcmToken: string;
  deviceInfo?: string;
}

export interface CreatePolicyRequest {
  policyType: "PRIVACY" | "TERMS" | "REFUND" | "COOKIE" | "GENERAL";
  slug: string;
  title: string;
  summary?: string;
  effectiveAt?: string;
  displayOrder?: number;
  sections: PolicySectionRequest[];
}

export interface PaginatedMetadata {
  page?: number;
  limit?: number;
  totalElements?: number;
  totalPages?: number;
}

export interface PresignedUrlResponse {
  fileKey?: string;
  presignedUrl?: string;
}

export interface StatisticsByTimeResponse {
  label?: string;
  value?: number;
}

export interface UserStatisticsOverviewResponse {
  newUsersInRange?: number;
  usersByRole?: Record<string, number>;
  instructorsByVerificationStatus?: Record<string, number>;
  newUsersByTime?: StatisticsByTimeResponse[];
  currentTotalUsers?: number;
}

export interface PolicySummaryResponse {
  id?: string;
  policyType?: "PRIVACY" | "TERMS" | "REFUND" | "COOKIE" | "GENERAL";
  slug?: string;
  title?: string;
  summary?: string;
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  versionNumber?: number;
  effectiveAt?: string;
  publishedAt?: string;
  displayOrder?: number;
}

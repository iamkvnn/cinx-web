// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).

// ── Domain types ───────────────────────────────────────────────

export interface BanUserRequest {
  reasonType: "SPAM" | "NEGATIVE_WORDS" | "INSULT" | "POLICY_ABUSE";
  details: string;
  durationDays?: number;
}

export interface VerifyEmailRequest {
  email: string;
  otp: string;
}

export interface SendOtpRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role?: "USER" | "INSTRUCTOR" | "ADMIN";
  gender?: "MALE" | "FEMALE";
  phoneNumber?: string;
  bio?: string;
  cvFileKey?: string;
}

export interface RefreshTokenRequest {
  token: string;
}

export interface TokenResponseDto {
  accessToken?: string;
  refreshToken?: string;
}

export interface AuthRequestDto {
  email: string;
  password: string;
  role: "USER" | "INSTRUCTOR" | "ADMIN";
}

export interface OAuthRequest {
  code: string;
  codeVerifier: string;
  role: "USER" | "INSTRUCTOR" | "ADMIN";
  redirectUri: string;
}

export interface ChangePasswordRequest {
  email: string;
  oldPassword: string;
  newPassword: string;
}

export interface PresignedUrlResponse {
  fileKey?: string;
  presignedUrl?: string;
}

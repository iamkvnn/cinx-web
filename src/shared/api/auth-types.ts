// Mirrors ../cinx/contracts/openapi/cinx-auth.yaml by hand. Platform-neutral: no window, no storage.

/** The Cinx client asking; it becomes the token's `client_id`. */
export type AuthClient = "web" | "mobile" | "admin";

export type AuthLocale = "vi" | "en";

/** Who is signing in from where; the caller fills it, because only the platform knows its device. */
export type DeviceFields = { client: AuthClient; deviceName?: string };

export type AuthUser = { id: string; email: string; name: string; roles: string[] };

export type TokenResponse = {
  status: "AUTHENTICATED";
  accessToken: string;
  /** Seconds, 900. */
  expiresIn: number;
  /** Opaque and single use: reusing a spent one revokes the whole session. */
  refreshToken: string;
  /** Idle lifetime in seconds. */
  refreshExpiresIn: number;
  tokenType: "Bearer";
  sessionId: string;
  user: AuthUser;
};

export type MfaChallenge = {
  status: "MFA_REQUIRED" | "MFA_SETUP_REQUIRED";
  challengeToken: string;
  expiresIn: number;
};

export type LoginResponse = TokenResponse | MfaChallenge;

export type CodeSent = { email: string; expiresInSeconds: number; resendAfterSeconds: number };

export type CodePurpose = "VERIFY_EMAIL" | "RESET_PASSWORD";

export type RegisterRequest = { email: string; password: string; displayName: string; locale?: AuthLocale };
export type VerifyEmailRequest = DeviceFields & { email: string; code: string };
export type ResendCodeRequest = { email: string; purpose: CodePurpose; locale?: AuthLocale };
export type LoginRequest = DeviceFields & { email: string; password: string };
export type GoogleRequest = DeviceFields & { idToken: string; locale?: AuthLocale };
export type MfaLoginRequest = { challengeToken: string; code: string };
export type EmailOnlyRequest = { email: string; locale?: AuthLocale };
export type ResetPasswordRequest = DeviceFields & { email: string; code: string; newPassword: string };
export type ChangePasswordRequest = { currentPassword: string; newPassword: string };

export type TotpSetup = { secret: string; otpauthUri: string };
export type TotpConfirmRequest = { code: string; challengeToken?: string };
/** `tokens` is set only when the confirmation finished a MFA_SETUP_REQUIRED challenge. */
export type TotpConfirmed = { recoveryCodes: string[]; tokens?: TokenResponse };

export type SecuritySummary = {
  email: string;
  hasPassword: boolean;
  googleLinked: boolean;
  totpEnabled: boolean;
  /** True for staff roles: the UI hides "turn off". */
  totpRequired: boolean;
  recoveryCodesLeft?: number;
};

export type AuthSession = {
  id: string;
  client: AuthClient;
  deviceName?: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
};

/** `code` values of the auth problem details (contract § responses.Problem). */
export type AuthErrorCode =
  | "WEAK_PASSWORD" | "VALIDATION_FAILED" | "CODE_INVALID" | "PASSWORD_NOT_SET" | "TOTP_INVALID"
  | "INVALID_CREDENTIALS" | "REFRESH_INVALID" | "CHALLENGE_INVALID" | "GOOGLE_TOKEN_INVALID" | "UNAUTHORIZED"
  | "EMAIL_NOT_VERIFIED" | "ACCOUNT_SUSPENDED" | "ACCOUNT_BANNED" | "GOOGLE_EMAIL_UNVERIFIED" | "MFA_REQUIRED_FOR_ROLE"
  | "SESSION_NOT_FOUND" | "EMAIL_TAKEN" | "TOTP_ALREADY_ENABLED" | "TOTP_NOT_ENABLED"
  | "CODE_EXPIRED" | "ACCOUNT_LOCKED_TEMPORARILY" | "RATE_LIMITED" | "RESEND_TOO_SOON";

/** The `WEAK_PASSWORD` rules `errors` names. */
export type PasswordRule = "LENGTH" | "COMMON" | "MATCHES_EMAIL";

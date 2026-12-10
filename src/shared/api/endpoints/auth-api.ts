import { apiClient } from "@/shared/api/client";
import { toApiError, type ApiError } from "@/shared/api/errors";
import type {
  AuthErrorCode, AuthSession, ChangePasswordRequest, CodeSent, EmailOnlyRequest, GoogleRequest, LoginRequest, LoginResponse,
  MfaLoginRequest, PasswordRule, RegisterRequest, ResendCodeRequest, ResetPasswordRequest, SecuritySummary, TokenResponse,
  TotpConfirmRequest, TotpConfirmed, TotpSetup, VerifyEmailRequest,
} from "@/shared/api/auth-types";

/**
 * The gateway wraps auth bodies in the repository's `ApiResponse` ({ success, data }); a bare body (the contract's own
 * shape) passes through too, so a change on either side does not break the client.
 */
function unwrap<T>(body: unknown): T {
  if (typeof body === "object" && body !== null && "success" in body && "data" in body) return (body as { data: T }).data;
  return body as T;
}

const ANON = { auth: false } as const;
/** Bearer when there is one, but a 401 never signs the user out: the caller reports it (a wrong current password). */
const OPTIONAL = { auth: "optional" } as const;

/**
 * Sign-in, registration, sessions and TOTP (`/api/v1/auth/**`). Public calls carry no token; the rest carry the
 * caller's own. No call here touches storage: the platform keeps the tokens (`features/auth/session.ts` on the web).
 */
export const AuthApi = {
  async register(body: RegisterRequest) {
    return unwrap<CodeSent>(await apiClient.post("/api/v1/auth/register", body, ANON));
  },
  async verifyEmail(body: VerifyEmailRequest) {
    return unwrap<TokenResponse>(await apiClient.post("/api/v1/auth/verify-email", body, ANON));
  },
  async resendCode(body: ResendCodeRequest) {
    return unwrap<CodeSent>(await apiClient.post("/api/v1/auth/resend-code", body, ANON));
  },
  async login(body: LoginRequest) {
    return unwrap<LoginResponse>(await apiClient.post("/api/v1/auth/login", body, ANON));
  },
  async loginMfa(body: MfaLoginRequest) {
    return unwrap<TokenResponse>(await apiClient.post("/api/v1/auth/login/mfa", body, ANON));
  },
  async signInWithGoogle(body: GoogleRequest) {
    return unwrap<LoginResponse>(await apiClient.post("/api/v1/auth/google", body, ANON));
  },
  /** Rotates the refresh token: the answer carries the next one, and the one sent is spent. */
  async refresh(refreshToken: string) {
    return unwrap<TokenResponse>(await apiClient.post("/api/v1/auth/refresh", { refreshToken }, ANON));
  },
  /** Revokes the session that owns the token; 204 also when it is already gone. */
  async logout(refreshToken: string) {
    await apiClient.post("/api/v1/auth/logout", { refreshToken }, ANON);
  },
  async forgotPassword(body: EmailOnlyRequest) {
    return unwrap<CodeSent>(await apiClient.post("/api/v1/auth/password/forgot", body, ANON));
  },
  /** Also sets the first password of a Google-only account. Signs in here, or challenges when TOTP is on. */
  async resetPassword(body: ResetPasswordRequest) {
    return unwrap<LoginResponse>(await apiClient.post("/api/v1/auth/password/reset", body, ANON));
  },
  async changePassword(body: ChangePasswordRequest) {
    await apiClient.post("/api/v1/auth/password/change", body, OPTIONAL);
  },
  async getSecurity() {
    return unwrap<SecuritySummary>(await apiClient.get("/api/v1/auth/me/security"));
  },
  async listSessions() {
    return unwrap<AuthSession[]>(await apiClient.get("/api/v1/auth/sessions"));
  },
  async revokeSession(sessionId: string) {
    await apiClient.delete(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`);
  },
  async revokeOtherSessions() {
    await apiClient.delete("/api/v1/auth/sessions");
  },
  /** Signed in (bearer), or inside a MFA_SETUP_REQUIRED challenge (`challengeToken`, no bearer). */
  async setupTotp(challengeToken?: string) {
    return unwrap<TotpSetup>(await apiClient.post("/api/v1/auth/mfa/totp/setup", challengeToken ? { challengeToken } : {}, OPTIONAL));
  },
  async confirmTotp(body: TotpConfirmRequest) {
    return unwrap<TotpConfirmed>(await apiClient.post("/api/v1/auth/mfa/totp/confirm", body, OPTIONAL));
  },
  async disableTotp(code: string) {
    await apiClient.delete("/api/v1/auth/mfa/totp", { ...OPTIONAL, data: { code } });
  },
  /** Proves a TOTP code; the same session gets a level-2 access token. */
  async stepUp(code: string) {
    return unwrap<TokenResponse>(await apiClient.post("/api/v1/auth/step-up", { code }, OPTIONAL));
  },
};

/** What an auth failure carries beyond its status: the code and the contract's extra properties. */
export type AuthProblem = {
  status?: number;
  code?: AuthErrorCode | (string & {});
  retryAfterSeconds?: number;
  attemptsLeft?: number;
  banExpiresAt?: string | null;
  /** The password rules a WEAK_PASSWORD names. */
  rules: PasswordRule[];
  /** Field-level messages, when `errors` names fields. */
  fields: Record<string, string>;
};

const RULES: PasswordRule[] = ["LENGTH", "COMMON", "MATCHES_EMAIL"];

/** Reads an axios or ApiError failure into the contract's problem shape; `undefined` for a failure with no response. */
export function authProblem(error: unknown): AuthProblem | undefined {
  const api: ApiError | undefined = toApiError(error);
  if (!api) return undefined;
  const body = api.body as Record<string, unknown>;
  const errors = body.errors;
  const fields: Record<string, string> = {};
  if (Array.isArray(errors)) {
    for (const e of errors as { field?: string; message?: string }[]) if (e?.field) fields[e.field] = e.message ?? "";
  } else if (errors && typeof errors === "object") {
    for (const [k, v] of Object.entries(errors as Record<string, unknown>)) if (typeof v === "string") fields[k] = v;
  }
  const flat = JSON.stringify(errors ?? "");
  const num = (v: unknown) => (typeof v === "number" ? v : undefined);
  return {
    status: api.status,
    code: api.code,
    retryAfterSeconds: num(body.retryAfterSeconds),
    attemptsLeft: num(body.attemptsLeft),
    banExpiresAt: typeof body.banExpiresAt === "string" ? body.banExpiresAt : null,
    rules: RULES.filter((rule) => flat.includes(rule)),
    fields,
  };
}

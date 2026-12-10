import type { AuthSession, CodeSent, SecuritySummary, TokenResponse, TotpConfirmed, TotpSetup } from "@/shared/api/auth-types";
import { previewProposal } from "@/shared/config/preview";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureReply, FixtureRoute } from "./types";

const ago = (now: Date, minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

const SENT: CodeSent = { email: "minhanh@example.com", expiresInSeconds: 600, resendAfterSeconds: 60 };

function base64Url(json: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(json));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_");
}

/** What a sign-in answers in a frame: an unsigned token the app only decodes, and a refresh token no server would take. */
function tokens(now: Date): TokenResponse {
  const exp = Math.floor(now.getTime() / 1000) + 900;
  const claims = { sub: "u-learner", sid: "s-preview", client_id: "web", name: "Trần Minh Anh", email: "minhanh@example.com", roles: ["LEARNER"], entitlements: ["assistant.agent.use.learner"], exp };
  return {
    status: "AUTHENTICATED",
    accessToken: `${base64Url({ alg: "none", typ: "at+jwt" })}.${base64Url(claims)}.preview`,
    expiresIn: 900,
    refreshToken: "preview-refresh",
    refreshExpiresIn: 2_592_000,
    tokenType: "Bearer",
    sessionId: "s-preview",
    user: { id: "u-learner", email: "minhanh@example.com", name: "Trần Minh Anh", roles: ["LEARNER"] },
  };
}

function sessions(now: Date, state: FixtureContext["state"]): AuthSession[] {
  const here: AuthSession = { id: "s-here", client: "web", deviceName: "Chrome trên macOS", createdAt: ago(now, 60 * 24 * 12), lastUsedAt: ago(now, 0.3), current: true };
  if (state === "empty") return [here];
  return [
    here,
    { id: "s-phone", client: "mobile", deviceName: "iPhone 17 Pro", createdAt: ago(now, 60 * 24 * 30), lastUsedAt: ago(now, 38), current: false },
    { id: "s-win", client: "web", deviceName: "Edge trên Windows", createdAt: ago(now, 60 * 24 * 40), lastUsedAt: ago(now, 60 * 24 * 3), current: false },
    { id: "s-old", client: "web", deviceName: null, createdAt: ago(now, 60 * 24 * 60), lastUsedAt: ago(now, 60 * 24 * 12), current: false },
  ];
}

const SETUP: TotpSetup = {
  secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
  otpauthUri: "otpauth://totp/Cinx:minhanh%40example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Cinx",
};

const RECOVERY: TotpConfirmed = {
  recoveryCodes: ["k3f9-a2xm", "p8q1-zt4w", "m7c2-hv6n", "d5y0-rb3j", "w9e4-uk1s", "x2g6-nl8p", "t1h7-qa5c", "z4v3-fo9d", "b6j8-ys2m", "r0n5-ew7k"],
};

/** The auth service's answers (`/auth/**`): the sign-in screens and the profile's security tab, with `au-*` flags for their variants. */
export function authRoutes({ state, now }: FixtureContext): FixtureRoute[] {
  const failing = (): FixtureReply | undefined => (state === "error" ? problem(500, "Preview error") : state === "loading" ? "never" : undefined);
  const summary = (): SecuritySummary => ({
    email: "minhanh@example.com",
    hasPassword: !previewProposal("au-google-only"),
    googleLinked: true,
    totpEnabled: previewProposal("au-totp"),
    totpRequired: false,
    recoveryCodesLeft: previewProposal("au-totp") ? 8 : undefined,
  });
  const no = (status: number, code: string, title: string, extra: object = {}): FixtureReply => {
    const base = problem(status, title, code);
    return { ...base, body: { ...base.body, ...extra } };
  };

  return [
    { method: "GET", path: "/auth/me/security", reply: () => failing() ?? ok(summary()) },
    { method: "GET", path: "/auth/sessions", reply: () => failing() ?? ok(sessions(now, state)) },
    { method: "DELETE", path: /^\/auth\/sessions\/([^/]+)$/, reply: () => ({ status: 204 }) },
    { method: "DELETE", path: "/auth/sessions", reply: () => ({ status: 204 }) },
    { method: "POST", path: "/auth/password/change", reply: () => ({ status: 204 }) },
    { method: "POST", path: "/auth/mfa/totp/setup", reply: () => ok(SETUP) },
    { method: "POST", path: "/auth/mfa/totp/confirm", reply: (req) => ((req.body as { code?: string })?.code === "123456" ? ok(RECOVERY) : no(400, "TOTP_INVALID", "Invalid code")) },
    { method: "DELETE", path: "/auth/mfa/totp", reply: () => ({ status: 204 }) },
    // public: a frame can be clicked through (123456 is the code that works)
    { method: "POST", path: "/auth/register", reply: () => ({ status: 202, body: ok(SENT).body }) },
    { method: "POST", path: "/auth/resend-code", reply: () => ({ status: 202, body: ok(SENT).body }) },
    { method: "POST", path: "/auth/password/forgot", reply: () => ({ status: 202, body: ok(SENT).body }) },
    { method: "POST", path: "/auth/verify-email", reply: (req) => ((req.body as { code?: string })?.code === "123456" ? ok(tokens(now)) : no(400, "CODE_INVALID", "Invalid code", { attemptsLeft: 3 })) },
    { method: "POST", path: "/auth/password/reset", reply: (req) => ((req.body as { code?: string })?.code === "123456" ? ok(tokens(now)) : no(400, "CODE_INVALID", "Invalid code", { attemptsLeft: 3 })) },
    {
      method: "POST",
      path: "/auth/login",
      reply: (req) => {
        const body = req.body as { email?: string; password?: string };
        if (body.email?.includes("mfa")) return ok({ status: "MFA_REQUIRED", challengeToken: "preview", expiresIn: 300 });
        return body.password === "wrong" ? no(401, "INVALID_CREDENTIALS", "Invalid credentials") : ok(tokens(now));
      },
    },
    { method: "POST", path: "/auth/login/mfa", reply: (req) => ((req.body as { code?: string })?.code === "123456" ? ok(tokens(now)) : no(400, "TOTP_INVALID", "Invalid code")) },
    { method: "POST", path: "/auth/google", reply: () => ok(tokens(now)) },
    { method: "POST", path: "/auth/refresh", reply: () => ok(tokens(now)) },
    { method: "POST", path: "/auth/logout", reply: () => ({ status: 204 }) },
  ];
}

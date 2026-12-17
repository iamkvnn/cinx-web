import type { APIRequestContext, Page } from "@playwright/test";

/** The local docker stack. Never set these to production. */
export const API = process.env.E2E_API ?? "http://localhost:9090/api/v1";
/** The seed's shared password (scripts/seed/seed.py); the accounts are seed.example.com addresses. */
export const PASSWORD = process.env.E2E_SEED_PASSWORD ?? "Cinx@seed2026";
export const LEARNER = "viet.le@seed.example.com";
export const INSTRUCTOR = "toan.truong@seed.example.com";

const SESSION_KEY = "cinx.auth.session";

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number; sessionId: string; user: { id: string; email: string; name: string; roles: string[] } };

export async function loginByApi(request: APIRequestContext, email: string): Promise<Tokens> {
  const res = await request.post(`${API}/auth/login`, { data: { email, password: PASSWORD, client: "web", deviceName: "e2e" } });
  const body = (await res.json()) as { data: Tokens & { status: string } };
  if (!res.ok() || body.data.status !== "AUTHENTICATED") throw new Error(`login ${email} -> ${res.status()}`);
  return body.data;
}

/** Signs in by API and hands the session to the app, then opens `path`. Sign-in screens have their own specs. */
export async function signIn(page: Page, email: string, path = "/my-learning") {
  const tokens = await loginByApi(page.context().request, email);
  const exp = JSON.parse(Buffer.from(tokens.accessToken.split(".")[1], "base64url").toString()).exp as number;
  await page.goto("/login");
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SESSION_KEY, JSON.stringify({
    accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, expiresAt: exp * 1000, sessionId: tokens.sessionId, user: tokens.user,
  })]);
  await page.goto(path);
  return tokens;
}

/** An authenticated gateway client for data set-up and result checks (the journey itself stays in the UI). */
export function client(request: APIRequestContext, token: string) {
  const headers = { Authorization: `Bearer ${token}` };
  return {
    get: (p: string) => request.get(API + p, { headers }),
    post: (p: string, data?: unknown) => request.post(API + p, { headers, data }),
    delete: (p: string) => request.delete(API + p, { headers }),
  };
}

export const unique = (prefix: string) => `${prefix} e2e-${Date.now().toString(36)}`;

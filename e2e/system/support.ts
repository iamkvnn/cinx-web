import type { APIRequestContext, Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

/** The local docker stack. Never set these to production. */
export const API = process.env.E2E_API ?? "http://localhost:9090/api/v1";
/** The seed's shared password (scripts/seed/seed.py); the accounts are seed.example.com addresses. */
export const PASSWORD = process.env.E2E_SEED_PASSWORD ?? "Cinx@seed2026";
export const LEARNER = "viet.le@seed.example.com";
export const INSTRUCTOR = "toan.truong@seed.example.com";

const SESSION_KEY = "cinx.auth.session";

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number; sessionId: string; user: { id: string; email: string; name: string; roles: string[] } };

// One sign-in per account for the whole suite, and for later runs while the token lives: the gateway allows 20 sign-ins
// per 10 minutes. The file is checked against the API before use, so a reseed or a revoked session signs in again.
const TOKEN_FILE = "e2e/.out/system/tokens.json";
const cached = new Map<string, Tokens>(
  existsSync(TOKEN_FILE) ? (Object.entries(JSON.parse(readFileSync(TOKEN_FILE, "utf8"))) as [string, Tokens][]) : [],
);

function saveTokens() {
  mkdirSync("e2e/.out/system", { recursive: true });
  writeFileSync(TOKEN_FILE, JSON.stringify(Object.fromEntries(cached)));
}

/** Drops a cached token after the account was banned or its sessions revoked. */
export function forgetLogin(email: string) {
  cached.delete(email);
  saveTokens();
}

export async function loginByApi(request: APIRequestContext, email: string): Promise<Tokens> {
  const hit = cached.get(email);
  if (hit) {
    const probe = await request.get(`${API}/notifications/unread-count`, { headers: { Authorization: `Bearer ${hit.accessToken}` } });
    if (probe.ok()) return hit;
    cached.delete(email);
  }
  const res = await request.post(`${API}/auth/login`, { data: { email, password: PASSWORD, client: "web", deviceName: "e2e" } });
  const body = (await res.json()) as { data: Tokens & { status: string } };
  if (!res.ok() || body.data.status !== "AUTHENTICATED") throw new Error(`login ${email} -> ${res.status()}`);
  cached.set(email, body.data);
  saveTokens();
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
    put: (p: string, data?: unknown) => request.put(API + p, { headers, data }),
    delete: (p: string) => request.delete(API + p, { headers }),
  };
}

export const unique = (prefix: string) => `${prefix} e2e-${Date.now().toString(36)}`;

/** The admin app (cinx-fe-admin) of the same local stack. */
export const ADMIN_WEB = process.env.E2E_ADMIN_WEB ?? "http://localhost:5177";
export const ADMIN = "admin@seed.example.com";

function base32Decode(text: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of text.toUpperCase().replace(/=+$/, "")) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/** RFC 6238 code (SHA-1, 30 s, 6 digits) for a TOTP secret. */
export function totpCode(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hmac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 15;
  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Turns on two-step verification for the seeded admin, which the admin app forces at first sign-in. Needs a fresh seed. */
/** The seeded admin's TOTP secret of this stack, kept so a second run needs no reseed (a reseed enrols again and overwrites it). */
const SECRET_FILE = "e2e/.out/system/admin-totp.secret";

export async function enrolAdminTotp(request: APIRequestContext): Promise<string> {
  const login = await request.post(`${API}/auth/login`, { data: { email: ADMIN, password: PASSWORD, client: "admin", deviceName: "e2e" } });
  const challenge = ((await login.json()) as { data: { status: string; challengeToken: string } }).data;
  if (challenge.status === "MFA_REQUIRED" && existsSync(SECRET_FILE)) return readFileSync(SECRET_FILE, "utf8").trim();
  if (challenge.status !== "MFA_SETUP_REQUIRED") throw new Error(`admin is already enrolled (${challenge.status}) and no saved secret; reseed the stack`);
  const setup = await request.post(`${API}/auth/mfa/totp/setup`, { data: { challengeToken: challenge.challengeToken } });
  const secret = ((await setup.json()) as { data: { secret: string } }).data.secret;
  const confirm = await request.post(`${API}/auth/mfa/totp/confirm`, { data: { challengeToken: challenge.challengeToken, code: totpCode(secret) } });
  if (!confirm.ok()) throw new Error(`TOTP confirm failed: ${confirm.status()}`);
  mkdirSync("e2e/.out/system", { recursive: true });
  writeFileSync(SECRET_FILE, secret);
  return secret;
}

/** A published course the learner does not own, found through the API so a test never depends on a fixed id. */
export async function unownedCourse(c: ReturnType<typeof client>) {
  const owned = new Set((((await (await c.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? []).map((e) => e.courseId));
  const page = (await (await c.get("/courses?size=40")).json()) as { data: { content?: { id: string; title: string }[] } | { id: string; title: string }[] };
  const list = Array.isArray(page.data) ? page.data : page.data.content ?? [];
  const found = list.find((x) => !owned.has(x.id));
  if (!found) throw new Error("the seed has no unowned course for this learner");
  return found;
}

/** The admin's access token, from password plus a code of the TOTP secret `enrolAdminTotp` returned. */
let adminCached = "";

export async function adminToken(request: APIRequestContext, secret: string): Promise<string> {
  if (adminCached) return adminCached;
  // a code is accepted once per 30 s step and a UI sign-in may have just used this one
  await new Promise((resolve) => setTimeout(resolve, 30_500 - (Date.now() % 30_000)));
  const login = await request.post(`${API}/auth/login`, { data: { email: ADMIN, password: PASSWORD, client: "admin", deviceName: "e2e-api" } });
  const challenge = ((await login.json()) as { data: { status: string; challengeToken: string } }).data;
  if (challenge.status !== "MFA_REQUIRED") throw new Error(`admin sign-in answered ${challenge.status}`);
  const mfa = await request.post(`${API}/auth/login/mfa`, { data: { challengeToken: challenge.challengeToken, code: totpCode(secret) } });
  if (!mfa.ok()) throw new Error(`admin second step -> ${mfa.status()}`);
  adminCached = ((await mfa.json()) as { data: { accessToken: string } }).data.accessToken;
  return adminCached;
}

/** A local date-time the backend reads, `days` from now. */
export const isoIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 19);

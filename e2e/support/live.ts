import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmdirSync, writeFileSync } from "node:fs";
import type { APIRequestContext, Page } from "@playwright/test";

/** The live stack this suite drives (claude-dev/2026-11-02-e2e-suite § Phase 0); override with E2E_* variables. */
export const WEB = process.env.E2E_WEB ?? "http://localhost:5176";
export const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:5175";
export const API = process.env.E2E_API ?? "http://localhost:9095/api/v1";
/** Mailpit, where the auth service's verification and reset codes land locally. */
export const MAILPIT = process.env.E2E_MAILPIT ?? "http://localhost:8025";
/** The auth API behind the gateway (`/api/v1/auth/**`). */
export const AUTH = `${API}/auth`;

/** Where each app keeps its session in localStorage: cinx-web `features/auth/session-storage.ts`; the admin's key is its own step's choice. */
const SESSION_KEY = { web: "cinx.auth.session", admin: process.env.E2E_ADMIN_SESSION_KEY ?? "cinx-admin.auth" } as const;

const AUTH_DIR = new URL("../.auth/", import.meta.url).pathname;

type Accounts = {
  password: string;
  admin: string;
  staff: Record<string, string[]>;
  ranges: Record<string, { learners: string[]; instructors: string[] }>;
};

/** The seeded accounts an agent may use: its own range only, so parallel specs never share a learner. */
export function accounts(range: string) {
  const all = JSON.parse(readFileSync(AUTH_DIR + "accounts.json", "utf8")) as Accounts;
  const own = all.ranges[range];
  if (!own) throw new Error(`no account range "${range}" in e2e/.auth/accounts.json`);
  return { password: all.password, admin: all.admin, staff: all.staff, ...own };
}

/** A name no other run uses, so tests create their own rows instead of expecting a clean database. */
export function unique(prefix: string) {
  return `${prefix} e2e-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/** Film only: keeps the outcome on screen for a moment so the stitched video shows it. */
export async function hold(page: Page, ms = 1500) {
  await page.waitForTimeout(ms);
}

/** Signs out through the app's own menu is product behaviour; this only clears the browser session for a fresh start. */
export async function clearSession(page: Page) {
  await page.context().clearCookies();
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); }).catch(() => undefined);
}

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number; sessionId: string; user: { id: string; email: string; name: string; roles: string[] } };
type Challenge = { status: "MFA_REQUIRED" | "MFA_SETUP_REQUIRED"; challengeToken: string };

async function post<T>(request: APIRequestContext, path: string, data: unknown): Promise<T> {
  const response = await request.post(AUTH + path, { data });
  const text = await response.text();
  if (!response.ok()) throw new Error(`POST ${path} → ${response.status()}: ${text.slice(0, 300)}`);
  const body = JSON.parse(text) as { success?: boolean; data?: T } & T;
  return ("success" in body && "data" in body ? body.data : body) as T;
}

/** Signs in through the auth API (no form): email and password, then the TOTP step for an account that has one. */
export async function loginByApi(request: APIRequestContext, email: string, password: string, app: "web" | "admin" = "web"): Promise<Tokens> {
  const first = await post<(Tokens & { status: "AUTHENTICATED" }) | (Challenge & Partial<Tokens>)>(request, "/login", { email, password, client: app, deviceName: "e2e" });
  if (first.status === "AUTHENTICATED") return first as Tokens;
  const saved = existsSync(OTP_FILE) ? JSON.parse(readFileSync(OTP_FILE, "utf8")) : {};
  if (first.status === "MFA_SETUP_REQUIRED") {
    const setup = await post<{ secret: string }>(request, "/mfa/totp/setup", { challengeToken: first.challengeToken });
    writeFileSync(OTP_FILE, JSON.stringify({ ...saved, [email]: setup.secret }));
    const done = await post<{ tokens: Tokens }>(request, "/mfa/totp/confirm", { challengeToken: first.challengeToken, code: await freshCode(setup.secret) });
    return done.tokens;
  }
  if (!saved[email]) throw new Error(`no OTP secret saved for ${email} in e2e/.auth/admin-otp.json; reset its TOTP and sign in again`);
  return post<Tokens>(request, "/login/mfa", { challengeToken: first.challengeToken, code: await freshCode(saved[email]) });
}

/** The `Session` the app stores (features/auth/session-storage.ts), from a sign-in answer. */
function storedSession(tokens: Tokens) {
  const exp = (() => {
    try { return JSON.parse(Buffer.from(tokens.accessToken.split(".")[1], "base64url").toString()).exp as number | undefined; } catch { return undefined; }
  })();
  return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, expiresAt: exp ? exp * 1000 : Date.now() + tokens.expiresIn * 1000, sessionId: tokens.sessionId, user: tokens.user };
}

/**
 * Signs in by API and hands the session to the app through localStorage, then opens `path`. The sign-in screens have
 * their own specs; every other journey starts here. The admin app signs in with its OTP step (see `loginByApi`).
 */
export async function signIn(page: Page, email: string, password: string, opts: { app?: "web" | "admin"; path?: string } = {}) {
  const app = opts.app ?? "web";
  const base = app === "admin" ? ADMIN : WEB;
  const tokens = await loginByApi(page.context().request, email, password, app);
  // the origin's storage is only reachable from a page on it
  await page.goto(base + "/login");
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SESSION_KEY[app], JSON.stringify(storedSession(tokens))]);
  await page.goto(base + (opts.path ?? (app === "admin" ? "/" : "/week")));
  await page.waitForURL((url) => url.origin === base && !/^\/(login|register)/.test(url.pathname), { timeout: 30_000 });
}

/** A gateway client carrying the page's own access token (data setup and checks; the journey itself stays in the UI). */
export async function api(page: Page, request: APIRequestContext, client: "cinx-web" | "cinx-admin" = "cinx-web") {
  const storageKey = SESSION_KEY[client === "cinx-admin" ? "admin" : "web"];
  const raw = await page.evaluate((k) => localStorage.getItem(k), storageKey);
  if (!raw) throw new Error(`no ${client} session in the page; sign in first`);
  const token = (JSON.parse(raw) as { accessToken: string }).accessToken;
  const headers = { Authorization: `Bearer ${token}` };
  const url = (path: string) => (path.startsWith("http") ? path : API + path);
  // Playwright's call log prints request headers on a failure; keep the token out of reports
  const masked = <T>(call: Promise<T>) => call.catch((e: Error) => {
    e.message = e.message.replaceAll(token, "***");
    throw e;
  });
  type Opts = { timeout?: number };
  return {
    get: (path: string, o: Opts = {}) => masked(request.get(url(path), { headers, ...o })),
    post: (path: string, data?: unknown, o: Opts = {}) => masked(request.post(url(path), { headers, data, ...o })),
    put: (path: string, data?: unknown, o: Opts = {}) => masked(request.put(url(path), { headers, data, ...o })),
    patch: (path: string, data?: unknown, o: Opts = {}) => masked(request.patch(url(path), { headers, data, ...o })),
    delete: (path: string, o: Opts = {}) => masked(request.delete(url(path), { headers, ...o })),
  };
}


// --- verification codes: Mailpit ---

function curl(method: string, url: string, body?: unknown): string {
  return execFileSync("curl", ["-s", "-X", method, "-H", "Content-Type: application/json", ...(body ? ["-d", JSON.stringify(body)] : []), url], { encoding: "utf8" });
}

/** The newest 6-digit code mailed to `email` (verification or reset), waiting up to `seconds` for the mail. */
export function mailedCode(email: string, seconds = 20): string {
  for (let i = 0; i < seconds * 2; i++) {
    const found = JSON.parse(curl("GET", `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)) as { messages?: { ID: string }[] };
    const id = found.messages?.[0]?.ID;
    if (id) {
      const message = JSON.parse(curl("GET", `${MAILPIT}/api/v1/message/${id}`)) as { Text?: string };
      const code = message.Text?.match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  throw new Error(`no code mailed to ${email} within ${seconds}s (Mailpit at ${MAILPIT})`);
}

/** Verifies a freshly registered account the way a user does: reads the code from Mailpit and confirms it through the API. */
export function verifyUser(email: string) {
  curl("POST", `${AUTH}/verify-email`, { email, code: mailedCode(email), client: "web", deviceName: "e2e" });
}

// --- TOTP for the admin app (RFC 6238; the algorithm follows the auth service, SHA-1 unless E2E_TOTP_ALGO says otherwise) ---
function base32(text: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of text.replace(/[\s=]/g, "").toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret: string, step = Math.floor(Date.now() / 30_000)) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac(process.env.E2E_TOTP_ALGO ?? "sha1", base32(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 0xf;
  return ((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

const OTP_FILE = AUTH_DIR + "admin-otp.json";
const OTP_LOCK = AUTH_DIR + "otp.lock";

/** A TOTP code is refused when used twice, so parallel admin sign-ins take turns: each waits for a step no one used yet. */
async function freshCode(secret: string) {
  for (let i = 0; ; i++) {
    try { mkdirSync(OTP_LOCK); break; } catch { if (i > 400) throw new Error("OTP lock stuck: remove e2e/.auth/otp.lock"); await new Promise((r) => setTimeout(r, 250)); }
  }
  try {
    const saved = existsSync(OTP_FILE) ? JSON.parse(readFileSync(OTP_FILE, "utf8")) : {};
    let step = Math.floor(Date.now() / 30_000);
    if (saved.lastStep && step <= saved.lastStep) {
      await new Promise((r) => setTimeout(r, (saved.lastStep + 1) * 30_000 - Date.now() + 500));
      step = Math.floor(Date.now() / 30_000);
    }
    writeFileSync(OTP_FILE, JSON.stringify({ ...saved, lastStep: step }));
    return totp(secret, step);
  } finally {
    rmdirSync(OTP_LOCK);
  }
}


import { AuthApi } from "@/shared/api/endpoints/auth-api";
import { toApiError } from "@/shared/api/errors";
import type { TokenResponse } from "@/shared/api/auth-types";
import { configureHttpAuth } from "@/shared/api/http";
import { isEmbedded, isHostEmbed } from "@/shared/config/embed";
import { useAuthStore } from "./auth-store";
import { hostAccessToken, hostSession, renewHostToken, requestHostToken, startHostToken } from "./host-token";
import { onSessionChange, readSession, sessionOf, writeSession, type Session } from "./session-storage";

/** Renew this long before the access token ends, so a request never leaves with a dead one. */
const RENEW_AHEAD_MS = 60_000;
/** A token with less left than this is not sent: the 401 path renews it. */
const USABLE_MS = 5_000;
const RETRY_MS = 15_000;
/** setTimeout stops working past ~24 days; a long wait re-arms itself. */
const MAX_WAIT_MS = 6 * 3_600_000;
/** The lock every tab queues on: a refresh token is single use, so two tabs must never spend it at once. */
const REFRESH_LOCK = "cinx-auth-refresh";

function currentPath() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

/** Only a path inside this app is a place to come back to; anything else (`//evil.test`, `https:`) is dropped. */
export function safeReturnUrl(value: string | null | undefined, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return /^\/(login|register|verify-email|forgot-password)(\/|\?|$)/.test(value) ? fallback : value;
}

/** `path` carrying the place to come back to; the home page needs none. */
export const withReturn = (path: string, returnUrl: string) => (returnUrl && returnUrl !== "/" ? `${path}?returnUrl=${encodeURIComponent(returnUrl)}` : path);

/** Sends the visitor to the sign-in screen, then back to `returnUrl`. The mobile app owns sign-in in its WebView. */
export function login(returnUrl: string = currentPath()) {
  if (isHostEmbed()) return Promise.resolve(requestHostToken());
  window.location.assign(withReturn("/login", safeReturnUrl(returnUrl)));
  return Promise.resolve();
}

/** The registration screen, then back to `returnUrl`. */
export function register(returnUrl: string = "/") {
  window.location.assign(withReturn("/register", safeReturnUrl(returnUrl)));
  return Promise.resolve();
}

function apply(session: Session | null) {
  useAuthStore.getState().setSession(session);
  schedule();
}

/** A sign-in finished: keep the tokens and open the session in this tab. */
export function startSession(tokens: TokenResponse) {
  const session = sessionOf(tokens);
  writeSession(session);
  apply(session);
  return session;
}

/** Signs out here: revokes the session on the server (best effort), clears the tokens, and returns to the home page. */
export async function logout() {
  const session = readSession();
  window.clearTimeout(timer);
  // best effort and short: an offline sign-out still clears this device
  if (session?.refreshToken) await Promise.race([AuthApi.logout(session.refreshToken).catch(() => undefined), new Promise((done) => setTimeout(done, 4_000))]);
  writeSession(null);
  window.location.assign("/");
}

// --- renewing ------------------------------------------------------------------------------------------------

let inflight: Promise<string | undefined> | undefined;

/**
 * Renews the session once and answers the new access token. `stale` is the token the caller found dead or about to be:
 * when the stored one differs, another tab already renewed, and its tokens are adopted without a second call.
 */
export function refreshSession(stale?: string): Promise<string | undefined> {
  inflight ??= (navigator.locks ? navigator.locks.request(REFRESH_LOCK, () => refreshLocked(stale)) : refreshLocked(stale)).finally(() => {
    inflight = undefined;
  });
  return inflight;
}

async function refreshLocked(stale?: string): Promise<string | undefined> {
  const stored = readSession();
  if (!stored?.refreshToken) return undefined;
  if (stale && stored.accessToken !== stale) {
    apply(stored);
    return stored.accessToken;
  }
  try {
    const next = sessionOf(await AuthApi.refresh(stored.refreshToken));
    writeSession(next);
    apply(next);
    return next.accessToken;
  } catch (error) {
    if (toApiError(error)?.status !== 401) return undefined;
    // spent or revoked: unless a tab without Web Locks spent it first, the session is over
    const latest = readSession();
    if (latest && latest.refreshToken !== stored.refreshToken) {
      apply(latest);
      return latest.accessToken;
    }
    writeSession(null);
    apply(null);
    return undefined;
  }
}

let timer: number | undefined;

/** Arms the renewal shortly before the access token ends. Every tab arms its own; the lock lets one of them act. */
function schedule() {
  window.clearTimeout(timer);
  const { session } = useAuthStore.getState();
  if (!session?.refreshToken || isEmbedded()) return;
  const wait = Math.min(MAX_WAIT_MS, Math.max(1_000, session.expiresAt - Date.now() - RENEW_AHEAD_MS) + (crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * 3_000);
  timer = window.setTimeout(() => {
    const current = useAuthStore.getState().session;
    if (!current || current.refreshToken !== session.refreshToken) return;
    if (current.expiresAt - Date.now() > RENEW_AHEAD_MS + 5_000) return schedule();
    void refreshSession(current.accessToken).then((token) => {
      // a failed network keeps the session: try again soon, while the old token may still serve
      if (!token && useAuthStore.getState().session) timer = window.setTimeout(schedule, RETRY_MS);
    });
  }, wait);
}

/** In the lesson frame: waits up to ten seconds for the campus tab to renew the stored session, and never renews itself. */
async function renewFromParent(stale?: string) {
  for (let i = 0; i < 20; i++) {
    const stored = readSession();
    if (stored && stored.accessToken !== stale && stored.expiresAt - Date.now() > USABLE_MS) {
      apply(stored);
      return stored.accessToken;
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  return undefined;
}

function renew() {
  if (isHostEmbed()) return renewHostToken();
  const stale = useAuthStore.getState().session?.accessToken;
  return isEmbedded() ? renewFromParent(stale) : refreshSession(stale);
}

/** In the mobile app's WebView: the user is whatever token the app hands over; sign-in is never used. */
function initHostSession() {
  const { setSession } = useAuthStore.getState();
  startHostToken((token) => setSession(hostSession(token)));
  configureHttpAuth({ getAccessToken: hostAccessToken, renew: renewHostToken, onUnauthenticated: () => undefined });
  // nothing valid injected: guards wait on their spinner until the app answers
  if (!hostAccessToken()) requestHostToken();
}

/** Load the stored session, keep the store in sync across tabs, and plug auth into the HTTP client. Call once. */
export async function initSession() {
  if (isHostEmbed()) return initHostSession();

  configureHttpAuth({
    getAccessToken: () => {
      const session = useAuthStore.getState().session;
      return session && session.expiresAt - Date.now() > USABLE_MS ? session.accessToken : undefined;
    },
    renew,
    // a dead session already flipped the store to anonymous, and the guards send the visitor to sign in
    onUnauthenticated: () => undefined,
  });

  onSessionChange(apply);
  // timers sleep in a hidden tab and a laptop lid: check again when the tab is back
  const recheck = () => {
    const session = useAuthStore.getState().session;
    if (session && !isEmbedded() && session.expiresAt - Date.now() < RENEW_AHEAD_MS) void refreshSession(session.accessToken);
  };
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && recheck());
  window.addEventListener("online", recheck);

  const stored = readSession();
  apply(stored);
  if (stored && stored.expiresAt - Date.now() <= USABLE_MS) await renew();
}

import { decodeAccessToken } from "./claims";
import type { Session } from "./session-storage";

/** The access token the mobile app holds, with its expiry in epoch seconds. */
export type HostToken = { accessToken: string; expiresAt: number };

declare global {
  interface Window {
    /** Set by the app before the page loads. */
    __CINX_EMBED_TOKEN__?: { accessToken?: unknown; expiresAt?: unknown };
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}

const REFRESH_AHEAD_MS = 60_000;
const WAIT_MS = 10_000;

let current: HostToken | undefined;
let onToken: ((token: HostToken) => void) | undefined;
let timer: number | undefined;
const waiting = new Set<(token: string) => void>();

function parse(raw: unknown): HostToken | undefined {
  const t = raw as { accessToken?: unknown; expiresAt?: unknown } | null | undefined;
  if (typeof t?.accessToken !== "string" || !t.accessToken || typeof t.expiresAt !== "number" || !Number.isFinite(t.expiresAt)) return undefined;
  return { accessToken: t.accessToken, expiresAt: t.expiresAt };
}

const fresh = (t: HostToken | undefined) => !!t && t.expiresAt * 1000 > Date.now();

/** Asks the app for a new token: `{"type":"cinx:token-request"}` through the React Native WebView bridge. */
export function requestHostToken() {
  window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "cinx:token-request" }));
}

/** Tells the app the viewer left the campus: `{"type":"cinx:close"}`, so the app closes its WebView. */
export function closeHost() {
  window.ReactNativeWebView?.postMessage(JSON.stringify({ type: "cinx:close" }));
}

function accept(token: HostToken) {
  current = token;
  window.clearTimeout(timer);
  // ask for the next one a minute before this one runs out
  timer = window.setTimeout(requestHostToken, Math.max(0, token.expiresAt * 1000 - Date.now() - REFRESH_AHEAD_MS));
  onToken?.(token);
  if (fresh(token)) for (const done of [...waiting]) done(token.accessToken);
}

/**
 * Starts listening for `{"type":"cinx:token","accessToken":"…","expiresAt":<epoch seconds>}` messages on `window`, and
 * returns the token the app injected as `window.__CINX_EMBED_TOKEN__` before load, if any. `cb` runs for every token.
 */
export function startHostToken(cb: (token: HostToken) => void) {
  onToken = cb;
  window.addEventListener("message", (e: MessageEvent) => {
    // the app injects a synthetic event (empty origin) into this page; any other origin must be our own
    if (e.origin !== "" && e.origin !== window.location.origin) return;
    let data: unknown = e.data;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        return;
      }
    }
    if ((data as { type?: unknown } | null)?.type !== "cinx:token") return;
    const token = parse(data);
    if (token) accept(token);
  });
  const injected = parse(window.__CINX_EMBED_TOKEN__);
  if (injected) accept(injected);
  return injected;
}

/** The app's token while it is valid, else undefined. */
export function hostAccessToken() {
  return fresh(current) ? current!.accessToken : undefined;
}

/** Asks the app for a token and waits up to ten seconds for a valid one. */
export function renewHostToken(): Promise<string | undefined> {
  return new Promise((resolve) => {
    const finish = (token?: string) => {
      window.clearTimeout(giveUp);
      waiting.delete(done);
      resolve(token);
    };
    const done = (token: string) => finish(token);
    const giveUp = window.setTimeout(finish, WAIT_MS);
    waiting.add(done);
    requestHostToken();
  });
}

/** The session the store holds for a host token; the user comes from the token's own claims, and it is never renewed here. */
export function hostSession(token: HostToken): Session {
  const claims = decodeAccessToken(token.accessToken);
  return {
    accessToken: token.accessToken,
    refreshToken: null,
    expiresAt: token.expiresAt * 1000,
    sessionId: claims?.sid ?? "",
    user: { id: claims?.sub ?? "", email: claims?.email ?? "", name: claims?.name ?? "", roles: claims?.roles ?? [] },
  };
}

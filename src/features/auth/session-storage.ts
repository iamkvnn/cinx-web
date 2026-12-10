import { isPreviewFrame } from "@/shared/config/preview";
import type { TokenResponse } from "@/shared/api/auth-types";
import { decodeAccessToken } from "./claims";

/** The signed-in user the app keeps; the claims come from the token itself. */
export type SessionUser = { id: string; email: string; name: string; roles: string[] };

/** What localStorage holds under `KEY`: one tab renews, the others read it through the `storage` event. */
export type Session = {
  accessToken: string;
  /** Null for the mobile host's token, which this page never renews. */
  refreshToken: string | null;
  /** Epoch milliseconds. */
  expiresAt: number;
  sessionId: string;
  user: SessionUser;
};

export const SESSION_KEY = "cinx.auth.session";

// a dev preview frame keeps its fake session in memory, so the real one in localStorage is never touched
const memory = new Map<string, string>();
const inMemory = import.meta.env.DEV && isPreviewFrame();

function read(): string | null {
  if (inMemory) return memory.get(SESSION_KEY) ?? null;
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function isSession(value: unknown): value is Session {
  const s = value as Partial<Session> | null;
  return !!s && typeof s.accessToken === "string" && typeof s.expiresAt === "number" && typeof s.sessionId === "string" && !!s.user && typeof s.user.id === "string";
}

export function readSession(): Session | null {
  const raw = read();
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSession(session: Session | null) {
  if (inMemory) {
    if (session) memory.set(SESSION_KEY, JSON.stringify(session));
    else memory.delete(SESSION_KEY);
    return;
  }
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // storage blocked: the session lasts for this page view only
  }
}

/** Runs `cb` when another tab changes the stored session. */
export function onSessionChange(cb: (session: Session | null) => void) {
  const handler = (event: StorageEvent) => {
    if (event.key === SESSION_KEY || event.key === null) cb(readSession());
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

/** The session a sign-in or a refresh answer makes. The token's own `exp` outranks the clock-relative `expiresIn`. */
export function sessionOf(tokens: TokenResponse): Session {
  const exp = decodeAccessToken(tokens.accessToken)?.exp;
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: exp ? exp * 1000 : Date.now() + tokens.expiresIn * 1000,
    sessionId: tokens.sessionId,
    user: { id: tokens.user.id, email: tokens.user.email, name: tokens.user.name, roles: tokens.user.roles },
  };
}

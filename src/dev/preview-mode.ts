import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { writeSession, type Session } from "@/features/auth/session-storage";
import { http } from "@/shared/api/http";
import { env } from "@/shared/config/env";
import { PREVIEW_FRAME_PREFIX } from "@/shared/config/preview";
import { fixtureRoutes, PERSONA_CLAIMS } from "./fixtures";
import type { FixtureReply, FixtureRequest, FixtureRoute, Persona, PreviewState } from "./fixtures/types";

/**
 * Preview mode: a dev-only frame, named `cinx-preview:<persona>:<state>`, that runs the real
 * app on fixtures. It holds a fake signed-in user in memory, answers axios and API fetches
 * from `src/dev/fixtures`, and silences the notification socket. `/dev/preview` and the
 * Playwright check (`e2e/`) both open routes this way, so what is reviewed is what is checked.
 */

const PERSONAS: Persona[] = ["guest", "learner", "instructor"];
const STATES: PreviewState[] = ["default", "empty", "error", "loading"];
const API = `${env.apiUrl}/api/v1`;

/** What the frame exposes to `/dev/preview` and to Playwright. */
export type PreviewProbe = { persona: Persona; state: PreviewState; misses: string[] };

declare global {
  interface Window {
    __cinxPreview?: PreviewProbe;
  }
}

export function parseFrameName(name: string): { persona: Persona; state: PreviewState } {
  const [persona, state] = name.slice(PREVIEW_FRAME_PREFIX.length).split(":");
  return {
    persona: PERSONAS.includes(persona as Persona) ? (persona as Persona) : "learner",
    state: STATES.includes(state as PreviewState) ? (state as PreviewState) : "default",
  };
}

function base64Url(json: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(json));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_");
}

/** An unsigned token: the app only decodes the payload (`claims.ts`), and nothing here reaches a server. */
function fakeSession(persona: Exclude<Persona, "guest">): Session {
  const claims = PERSONA_CLAIMS[persona];
  return {
    accessToken: `${base64Url({ alg: "none", typ: "at+jwt" })}.${base64Url(claims)}.preview`,
    refreshToken: "preview",
    // a year out: the renewal timer never fires inside a frame
    expiresAt: Date.now() + 365 * 86_400_000,
    sessionId: "s-preview",
    user: { id: claims.sub, email: claims.email ?? "", name: claims.name ?? "", roles: claims.roles ?? [] },
  };
}

function resolve(routes: FixtureRoute[], req: FixtureRequest): FixtureReply | undefined {
  for (const route of routes) {
    if (route.method && route.method !== req.method) continue;
    if (typeof route.path === "string") {
      if (route.path === req.path) return route.reply(req, null);
    } else {
      const match = req.path.match(route.path);
      if (match) return route.reply(req, match);
    }
  }
  return undefined;
}

function parseBody(data: unknown) {
  if (typeof data !== "string") return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}

export async function installPreviewMode() {
  const { persona, state } = parseFrameName(window.name);
  const routes = fixtureRoutes({ persona, state, now: new Date() });
  const probe: PreviewProbe = { persona, state, misses: [] };
  window.__cinxPreview = probe;

  /** The fixture for one API call; a miss answers 404, never 401, because a 401 would try to renew a session that does not exist. */
  const answer = (method: string, url: URL, body: unknown): Exclude<FixtureReply, "never"> | "never" => {
    const path = url.href.startsWith(API) ? url.pathname.slice(new URL(API).pathname.length) : url.pathname;
    const reply = url.href.startsWith(API) ? resolve(routes, { method, path, query: url.searchParams, body }) : undefined;
    if (reply) return reply;
    const miss = `${method} ${url.pathname}${url.search}`;
    if (!probe.misses.includes(miss)) probe.misses.push(miss);
    console.error(`[preview] no fixture for ${miss}`);
    return { status: 404, body: { type: "about:blank", title: "No fixture", status: 404, detail: miss } };
  };

  http.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const reply = answer((config.method ?? "get").toUpperCase(), new URL(http.getUri(config)), parseBody(config.data));
    if (reply === "never") return new Promise<never>(() => {});
    const response: AxiosResponse = {
      data: reply.body ?? null,
      status: reply.status ?? 200,
      statusText: "",
      headers: { "content-type": reply.contentType ?? "application/json" },
      config,
      request: {},
    };
    if (config.validateStatus?.(response.status) ?? response.status < 300) return response;
    throw new AxiosError(`Request failed with status code ${response.status}`, AxiosError.ERR_BAD_RESPONSE, config, {}, response);
  };

  // the assistant stream and the analytics keepalive use fetch, not axios
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
    if (!url.href.startsWith(env.apiUrl)) return realFetch(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const reply = answer(method, url, parseBody(init?.body));
    if (reply === "never") return new Promise<never>(() => {});
    const text = typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body ?? null);
    return new Response(reply.status === 204 ? null : text, { status: reply.status ?? 200, headers: { "Content-Type": reply.contentType ?? "application/json" } });
  };

  // the notification socket (STOMP) stays connecting forever; Vite's own HMR socket is left alone
  const RealSocket = window.WebSocket;
  const apiSocket = env.apiUrl.replace(/^http/, "ws");
  window.WebSocket = new Proxy(RealSocket, {
    construct(target, args: ConstructorParameters<typeof WebSocket>) {
      return String(args[0]).startsWith(apiSocket) ? new SilentSocket(String(args[0])) : new target(...args);
    },
  });

  writeSession(persona === "guest" ? null : fakeSession(persona));
}

/** A WebSocket that never opens, sends nothing and raises no error. */
class SilentSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;
  readyState = 0;
  protocol = "";
  extensions = "";
  bufferedAmount = 0;
  binaryType: BinaryType = "blob";
  onopen: ((ev: Event) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  readonly url: string;
  constructor(url: string) {
    super();
    this.url = url;
  }
  send() {}
  close() {
    this.readyState = 3;
  }
}

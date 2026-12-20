import { expect, type Page, type Route } from "@playwright/test";

/** The API origin the flow config gives the app (`VITE_API_URL`); nothing listens there. */
export const API = "http://api.flow.test";
const SESSION_KEY = "cinx.auth.session";

export type Persona = "guest" | "learner" | "instructor" | "admin";
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface Call {
  method: Method;
  path: string;
  query: URLSearchParams;
  body: unknown;
  headers: Record<string, string>;
}

export interface Reply {
  status?: number;
  /** Sent as is; use `ok()` for the common envelope. */
  body?: unknown;
  /** Milliseconds before the answer, to see a loading state. */
  delay?: number;
  /** Fail at the network level: offline, connection reset. */
  abort?: boolean;
}

type Handler = Reply | ((call: Call, n: number) => Reply | Promise<Reply>);

/** The envelope most endpoints answer with. */
export const ok = <T>(data: T): Reply => ({ status: 200, body: { success: true, message: "ok", data } });
export const created = <T>(data: T): Reply => ({ status: 201, body: { success: true, message: "ok", data } });
export const page = <T>(items: T[], pageNo = 1, limit = 20): Reply => ({
  status: 200,
  body: { success: true, data: items, meta: { page: pageNo, limit, totalElements: items.length, totalPages: items.length ? Math.ceil(items.length / limit) : 0 } },
});
/** An RFC 9457 problem, as the gateway sends it. */
export const problem = (status: number, code: string, detail = code, errors?: { field: string; message: string }[]): Reply => ({
  status,
  body: { type: `urn:cinx:problem:${code.toLowerCase()}`, title: code, status, detail, code, ...(errors ? { errors } : {}) },
});

function b64(json: unknown) {
  return Buffer.from(JSON.stringify(json)).toString("base64url");
}

const CLAIMS: Record<Exclude<Persona, "guest">, { sub: string; name: string; email: string; roles: string[] }> = {
  learner: { sub: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", roles: ["LEARNER"] },
  instructor: { sub: "u-instructor", name: "Nguyễn Thu Hà", email: "thuha@example.com", roles: ["LEARNER", "INSTRUCTOR"] },
  admin: { sub: "u-admin", name: "Admin", email: "admin@example.com", roles: ["ADMIN"] },
};

/** An unsigned token: the app only reads the payload, and nothing here reaches a server. */
export function fakeToken(persona: Exclude<Persona, "guest">) {
  const c = CLAIMS[persona];
  return `${b64({ alg: "none", typ: "at+jwt" })}.${b64({ ...c, iat: 1, exp: 4_000_000_000, roles: c.roles })}.flow`;
}

/**
 * Answers `/api/v1/**` for one test. Every request must be answered by a handler registered with `on`;
 * one that is not fails the test at `done()`, so a test never passes on a call it did not expect.
 */
export class Api {
  readonly calls: Call[] = [];
  private readonly handlers: { method: Method; path: RegExp; handler: Handler; n: number }[] = [];
  private readonly unhandled: string[] = [];
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async start() {
    await this.page.route(`${API}/**`, (route) => this.answer(route));
    // fonts, avatars and anything else outside the app are not part of a flow
    await this.page.route((url) => !url.href.startsWith("http://localhost") && !url.href.startsWith(API), (route) => route.abort("blockedbyclient"));
  }

  /** Registers the answer for `METHOD /api/v1<path>`; `path` is a string (exact) or a RegExp matched on the path after `/api/v1`. */
  on(method: Method, path: string | RegExp, handler: Handler) {
    const re = typeof path === "string" ? new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) : path;
    this.handlers.unshift({ method, path: re, handler, n: 0 });
    return this;
  }

  /** Answers every GET nobody else claimed (the page behind a redirect, side requests the test does not care about). */
  quietGets(reply: Reply = problem(404, "NOT_FOUND")) {
    this.handlers.push({ method: "GET", path: /.*/, handler: reply, n: 0 });
    return this;
  }

  /** The requests made so far to `METHOD path`. */
  to(method: Method, path: string | RegExp) {
    return this.calls.filter((c) => c.method === method && (typeof path === "string" ? c.path === path : path.test(c.path)));
  }

  /** Fails the test when a request had no handler. Call at the end of every test that used the API. */
  done() {
    expect(this.unhandled, "requests with no handler").toEqual([]);
  }

  private async answer(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const rawMethod = req.method();
    const method = rawMethod as Method;
    let body: unknown = undefined;
    const raw = req.postData();
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        body = raw;
      }
    }
    if (rawMethod === "OPTIONS") return route.fulfill({ status: 204, headers: cors() });
    const call: Call = { method, path, query: url.searchParams, body, headers: req.headers() };
    this.calls.push(call);
    const hit = this.handlers.find((h) => h.method === method && h.path.test(path));
    if (!hit) {
      this.unhandled.push(`${method} ${path}`);
      return route.fulfill({ status: 599, headers: cors(), contentType: "application/json", body: JSON.stringify({ code: "NO_HANDLER", detail: `${method} ${path}` }) });
    }
    hit.n += 1;
    const reply = typeof hit.handler === "function" ? await hit.handler(call, hit.n) : hit.handler;
    if (reply.delay) await new Promise((r) => setTimeout(r, reply.delay));
    if (reply.abort) return route.abort("connectionreset");
    return route.fulfill({ status: reply.status ?? 200, headers: cors(), contentType: "application/json", body: JSON.stringify(reply.body ?? {}) });
  }
}

function cors() {
  return { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
}

/** Starts the API mock and, for a signed-in persona, hands the app a session before it loads. */
export async function flow(page: Page, persona: Persona = "guest") {
  const api = new Api(page);
  await api.start();
  if (persona !== "guest") {
    const c = CLAIMS[persona];
    await page.addInitScript(([key, session]) => localStorage.setItem(key, session), [SESSION_KEY, JSON.stringify({
      accessToken: fakeToken(persona), refreshToken: "flow", expiresAt: Date.now() + 365 * 86_400_000, sessionId: "s-flow",
      user: { id: c.sub, email: c.email, name: c.name, roles: c.roles },
    })] as const);
  }
  return api;
}

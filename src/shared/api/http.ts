import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { env } from "@/shared/config/env";
import { ApiError, toApiError } from "./errors";

/**
 * The single HTTP client. Authentication is plugged in by features/auth at
 * startup (configureHttpAuth) so that shared code never imports a feature.
 */
type AuthHooks = {
  getAccessToken: () => string | undefined;
  /** Renew the session once; resolves to the new access token or undefined. */
  renew: () => Promise<string | undefined>;
  /** Called when the session cannot be recovered. */
  onUnauthenticated: () => void;
};

let auth: AuthHooks | undefined;
let renewing: Promise<string | undefined> | undefined;

export function configureHttpAuth(hooks: AuthHooks) {
  auth = hooks;
}

/** For the rare call that cannot go through axios (a streamed fetch). */
export function getAccessToken() {
  return auth?.getAccessToken();
}

declare module "axios" {
  interface AxiosRequestConfig {
    /** true (default): send the token and recover a 401. "optional": send it if present, never redirect. false: anonymous. */
    authMode?: boolean | "optional";
  }
}

/** A 401 that is the answer itself (a wrong password, a spent refresh token), not an expired access token: no renew, no sign-out. */
const ANSWER_CODES = new Set(["INVALID_CREDENTIALS", "REFRESH_INVALID", "CHALLENGE_INVALID", "GOOGLE_TOKEN_INVALID"]);

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

export const http = axios.create({
  baseURL: env.apiUrl,
  timeout: 30_000,
  headers: { Accept: "application/json" },
});

http.interceptors.request.use((config) => {
  if (config.authMode !== false) {
    const token = auth?.getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function renewOnce() {
  renewing ??= (auth?.renew() ?? Promise.resolve(undefined)).finally(() => {
    renewing = undefined;
  });
  return renewing;
}

/** A streamed fetch got a 401: renew as the axios path does; the new token, or undefined after the sign-out. */
export async function renewAfterUnauthorized() {
  const token = await renewOnce().catch(() => undefined);
  if (!token) auth?.onUnauthenticated();
  return token;
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const status = error.response?.status;

    const code = (error.response?.data as { code?: string } | undefined)?.code;
    if (status === 401 && config && config.authMode !== false && !config._retried && !ANSWER_CODES.has(code ?? "")) {
      config._retried = true;
      const token = await renewOnce().catch(() => undefined);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return http(config);
      }
      if (config.authMode !== "optional") auth?.onUnauthenticated();
    }

    return Promise.reject(toApiError(error) ?? error);
  },
);

export { ApiError };

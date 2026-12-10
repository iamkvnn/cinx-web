import type { AxiosRequestConfig } from "axios";
import { http } from "./http";

type Primitive = string | number | boolean;

export type RequestOptions = {
  /** See AxiosRequestConfig.authMode. */
  auth?: boolean | "optional";
  params?: Record<string, Primitive | Primitive[] | undefined | null>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Overrides the 30 s default, for a call that waits on a model. */
  timeout?: number;
  /** A DELETE with a body (turning TOTP off sends the code). */
  data?: unknown;
  /** "text" for a body that is not JSON (a YAML download). */
  responseType?: "json" | "text" | "blob";
};

/** Drop empty values; arrays repeat the key (ids=a&ids=b), as the backend expects. */
function cleanParams(params: RequestOptions["params"]) {
  if (!params) return undefined;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      value.filter((v) => v !== "").forEach((v) => search.append(key, String(v)));
    } else {
      search.set(key, String(value));
    }
  }
  return search;
}

function config(options?: RequestOptions): AxiosRequestConfig {
  return {
    authMode: options?.auth ?? true,
    params: cleanParams(options?.params),
    headers: options?.headers,
    signal: options?.signal,
    timeout: options?.timeout,
    ...(options?.data !== undefined ? { data: options.data } : {}),
    ...(options?.responseType ? { responseType: options.responseType } : {}),
  };
}

/** Thin typed facade over the axios instance; API modules call only this. */
export const apiClient = {
  get: async <T>(path: string, options?: RequestOptions) => (await http.get<T>(path, config(options))).data,
  post: async <T>(path: string, body?: unknown, options?: RequestOptions) =>
    (await http.post<T>(path, body, config(options))).data,
  put: async <T>(path: string, body?: unknown, options?: RequestOptions) =>
    (await http.put<T>(path, body, config(options))).data,
  patch: async <T>(path: string, body?: unknown, options?: RequestOptions) =>
    (await http.patch<T>(path, body, config(options))).data,
  delete: async <T>(path: string, options?: RequestOptions) => (await http.delete<T>(path, config(options))).data,
};

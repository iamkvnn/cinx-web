import type { ApiResponse } from "@/shared/types";

/** The `data` of an API envelope; `fallback` stands in when the server sent none (`unwrap(Api.list(), [])`). */
export async function unwrap<T>(request: Promise<ApiResponse<T>>): Promise<T | undefined>;
export async function unwrap<T>(request: Promise<ApiResponse<T>>, fallback: T): Promise<T>;
export async function unwrap<T>(request: Promise<ApiResponse<T>>, fallback?: T) {
  return (await request).data ?? fallback;
}

import { isAxiosError } from "axios";

/** RFC 9457 problem body as the cinx services write it (common/.../ProblemDetailFactory). */
export type ProblemDetail = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  resetsAt?: string;
  instance?: string;
  code?: string;
  timestamp?: string;
  traceId?: string;
  errors?: { field: string; message: string; rejectedValue?: unknown }[];
  /** Legacy ApiResponse failure bodies still carry `message`. */
  message?: string;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly body: ProblemDetail;

  constructor(status: number, body: ProblemDetail) {
    super(body.detail || body.message || body.title || `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.body = body;
  }
}

export function toApiError(error: unknown): ApiError | undefined {
  if (error instanceof ApiError) return error;
  if (isAxiosError(error) && error.response) {
    const data = error.response.data;
    const body: ProblemDetail =
      typeof data === "object" && data !== null ? (data as ProblemDetail) : { message: String(data ?? "") };
    return new ApiError(error.response.status, body);
  }
  return undefined;
}

export function getErrorMessage(error: unknown, fallback: string) {
  const apiError = toApiError(error);
  if (apiError) {
    const fieldErrors = apiError.body.errors?.map((e) => `${e.field}: ${e.message}`).join("; ");
    return fieldErrors || apiError.message || fallback;
  }
  if (error instanceof Error) return error.message || fallback;
  return fallback;
}

import { z } from "zod";

const EnvSchema = z.object({
  VITE_API_URL: z.url().default("http://localhost:9090"),
  /** The Google OAuth web client id for Google Identity Services; unset hides "Tiếp tục với Google". */
  VITE_GOOGLE_CLIENT_ID: z.string().optional(),
  /** The campus service, when it is not reached through the gateway's `/campus` route (local runs). */
  VITE_CAMPUS_URL: z.url().optional(),
});

const parsed = EnvSchema.safeParse(import.meta.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${z.prettifyError(parsed.error)}`);
}

export const env = {
  apiUrl: parsed.data.VITE_API_URL.replace(/\/$/, ""),
  googleClientId: parsed.data.VITE_GOOGLE_CLIENT_ID?.trim() || undefined,
  campusUrl: (parsed.data.VITE_CAMPUS_URL ?? `${parsed.data.VITE_API_URL.replace(/\/$/, "")}/campus`).replace(/\/$/, ""),
  isDev: import.meta.env.DEV,
} as const;

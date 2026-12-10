import { useQuery } from "@tanstack/react-query";
import { AuthApi } from "@/shared/api/endpoints/auth-api";

export const securityKeys = { summary: ["auth", "security"] as const, sessions: ["auth", "sessions"] as const };

/** What the security tab shows: password, Google, TOTP. */
export function useSecurity() {
  return useQuery({ queryKey: securityKeys.summary, queryFn: () => AuthApi.getSecurity(), staleTime: 60_000 });
}

/** The account's active sessions, the current one flagged; fresh on every visit, since another device may have changed it. */
export function useSessions() {
  return useQuery({ queryKey: securityKeys.sessions, queryFn: () => AuthApi.listSessions(), staleTime: 0 });
}

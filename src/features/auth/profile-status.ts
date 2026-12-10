import { useQuery } from "@tanstack/react-query";
import { UserApi } from "@/shared/api/endpoints/user-api";
import { toApiError } from "@/shared/api/errors";
import type { UserDto } from "@/shared/types";
import { useAuthStore } from "./auth-store";

/** The cache entry of GET /profiles/me, shared with features/profile: null while the user has no profile yet. */
export const currentProfileKey = ["profiles", "me"] as const;

/** The signed-in user's profile, or null before onboarding (the user service answers 404). */
export async function fetchCurrentProfile(): Promise<UserDto | null> {
  try {
    return (await UserApi.getCurrentUser()).data ?? null;
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

export const currentProfileQuery = { queryKey: currentProfileKey, queryFn: fetchCurrentProfile, staleTime: 5 * 60_000 };

export type OnboardingStatus = "loading" | "anonymous" | "required" | "done";

/**
 * Whether the signed-in user still has to onboard. Decided by the profile, never by a token claim, so finishing
 * onboarding needs no new token. A failed lookup counts as done: the pages then report their own errors.
 */
export function useOnboardingStatus(): OnboardingStatus {
  const status = useAuthStore((s) => s.status);
  const profile = useQuery({ ...currentProfileQuery, enabled: status === "authenticated" });
  if (status === "loading") return "loading";
  if (status === "anonymous") return "anonymous";
  if (profile.isPending) return "loading";
  return profile.data === null ? "required" : "done";
}

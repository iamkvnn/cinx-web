import type { QueryClient } from "@tanstack/react-query";
import type { UserDto } from "@/shared/types";
import { currentProfileKey, currentProfileQuery } from "./profile-status";

/**
 * The step the onboarding page awaits after its POST: the saved profile goes into the cache the routing reads, so
 * the app opens in the SPA with the same token. Without a profile in hand (a 409, saved by an earlier attempt), it
 * is fetched.
 */
export async function completeOnboarding(queryClient: QueryClient, profile?: UserDto) {
  if (profile) {
    queryClient.setQueryData(currentProfileKey, profile);
    return;
  }
  await queryClient.fetchQuery({ ...currentProfileQuery, staleTime: 0 });
}

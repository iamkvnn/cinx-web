import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { currentProfileQuery, useAuthStore, useOnboardingStatus } from "@/features/auth";
import { UserApi } from "@/shared/api/endpoints/user-api";
import type { LearningProfile, LearningProfileRequest } from "@/shared/types";

export const profileKeys = { me: currentProfileQuery.queryKey, learning: ["profiles", "me", "learning"] as const };

/** The learner's learning profile (P1-06); an empty one with status NONE before they answer. */
export function useLearningProfile() {
  const ready = useOnboardingStatus() === "done";
  return useQuery({
    queryKey: profileKeys.learning,
    queryFn: async () => (await UserApi.learningProfile()).data,
    enabled: ready,
    staleTime: 5 * 60_000,
  });
}

/** Save (the profile tab) or skip (the week page invite); either way the cached profile becomes the server's answer. */
export function useLearningProfileWrite() {
  const queryClient = useQueryClient();
  const store = (profile?: LearningProfile) => {
    if (profile) queryClient.setQueryData(profileKeys.learning, profile);
  };
  return {
    save: useMutation({
      mutationFn: async (body: LearningProfileRequest) => (await UserApi.saveLearningProfile(body)).data,
      onSuccess: store,
    }),
    skip: useMutation({
      mutationFn: async () => (await UserApi.skipLearningProfile()).data,
      onSuccess: store,
    }),
  };
}

/** The "Hiệu ứng trang trí" switch; the cached profile becomes the server's answer, which the effects store follows. */
export function useEffectsWrite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabled: boolean) => (await UserApi.updateEffects({ enabled })).data,
    onSuccess: (user) => {
      if (user) queryClient.setQueryData(profileKeys.me, user);
    },
  });
}

/** The signed-in user's profile; undefined for visitors and before onboarding. */
export function useCurrentUser() {
  const ready = useAuthStore((s) => s.status === "authenticated");
  return useQuery({ ...currentProfileQuery, enabled: ready, select: (user) => user ?? undefined });
}

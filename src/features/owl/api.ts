import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth";
import { OwlWardrobeApi } from "@/shared/api/endpoints/learning-api";
import type { OwlOutfit } from "@/shared/types";

export const owlKeys = { wardrobe: ["learning", "owl", "wardrobe"] as const };

/** The signed-in learner's owl wardrobe (outfit, items with what is theirs, best streak); off for visitors. */
export function useOwlWardrobe() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  return useQuery({
    queryKey: owlKeys.wardrobe,
    queryFn: async () => (await OwlWardrobeApi.getMine()).data ?? null,
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** What this learner's owl wears; null for visitors and until the wardrobe has loaded (the default look). */
export function useMyOwlOutfit(): OwlOutfit | null {
  return useOwlWardrobe().data?.equipped ?? null;
}

export function useEquipOwl() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (outfit: OwlOutfit) => (await OwlWardrobeApi.equip(outfit)).data ?? null,
    onSuccess: (data) => { if (data) queryClient.setQueryData(owlKeys.wardrobe, data); },
  });
}

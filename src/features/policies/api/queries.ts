import { useQuery } from "@tanstack/react-query";
import { PolicyApi } from "@/shared/api/endpoints/policy-api";
import { toApiError } from "@/shared/api/errors";

export const policyKeys = {
  all: ["policies"] as const,
  bySlug: (slug: string) => ["policies", slug] as const,
};

/** The published policies. Shared by the list page, the reading page's "other policies" and the footer links. */
export function usePolicies() {
  return useQuery({
    queryKey: policyKeys.all,
    queryFn: async () => (await PolicyApi.getPublishedPolicies()).data ?? [],
    staleTime: 5 * 60_000,
  });
}

/** One published policy. A 404 is an answer (shown as "not found"), so it is not retried. */
export function usePolicy(slug: string) {
  return useQuery({
    queryKey: policyKeys.bySlug(slug),
    queryFn: async () => (await PolicyApi.getPublishedPolicyBySlug(slug)).data ?? null,
    retry: (count, error) => toApiError(error)?.status !== 404 && count < 2,
    staleTime: 5 * 60_000,
    enabled: Boolean(slug),
  });
}

import { selectUserId, useAuthStore } from "@/features/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import type { AssistantPlacement, SuggestionKind, SuggestionOutcome } from "@/shared/types";

export const assistantKeys = {
  all: ["assistant"] as const,
  capabilities: (placement: AssistantPlacement) => ["assistant", "capabilities", placement] as const,
  policy: ["assistant", "ai-policy"] as const,
  usage: ["assistant", "usage"] as const,
  models: ["assistant", "models"] as const,
  sessions: ["assistant", "sessions"] as const,
  memories: ["assistant", "memories"] as const,
  memoryConsent: ["assistant", "memory-consent"] as const,
  pendingAction: (actionId: string) => ["assistant", "pending-action", actionId] as const,
  suggestion: (kind: SuggestionKind, subjectId: string) => ["assistant", "suggestion", kind, subjectId] as const,
  automation: (scope: "COURSE" | "ASSIGNMENT", scopeId: string) => ["assistant", "automation", scope, scopeId] as const,
};

/** What the composer's model picker offers; a failure just leaves the picker out. */
export function useAssistantModels(enabled = true) {
  return useQuery({
    queryKey: assistantKeys.models,
    queryFn: ({ signal }) => AssistantApi.models({ signal }),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

/** The background suggestion for one subject; polled only while CozX is still making it. */
export function useSuggestion<P>(kind: SuggestionKind, subjectId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: assistantKeys.suggestion(kind, subjectId ?? ""),
    queryFn: ({ signal }) => AssistantApi.suggestion<P>(kind, subjectId as string, { signal }),
    enabled: enabled && !!subjectId,
    refetchInterval: (query) => (query.state.data?.status === "PENDING" ? 5000 : false),
    retry: false,
  });
}

/** What the person did with a ready suggestion: the acceptance rate feeds the evals. */
export function useSuggestionOutcome(kind: SuggestionKind, subjectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, outcome }: { id: string; outcome: SuggestionOutcome }) => AssistantApi.suggestionOutcome(id, outcome),
    onSettled: () => queryClient.invalidateQueries({ queryKey: assistantKeys.suggestion(kind, subjectId) }),
  });
}

export function useAutomationSettings(scope: "COURSE" | "ASSIGNMENT", scopeId: string | undefined, courseId: string | undefined) {
  return useQuery({
    queryKey: assistantKeys.automation(scope, scopeId ?? ""),
    queryFn: ({ signal }) => AssistantApi.automationSettings(scope, scopeId as string, courseId as string, { signal }),
    enabled: !!scopeId && !!courseId,
  });
}

export function useSetAutomation(scope: "COURSE" | "ASSIGNMENT", scopeId: string, courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, enabled }: { kind: SuggestionKind; enabled: boolean }) =>
      AssistantApi.setAutomation({ scope, scopeId, courseId, kind, enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: assistantKeys.automation(scope, scopeId) }),
  });
}

/** The action as it stands now: a card replayed from history may have been decided already. */
export function usePendingActionStatus(actionId: string) {
  return useQuery({
    queryKey: assistantKeys.pendingAction(actionId),
    queryFn: ({ signal }) => AssistantApi.pendingAction(actionId, { signal }),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "EXECUTING" || status === "APPROVED" ? 2000 : status === "PENDING" ? 15000 : false;
    },
    select: (action) => action.status,
    staleTime: 2000,
    retry: false,
  });
}

/** The whole action as it stands now, for a card whose draft keeps changing after it was proposed (a path being built). */
export function usePendingAction(actionId: string, enabled = true) {
  return useQuery({
    queryKey: assistantKeys.pendingAction(actionId),
    queryFn: ({ signal }) => AssistantApi.pendingAction(actionId, { signal }),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "EXECUTING" || status === "APPROVED" ? 2000 : status === "PENDING" ? 15000 : false;
    },
    enabled,
    retry: false,
  });
}

export function useMemoryConsent(enabled = true) {
  return useQuery({
    queryKey: assistantKeys.memoryConsent,
    queryFn: ({ signal }) => AssistantApi.memoryConsent({ signal }),
    enabled,
  });
}

export function useMemories(enabled = true) {
  return useQuery({
    queryKey: assistantKeys.memories,
    queryFn: ({ signal }) => AssistantApi.memories({ signal }),
    enabled,
  });
}

/** Turning memory on or off; off deletes every memory, so both lists refetch. */
export function useSetMemoryConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (granted: boolean): Promise<{ granted: true; grantedAt: string } | { granted: false; deleted: number }> =>
      granted ? AssistantApi.grantMemoryConsent() : AssistantApi.revokeMemoryConsent(),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: assistantKeys.memoryConsent }),
      queryClient.invalidateQueries({ queryKey: assistantKeys.memories }),
    ]),
  });
}

/** What the panel offers on this page, and whether the learner accepted the AI policy. */
export function useAssistantCapabilities(placement: AssistantPlacement, enabled = true) {
  return useQuery({
    queryKey: assistantKeys.capabilities(placement),
    queryFn: ({ signal }) => AssistantApi.capabilities(placement, { signal }),
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useAssistantPolicy(enabled = true) {
  return useQuery({
    queryKey: assistantKeys.policy,
    queryFn: ({ signal }) => AssistantApi.policy({ signal }),
    staleTime: 5 * 60_000,
    enabled,
  });
}

/** Credits used this period; refreshed after every turn (useAssistantTurn invalidates it). */
export function useAssistantUsage(enabled = true, placement?: AssistantPlacement) {
  const instructor = placement?.startsWith("instructor_");
  return useQuery({
    // the instructor credits are another meter; every learner placement shares one
    queryKey: [...assistantKeys.usage, instructor ? "instructor" : "learner"],
    queryFn: ({ signal }) => AssistantApi.usage({ signal, placement: instructor ? placement : undefined }),
    staleTime: 60_000,
    retry: false,
    enabled,
  });
}

/** With a placement, only what that panel can continue; without one (the agent chat), every conversation. */
export function useAssistantSessions(enabled: boolean, placement?: AssistantPlacement, courseId?: string, scopeId?: string) {
  const userId = useAuthStore(selectUserId);
  return useQuery({
    queryKey: [...assistantKeys.sessions, userId, placement ?? "all", courseId ?? null, scopeId ?? null],
    queryFn: ({ signal }) => AssistantApi.sessions({ signal, placement, courseId, scopeId }),
    enabled,
  });
}

export function useAcceptAiPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (version: number) => AssistantApi.acceptPolicy(version),
    // capabilities carry `policyAccepted` too, so every placement refetches
    onSuccess: () => queryClient.invalidateQueries({ queryKey: assistantKeys.all }),
  });
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { assistantKeys } from "@/features/assistant/queries";
import { apiClient } from "@/shared/api/client";

export type ModelKeyProvider = "anthropic" | "openai" | "google";

/** One provider's key as the server shows it: never the key itself, only its last four characters. */
export interface AssistantModelKey {
  provider: ModelKeyProvider;
  label: string;
  connected: boolean;
  last4?: string;
  status?: "VALID" | "INVALID";
  validatedAt?: string;
}

/** GET /model-keys: always the three providers; `available` is false when the server cannot store keys. */
export interface AssistantModelKeys {
  available: boolean;
  items: AssistantModelKey[];
}

const BASE = "/api/v1/assistant/model-keys";

export const modelKeysKey = ["assistant", "model-keys"] as const;

const ModelKeyApi = {
  list(options?: { signal?: AbortSignal }): Promise<AssistantModelKeys> {
    return apiClient.get(BASE, { signal: options?.signal });
  },
  /** The server tries the key with the provider (up to 10 s) before it stores it. */
  save(provider: ModelKeyProvider, apiKey: string): Promise<AssistantModelKey> {
    return apiClient.put(`${BASE}/${provider}`, { apiKey }, { timeout: 30_000 });
  },
  remove(provider: ModelKeyProvider): Promise<void> {
    return apiClient.delete(`${BASE}/${provider}`);
  },
};

export function useModelKeys() {
  return useQuery({ queryKey: modelKeysKey, queryFn: ({ signal }) => ModelKeyApi.list({ signal }) });
}

/** After a key changes, the picker's list of models changes with it. */
function useRefreshKeys() {
  const queryClient = useQueryClient();
  return () => Promise.all([queryClient.invalidateQueries({ queryKey: modelKeysKey }), queryClient.invalidateQueries({ queryKey: assistantKeys.models })]);
}

export function useSaveModelKey() {
  const refresh = useRefreshKeys();
  return useMutation({ mutationFn: ({ provider, apiKey }: { provider: ModelKeyProvider; apiKey: string }) => ModelKeyApi.save(provider, apiKey), onSuccess: refresh });
}

export function useDeleteModelKey() {
  const refresh = useRefreshKeys();
  return useMutation({ mutationFn: (provider: ModelKeyProvider) => ModelKeyApi.remove(provider), onSuccess: refresh });
}

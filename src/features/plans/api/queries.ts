import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { PlanApi, SubscriptionApi, type SubscriptionSlot } from "@/shared/api/endpoints/plans-api";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";

export const planKeys = {
  list: (locale: string) => ["plans", "list", locale] as const,
  me: ["plans", "me"] as const,
  creator: ["plans", "creator"] as const,
  usage: ["plans", "usage"] as const,
};

/** The published plans of the market, in the page language. Public. */
export function usePlans(locale: string, enabled = true) {
  return useQuery({
    queryKey: planKeys.list(locale),
    queryFn: async () => (await PlanApi.list(locale)).data ?? [],
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** The caller's subscription; `null` is an answer (none). While a payment is confirmed it is polled every 3 s. */
export function useMySubscription(enabled: boolean, polling: boolean) {
  return useQuery({
    queryKey: planKeys.me,
    queryFn: async () => (await SubscriptionApi.me()).data ?? null,
    enabled,
    refetchInterval: polling ? 3000 : false,
    refetchIntervalInBackground: false,
  });
}

/** The instructor line's subscription, for an instructor; `null` is an answer (none). Polled like the learner one while a payment is confirmed. */
export function useMyCreatorSubscription(enabled: boolean, polling: boolean) {
  return useQuery({
    queryKey: planKeys.creator,
    queryFn: async () => (await SubscriptionApi.creator()).data ?? null,
    enabled,
    refetchInterval: polling ? 3000 : false,
    refetchIntervalInBackground: false,
  });
}

/** This period's AI credits (the assistant's meter); optional, so a failure is not retried. */
export function useUsage(enabled: boolean) {
  return useQuery({
    queryKey: planKeys.usage,
    queryFn: () => AssistantApi.usage(),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
}

/** The subscription commands. One Idempotency-Key per intent: a retry of the same intent reuses it, a finished one is dropped. */
export function useSubscriptionCommands() {
  const client = useQueryClient();
  const keys = useRef(new Map<string, string>());
  const keyFor = (intent: string) => {
    let key = keys.current.get(intent);
    if (!key) {
      key = newIdempotencyKey();
      keys.current.set(intent, key);
    }
    return key;
  };
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: planKeys.me }),
      client.invalidateQueries({ queryKey: planKeys.creator }),
      client.invalidateQueries({ queryKey: planKeys.usage }),
    ]);

  const checkout = useMutation({
    mutationFn: async (offerId: string) => (await SubscriptionApi.checkout(offerId, "/plans?checkout=return", keyFor(`checkout:${offerId}`))).data,
    onSuccess: (_data, offerId) => {
      keys.current.delete(`checkout:${offerId}`);
    },
  });
  const change = useMutation({
    mutationFn: async ({ offerId, resume = false }: { offerId: string; resume?: boolean }) =>
      (await SubscriptionApi.change(offerId, keyFor(`change:${offerId}`), resume)).data,
    onSuccess: async (_data, { offerId }) => {
      keys.current.delete(`change:${offerId}`);
      await refresh();
    },
  });
  // each of the three acts on one slot; its key carries the slot, so cancelling both subscriptions is two intents
  const cancel = useMutation({
    mutationFn: async (slot: SubscriptionSlot = "BASE") => SubscriptionApi.cancel(keyFor(`cancel:${slot}`), slot),
    onSuccess: async (_data, slot = "BASE") => {
      keys.current.delete(`cancel:${slot}`);
      await refresh();
    },
  });
  const undoScheduled = useMutation({
    mutationFn: async (slot: SubscriptionSlot = "BASE") => SubscriptionApi.cancelScheduledChange(keyFor(`undoScheduled:${slot}`), slot),
    onSuccess: async (_data, slot = "BASE") => {
      keys.current.delete(`undoScheduled:${slot}`);
      await refresh();
    },
  });
  const resume = useMutation({
    mutationFn: async (slot: SubscriptionSlot = "BASE") => SubscriptionApi.resume(keyFor(`resume:${slot}`), slot),
    onSuccess: async (_data, slot = "BASE") => {
      keys.current.delete(`resume:${slot}`);
      await refresh();
    },
  });

  return {
    checkout,
    change,
    cancel,
    resume,
    undoScheduled,
    busy: checkout.isPending || change.isPending || cancel.isPending || resume.isPending || undoScheduled.isPending,
  };
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CampusPresenceApi } from "@/shared/api/endpoints/campus-presence-api";
import type { CampusPresencePrefs } from "@/shared/types/campus-presence";

const FRIENDS = ["campus", "friends", "online"] as const;
const MINE = ["campus", "me", "presence"] as const;
// friends move about: the list is asked again this often while the campus is open
const FRIENDS_EVERY = 25_000;

/** Friends on the campus now, polled while the campus is open. */
export function useOnlineFriends() {
  return useQuery({ queryKey: FRIENDS, queryFn: async () => (await CampusPresenceApi.friendsOnline()).data ?? [], refetchInterval: FRIENDS_EVERY, retry: 1 });
}

/** The viewer's status line and whether friends see them. */
export function useMyPresence() {
  return useQuery({ queryKey: MINE, queryFn: async () => (await CampusPresenceApi.mine()).data ?? { status: "", hidden: false }, staleTime: 5 * 60_000 });
}

/** Writes the viewer's status or visibility into the cache without a call, when the room stored it. */
export function useMyPresenceCache() {
  const client = useQueryClient();
  return (patch: Partial<CampusPresencePrefs>) =>
    client.setQueryData<CampusPresencePrefs>(MINE, (old) => ({ status: "", hidden: false, ...old, ...patch }));
}

/** Saves the status or visibility; the screen shows it at once and a failed call puts the old value back. */
export function useSaveMyPresence() {
  const client = useQueryClient();
  const remember = useMyPresenceCache();
  return useMutation({
    mutationFn: (patch: Partial<CampusPresencePrefs>) => CampusPresenceApi.save(patch),
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey: MINE });
      const before = client.getQueryData<CampusPresencePrefs>(MINE);
      remember(patch);
      return { before };
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.before) client.setQueryData(MINE, ctx.before);
    },
  });
}

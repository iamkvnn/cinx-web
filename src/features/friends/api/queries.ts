import { useMemo } from "react";
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { FriendsApi } from "@/shared/api/endpoints/friends-api";
import type { FriendRelations, FriendRequestDirection } from "@/shared/types/friends";

const PAGE = 50;
const RELATIONS_PER_CALL = 50;

export const friendKeys = {
  all: ["friends"] as const,
  list: ["friends", "list"] as const,
  requests: (direction: FriendRequestDirection) => ["friends", "requests", direction] as const,
  relationsRoot: ["friends", "relations"] as const,
  relations: (ids: string[]) => ["friends", "relations", ids.join(",")] as const,
};

/** My friends, newest first, 50 at a time; `items` is every page loaded so far. */
export function useFriends() {
  const pages = useInfiniteQuery({
    queryKey: friendKeys.list,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => (await FriendsApi.list({ cursor: pageParam, limit: PAGE })).data ?? { items: [], nextCursor: null },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = useMemo(() => (pages.data?.pages ?? []).flatMap((p) => p.items), [pages.data]);
  return { ...pages, items };
}

/** Open requests addressed to me (`incoming`) or sent by me (`outgoing`), newest first. */
export function useFriendRequests(direction: FriendRequestDirection) {
  return useQuery({
    queryKey: friendKeys.requests(direction),
    queryFn: async () => (await FriendsApi.requests(direction)).data ?? [],
  });
}

/** What every cached relations map already knows about these ids, when it knows all of them. */
function cachedRelations(client: QueryClient, ids: string[]): FriendRelations | undefined {
  const known: FriendRelations = {};
  for (const [, map] of client.getQueriesData<FriendRelations>({ queryKey: friendKeys.relationsRoot })) {
    if (map) for (const id of ids) if (map[id] && !known[id]) known[id] = map[id];
  }
  return ids.every((id) => known[id]) ? known : undefined;
}

/**
 * Where I stand with each of these users, for menus and buttons. Ids are deduplicated and asked 50 at a time; a
 * button inside a list that already asked about everyone starts from that answer instead of asking again.
 */
export function useFriendRelations(userIds: string[]) {
  const client = useQueryClient();
  const key = [...new Set(userIds.filter(Boolean))].sort((a, b) => a.localeCompare(b)).join(",");
  const ids = useMemo(() => (key ? key.split(",") : []), [key]);
  return useQuery({
    queryKey: friendKeys.relations(ids),
    enabled: ids.length > 0,
    staleTime: 30_000,
    initialData: () => cachedRelations(client, ids),
    queryFn: async () => {
      const chunks: string[][] = [];
      for (let i = 0; i < ids.length; i += RELATIONS_PER_CALL) chunks.push(ids.slice(i, i + RELATIONS_PER_CALL));
      const answers = await Promise.all(chunks.map((chunk) => FriendsApi.relations(chunk)));
      return Object.assign({}, ...answers.map((a) => a.data ?? {})) as FriendRelations;
    },
  });
}

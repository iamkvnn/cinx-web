import { QueryClient, type QueryKey } from "@tanstack/react-query";

/** One cache entry of a specimen: data, a request that never settles (loading), or a failed one. */
export type Seed = { key: QueryKey; data: unknown } | { key: QueryKey; state: "loading" | "error" };

// a year ahead: seeded data never goes stale, so nothing refetches on mount
const FRESH_FOR = 365 * 86_400_000;

/**
 * A QueryClient for one specimen, filled before the component mounts, so no query reaches the network.
 * A key a component asks for that is not seeded would still fetch: seed every key the specimen reads.
 */
export function seededClient(seeds: Seed[]): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, retryOnMount: false, refetchOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false },
      mutations: { retry: false },
    },
  });
  for (const seed of seeds) {
    if ("data" in seed) {
      client.setQueryData(seed.key, seed.data, { updatedAt: Date.now() + FRESH_FOR });
    } else if (seed.state === "loading") {
      void client.prefetchQuery({ queryKey: seed.key, queryFn: () => new Promise<never>(() => {}) });
    } else {
      const query = client.getQueryCache().build(client, { queryKey: seed.key });
      query.setState({ status: "error", fetchStatus: "idle", error: new Error("gallery mock error"), errorUpdatedAt: Date.now(), fetchFailureCount: 1 });
    }
  }
  return client;
}

import { AnalyticsApi } from "@/shared/api/endpoints/analytics-api";
import { ApiError } from "@/shared/api/errors";
import type { ProductEventName, ProductEventPayload, ProductEvents } from "@/shared/types/analytics";
import { useAnalyticsContext } from "./context";

/**
 * Product events (P0-07), best effort: queued, sent every few seconds or at 20 events, and sent with keepalive when the
 * page goes away. A failed batch is retried once and then dropped; nothing here ever blocks or breaks a screen.
 */
const FLUSH_MS = 5_000;
const FLUSH_AT = 20;
const BATCH = 50;
/** Held while consent is not known yet; beyond this the oldest go. */
const MAX_WAITING = 200;

type Queued = ProductEventPayload & { retried?: boolean };

let queue: Queued[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
const sentOnce = new Set<string>();

export function track<N extends ProductEventName>(name: N, props: ProductEvents[N]) {
  const { signedIn, consent } = useAnalyticsContext.getState();
  if (!signedIn || consent === false) return;
  queue.push({ eventId: crypto.randomUUID(), name, occurredAt: new Date().toISOString(), props });
  if (queue.length > MAX_WAITING) queue = queue.slice(-MAX_WAITING);
  if (queue.length >= FLUSH_AT) flush();
  else schedule();
}

/** At most once per page session for `key`, e.g. one impression per slate and course. */
export function trackOnce<N extends ProductEventName>(key: string, name: N, props: ProductEvents[N]) {
  if (sentOnce.has(key)) return;
  sentOnce.add(key);
  track(name, props);
}

function schedule() {
  timer ??= setTimeout(() => {
    timer = undefined;
    flush();
  }, FLUSH_MS);
}

export function flush() {
  const { signedIn, consent } = useAnalyticsContext.getState();
  if (!signedIn || consent === false) {
    queue = [];
    return;
  }
  if (consent === undefined || queue.length === 0) {
    if (queue.length) schedule();
    return;
  }
  while (queue.length) {
    const batch = queue.splice(0, BATCH);
    AnalyticsApi.record(batch.map(withoutFlag)).catch((error: unknown) => {
      // a refused batch (400, 429) is not retried; a network or server failure once
      if (error instanceof ApiError && error.status > 0 && error.status < 500) return;
      const again = batch.filter((event) => !event.retried).map((event) => ({ ...event, retried: true }));
      if (again.length) {
        queue.unshift(...again);
        schedule();
      }
    });
  }
}

function flushOnExit() {
  const { signedIn, consent } = useAnalyticsContext.getState();
  if (!signedIn || !consent || queue.length === 0) return;
  while (queue.length) AnalyticsApi.recordOnExit(queue.splice(0, BATCH).map(withoutFlag));
}

function withoutFlag({ retried: _retried, ...event }: Queued): ProductEventPayload {
  return event;
}

// signing out or switching consent off drops what is waiting; consent arriving sends it
useAnalyticsContext.subscribe((state, previous) => {
  if (!state.signedIn || state.consent === false) {
    queue = [];
    sentOnce.clear();
  } else if (previous.consent === undefined && state.consent) {
    flush();
  }
});

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushOnExit);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushOnExit();
  });
}

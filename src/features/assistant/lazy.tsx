import { lazy, Suspense, type ComponentProps } from "react";
import { Skeleton } from "@/shared/ui/learn/Skeleton";

const Chat = lazy(() => import("./agent/AgentChat").then((m) => ({ default: m.AgentChat })));

/** The panel's own loading look, so the chunk arriving swaps skeletons for rows in place. */
function ChatFallback() {
  return (
    <div aria-busy className="flex h-full min-h-0 flex-col gap-2 bg-surface px-4 pt-3.5">
      <Skeleton className="h-8 w-2/5" />
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-11 rounded-md" />)}
    </div>
  );
}

/** `AgentChat` as its own chunk: the chat code loads when a panel first renders it, not with the entry. */
export function AgentChat(props: ComponentProps<typeof Chat>) {
  return (
    <Suspense fallback={<ChatFallback />}>
      <Chat {...props} />
    </Suspense>
  );
}

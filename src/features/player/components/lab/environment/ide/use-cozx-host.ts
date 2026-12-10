import { useEffect, useState } from "react";
import { useAgentStore } from "@/features/assistant";

/**
 * Lends a box of the lab to the one assistant: while it is mounted the dock draws CozX inside it (`AgentDock` portals
 * there) instead of beside the page. Anything that opens the assistant (an excerpt, a question) calls `onOpen`, so the
 * screen can show the box; the panel's own close calls `onClose`.
 */
export function useCozxHost(enabled: boolean, onOpen: () => void, onClose?: () => void) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!enabled || !host) return;
    useAgentStore.getState().setHost(host);
    const off = useAgentStore.subscribe((s, before) => {
      if ((s.open && !before.open) || s.pendingAttach !== before.pendingAttach || s.pendingAsk !== before.pendingAsk) onOpen();
      else if (!s.open && before.open) onClose?.();
    });
    return () => {
      off();
      if (useAgentStore.getState().host === host) useAgentStore.getState().setHost(null);
    };
  }, [enabled, host, onOpen, onClose]);
  return setHost;
}

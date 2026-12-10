import { useEffect, useRef } from "react";
import type { AssistantContextRef, AssistantPageContext, AssistantPlacement } from "@/shared/types";
import { useAgentStore, type AgentPageInfo } from "./store";

interface AgentPageProps {
  placement: AssistantPlacement;
  pageName: string;
  /** The page's ids; a function when it changes between questions (the player's position). */
  context?: AssistantPageContext | (() => AssistantPageContext);
  attachable?: AssistantContextRef[];
  onSeek?: (seconds: number) => void;
  onOpenQnA?: () => void;
  /** No assistant on this page at all, not even the drawer every other page has. */
  off?: boolean;
}

/**
 * Tells the one assistant which page it is on. Renders nothing: the dock in `RootLayout` draws the panel, so the
 * conversation outlives the page.
 */
export function AgentPage({ placement, pageName, context, attachable, onSeek, onOpenQnA, off = false }: AgentPageProps) {
  const latest = useRef({ context, onSeek, onOpenQnA });
  useEffect(() => {
    latest.current = { context, onSeek, onOpenQnA };
  });
  const attachKey = JSON.stringify(attachable ?? []);
  const contextKey = typeof context === "function" ? "fn" : JSON.stringify(context ?? {});
  const seeks = Boolean(onSeek);
  const opensQnA = Boolean(onOpenQnA);

  useEffect(() => {
    const read = () => {
      const current = latest.current.context;
      return (typeof current === "function" ? current() : current) ?? {};
    };
    const page: AgentPageInfo = {
      placement,
      pageName,
      context: read,
      attachable: JSON.parse(attachKey) as AssistantContextRef[],
      onSeek: seeks ? (seconds) => latest.current.onSeek?.(seconds) : undefined,
      onOpenQnA: opensQnA ? () => latest.current.onOpenQnA?.() : undefined,
      off,
    };
    useAgentStore.getState().setPage(page);
    return () => {
      if (useAgentStore.getState().page === page) useAgentStore.getState().setPage(null);
    };
  }, [placement, pageName, attachKey, contextKey, seeks, opensQnA, off]);

  return null;
}

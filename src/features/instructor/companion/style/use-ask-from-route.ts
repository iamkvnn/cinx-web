import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAgentStore } from "@/features/assistant";
import { useCompanion } from "../store";

/**
 * A page that sends the instructor to the editor with a request for CozX ("Đổi giao diện" in the course settings) puts the text in the
 * navigation state. The dock types it into its composer once it is open, then drops the state.
 */
export function useAskFromRoute(enabled: boolean) {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const text = enabled && typeof state?.ask === "string" ? state.ask : null;
  useEffect(() => {
    if (!text) return;
    useAgentStore.getState().setOpen(true);
    const timer = window.setTimeout(() => {
      useCompanion.getState().ask(text);
      void navigate({ pathname, search }, { replace: true, state: null });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [text, pathname, search, navigate]);
}

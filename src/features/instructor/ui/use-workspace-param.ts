import { useCallback } from "react";
import { useSearchParams } from "react-router";

/** The workspace's open state in the URL (`&lab=open`, `&ai=open`), so a reload reopens it; `name` is the parameter. */
export function useWorkspaceParam(name = "lab") {
  const [params, setParams] = useSearchParams();
  const wanted = params.get(name) === "open";
  const sync = useCallback((open: boolean) => {
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (open) next.set(name, "open");
      else next.delete(name);
      return next;
    }, { replace: true });
  }, [name, setParams]);
  return { wanted, sync };
}

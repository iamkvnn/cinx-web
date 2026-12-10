import { useSyncExternalStore } from "react";

/** Whether the viewport matches `query`; from `lg` (1024px) up by default. */
export function useWide(query = "(min-width: 1024px)") {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
  );
}

import { useEffect, useRef } from "react";
import type { CampusSnapshot } from "../scene/engine";
import { useBoard } from "./board-store";

/** `?thread=` (a reply notification): the board opens on that thread once the viewer stands in its zone or club. */
export function useBoardDeepLink(threadId: string | null, placeId: string | null, snap: CampusSnapshot | null) {
  const show = useBoard((s) => s.show);
  const done = useRef(false);
  const ready = !!threadId && !!snap && snap.area === "zone" && snap.zoneId === placeId && !snap.transition;
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    show({ threadId });
  }, [ready, threadId, show]);
}

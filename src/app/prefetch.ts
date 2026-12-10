import { matchRoutes } from "react-router";
import { router } from "./router";

/**
 * Starts a route's lazy chunk when a link to it is hovered, focused or touched, so the click (and its view
 * transition) does not wait for the download. Each path is tried once; Save-Data turns it off.
 */
const seen = new Set<string>();

function prefetch(event: Event) {
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement) || link.origin !== location.origin || seen.has(link.pathname)) return;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const path = link.pathname;
  seen.add(path);
  for (const { route } of matchRoutes(router.routes, path) ?? []) {
    // the router calls the same lazy() on navigation; the module cache makes that second import instant
    if (typeof route.lazy === "function") void route.lazy().catch(() => seen.delete(path));
  }
}

if (typeof window !== "undefined") {
  for (const type of ["pointerover", "focusin", "touchstart"]) document.addEventListener(type, prefetch, { passive: true });
}

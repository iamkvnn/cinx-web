/** The attribute the campus session puts on its lesson frame; the app inside reads it to know it is embedded. */
export const EMBED_ATTR = "data-cinx-embed";

// read once at load: the router may drop the query later, and the mode must last for the whole visit
const hostEmbed = (() => {
  try {
    return window.location.pathname.startsWith("/campus") && new URLSearchParams(window.location.search).get("embed") === "1";
  } catch {
    return false;
  }
})();

/**
 * True when `/campus?embed=1` runs inside the mobile app's WebView. The app owns the chrome and the session: the page
 * draws only the world and takes its access token from the host (`features/auth/host-token.ts`), never from its own sign-in.
 */
export function isHostEmbed() {
  return hostEmbed;
}

/** True when this app instance runs inside the campus session's lesson frame, which shares the campus tab's stored user. */
export function isLessonFrame() {
  try {
    return window.frameElement?.getAttribute(EMBED_ATTR) === "lesson";
  } catch {
    return false;
  }
}

/**
 * True when something else around this app owns the chrome and the session: the campus tab's lesson frame or the mobile
 * app's WebView. It then hides its own chrome and never renews or drops the sign-in itself.
 */
export function isEmbedded() {
  return hostEmbed || isLessonFrame();
}

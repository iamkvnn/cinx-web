import "@fontsource-variable/noto-sans";
import "@fontsource-variable/noto-serif";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
// the studio's face (html[data-area=studio]); the browser fetches a weight only when a page uses it
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@/styles/globals.css";
import "@/styles/transitions.css";
import "@/shared/lib/view-transition";
import "@/shared/i18n";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import "@/app/prefetch";
import { initSession } from "@/features/auth";
import { isPreviewFrame, PREVIEW_FRAME_PREFIX } from "@/shared/config/preview";

const root = createRoot(document.getElementById("root")!);

// `?frame=<frame name>` opens one review variant as a whole tab (a phone cannot use the side-by-side board)
if (import.meta.env.DEV) {
  const url = new URL(window.location.href);
  const frame = url.searchParams.get("frame");
  if (frame?.startsWith(PREVIEW_FRAME_PREFIX)) {
    window.name = frame;
    url.searchParams.delete("frame");
    window.history.replaceState(null, "", url);
  }
}

// A dev preview frame answers from fixtures; that must be in place before the session loads.
const preview = import.meta.env.DEV && isPreviewFrame() ? import("@/dev/preview-mode").then((m) => m.installPreviewMode()) : Promise.resolve();

// The stored session is restored before the first render, so guards never see a false "anonymous".
void preview.then(initSession).finally(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

import { useCallback, useState } from "react";
import { previewProposal } from "@/shared/config/preview";

const KEY = "cinx.studio.workspaceFullscreen";

/** Whether the workspace dialogs fill the viewport; remembered per browser, and forced on by the `sp-fullscreen` and `se-fullscreen` preview flags. */
export function useFullscreen() {
  const [full, setFull] = useState(() => {
    if (previewProposal("sp-fullscreen") || previewProposal("se-fullscreen")) return true;
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = useCallback(() => {
    setFull((cur) => {
      try {
        localStorage.setItem(KEY, cur ? "0" : "1");
      } catch {
        // the choice just does not survive a reload
      }
      return !cur;
    });
  }, []);
  return [full, toggle] as const;
}

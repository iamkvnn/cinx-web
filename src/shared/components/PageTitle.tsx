import { useEffect } from "react";

const APP = "Cinx";

/** Sets document.title the way the old Next metadata template did: "<title> | Cinx". */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${APP}` : APP;
  }, [title]);
}

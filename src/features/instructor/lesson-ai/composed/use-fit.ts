import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { METRICS } from "./geometry";

const STEP = 0.025;

/**
 * Whether the content is taller or wider than the room it has, or a capped grid tile holds more than it shows. Layout
 * sizes only, so a transform in progress does not count.
 */
function overflows(room: HTMLElement, content: HTMLElement) {
  if (content.scrollHeight > room.clientHeight + 1 || content.scrollWidth > content.clientWidth + 1) return true;
  return Array.from(content.querySelectorAll<HTMLElement>("[data-tile]")).some((tile) => tile.scrollHeight > tile.clientHeight + 1);
}

/** A tick that moves once the page's fonts have loaded, so text measured on a fallback face is measured again. */
export function useFontsTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return undefined;
    const bump = () => setTick((n) => n + 1);
    void fonts.ready.then(bump);
    fonts.addEventListener("loadingdone", bump);
    return () => fonts.removeEventListener("loadingdone", bump);
  }, []);
  return tick;
}

/**
 * Shrink-to-fit for one region (BR-AIS-23): the text's size is `--fit` times its step, which starts at 1 and falls to
 * `minScale`. If the content still overflows its room there, `report(true)` marks the scene "chữ tràn". It measures in a
 * layout effect, before paint, on the content with every line present (the clock only fades lines in), so a video frame,
 * a thumbnail and a print page all come out the same. `signature` names what the content is; a change re-measures.
 */
export function useFit<Room extends HTMLElement, Content extends HTMLElement>(signature: string, fonts: number, report: (overflowing: boolean) => void) {
  const room = useRef<Room>(null);
  const content = useRef<Content>(null);
  const [resized, setResized] = useState(0);
  const reported = useRef(report);
  useLayoutEffect(() => { reported.current = report; });

  useLayoutEffect(() => {
    const a = room.current;
    const c = content.current;
    if (!a || !c || !a.clientHeight) return;
    a.setAttribute("data-measuring", "");
    let fit = 1;
    a.style.setProperty("--fit", "1");
    let over = overflows(a, c);
    while (over && fit > METRICS.minScale + 1e-6) {
      fit = Math.max(METRICS.minScale, Number((fit - STEP).toFixed(3)));
      a.style.setProperty("--fit", String(fit));
      over = overflows(a, c);
    }
    a.removeAttribute("data-measuring");
    reported.current(over);
  }, [signature, fonts, resized]);

  // a region measured while hidden (no size yet) is measured again when it gets one
  useEffect(() => {
    const a = room.current;
    if (!a || typeof ResizeObserver === "undefined") return undefined;
    let width = a.clientWidth;
    const watch = new ResizeObserver(() => {
      if (a.clientWidth !== width && (!width || !a.clientWidth)) setResized((n) => n + 1);
      width = a.clientWidth;
    });
    watch.observe(a);
    return () => watch.disconnect();
  }, []);

  return { room, content };
}

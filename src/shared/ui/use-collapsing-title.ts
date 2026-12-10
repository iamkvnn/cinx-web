import { useEffect, type RefObject } from "react";
import { create } from "zustand";

interface CollapsedTitleState {
  /** The title of the page whose large heading has scrolled out of view, else null. */
  title: string | null;
  set: (title: string | null) => void;
}

/** What a nav bar shows in place of a large heading that has scrolled away. Not the document title (`usePageTitle`). */
export const useCollapsedTitle = create<CollapsedTitleState>()((set) => ({
  title: null,
  set: (title) => set({ title }),
}));

/** The sticky nav's height; a heading counts as gone once its bottom edge passes under it. */
const NAV_EDGE = 64;

/**
 * Publishes `title` to `useCollapsedTitle` while the heading in `ref` is scrolled above the nav, and clears it
 * on unmount. Measured on scroll once per frame: an observer misses a jump past the line (design-system › Anti-patterns).
 */
export function useCollapsingTitle(ref: RefObject<HTMLElement | null>, title: string | null | undefined) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !title) return;
    const { set } = useCollapsedTitle.getState();
    let frame = 0;
    const measure = () => {
      frame = 0;
      const gone = el.getBoundingClientRect().bottom < NAV_EDGE;
      const current = useCollapsedTitle.getState().title;
      if (gone && current !== title) set(title);
      else if (!gone && current === title) set(null);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
      if (useCollapsedTitle.getState().title === title) set(null);
    };
  }, [ref, title]);
}

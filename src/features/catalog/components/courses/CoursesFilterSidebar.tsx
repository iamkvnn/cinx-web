import { useEffect, useRef, useState } from "react";
import type { CategoryResponse } from "@/shared/types";
import { CatalogFiltersRich } from "./CatalogFiltersRich";
import type { CatalogState } from "./catalogUrl";

interface CoursesFilterSidebarProps {
  state: CatalogState;
  categories: CategoryResponse[];
  /** All published courses, for the "Tất cả" count; hidden while unknown. */
  totalCount?: number;
  onChange: (next: CatalogState) => void;
}

/**
 * Sticky filter column from lg up (below lg the same filters open in a sheet from the action bar). Its scrollbar
 * stays hidden until the column is scrolled (operator, K2 feedback), so a fade at the bottom says more is below.
 */
export function CoursesFilterSidebar(props: CoursesFilterSidebarProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const categoryCount = props.categories.length;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let timer: number | undefined;
    const measure = () => setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    const onScroll = () => {
      el.classList.add("is-scrolling");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => el.classList.remove("is-scrolling"), 900);
      measure();
    };
    // observing also measures once at the start
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); observer.disconnect(); window.clearTimeout(timer); };
  }, [categoryCount]);

  return (
    <aside className="border-r border-line bg-surface max-lg:hidden">
      <div ref={scrollRef} className="quiet-scroll sticky top-16 max-h-[calc(100vh-64px)] overflow-y-auto overscroll-contain pl-8 pr-6">
        <CatalogFiltersRich {...props} />
        {more ? (
          <div aria-hidden className="pointer-events-none sticky bottom-0 -mt-12 h-12 bg-gradient-to-t from-surface to-transparent" />
        ) : null}
      </div>
    </aside>
  );
}

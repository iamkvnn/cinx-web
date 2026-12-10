import { useEffect, useState } from "react";

/**
 * Where the reader is in the text: the section nearest the top of the window and how far through the article,
 * 0..1. Read from the section ids and the article element, so it follows the page whatever renders the contents.
 */
export function useReading(anchors: string[], article: HTMLElement | null) {
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const first = anchors.findIndex((anchor) => visible.has(anchor));
        if (first >= 0) setActive(first);
      },
      { rootMargin: "-120px 0px -60% 0px" },
    );
    for (const anchor of anchors) {
      const node = document.getElementById(anchor);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [anchors]);

  useEffect(() => {
    if (!article) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = article.getBoundingClientRect();
      const span = box.height - window.innerHeight * 0.5;
      setProgress(span > 0 ? Math.min(1, Math.max(0, -box.top / span)) : 1);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [article]);

  return { active, progress };
}

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import type { CourseResponse } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { CourseCard } from "@/shared/ui/learn/CourseCard";

/**
 * A row of course cards that scrolls sideways at every width: swiped on a phone, paged by the arrows beside the title
 * on a wider screen. The next card always peeks at the edge, so the row reads as more than it shows.
 */
export function CourseRail({ title, courses }: { title: string; courses: CourseResponse[] }) {
  const { t } = useTranslation("course");
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const measure = () => setEdge({ start: node.scrollLeft < 4, end: node.scrollLeft + node.clientWidth > node.scrollWidth - 4 });
    measure();
    node.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      node.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [courses.length]);

  // a page is most of the visible width, so the card cut at the edge comes in whole
  const page = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.85, behavior: reduced ? "auto" : "smooth" });

  return (
    <section className="mt-7.5">
      <div className="mb-3.5 flex items-end justify-between gap-4">
        <h2 className="m-0 text-2xl font-extrabold leading-tight tracking-tight text-fg">{title}</h2>
        {edge.start && edge.end ? null : (
          <div className="flex shrink-0 gap-2 max-sm:hidden">
            <Button variant="secondary" size="icon" className="rounded-full ring-1 ring-line" aria-label={t("rail.prev")} disabled={edge.start} onClick={() => page(-1)}>
              <ChevronLeft aria-hidden />
            </Button>
            <Button variant="secondary" size="icon" className="rounded-full ring-1 ring-line" aria-label={t("rail.next")} disabled={edge.end} onClick={() => page(1)}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
        )}
      </div>
      {/* the padding keeps the cards' shadow and hover lift inside the scroll box */}
      <div ref={track} className="-mx-1 flex snap-x snap-mandatory scroll-px-1 gap-4.5 overflow-x-auto px-1 pb-3 pt-1 [scrollbar-width:none] max-sm:-mx-4 max-sm:scroll-px-4 max-sm:gap-3 max-sm:px-4">
        {courses.map((course) => (
          <div key={course.id} className="grid shrink-0 basis-4/5 snap-start sm:basis-5/12 lg:basis-3/10 xl:basis-2/9">
            <CourseCard course={course} rich stacked />
          </div>
        ))}
      </div>
    </section>
  );
}

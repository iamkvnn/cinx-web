import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";

export type RevealVariant = "rise" | "fade" | "left" | "right" | "scale" | "row";

interface RevealProps {
  as?: "div" | "li" | "section";
  variant?: RevealVariant;
  /** Milliseconds after it enters the screen; callers keep a stagger short (about 60ms a step, capped). */
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  id?: string;
}

const FROM: Record<RevealVariant, string> = {
  rise: "translate3d(0, 24px, 0)",
  fade: "none",
  left: "translate3d(-28px, 0, 0)",
  right: "translate3d(28px, 0, 0)",
  scale: "translate3d(0, 12px, 0) scale(.96)",
  row: "translate3d(0, 10px, 0)",
};
// a long, soft ease-out: quick to start (no felt delay), slow to settle
const EASE = "cubic-bezier(.22, 1, .36, 1)";

/**
 * Enters as it reaches the screen: opacity and transform only (composited, no layout work), triggered as soon as its
 * top crosses the bottom edge. Scrolling back up past it hides it again through the bottom edge, so it enters anew;
 * what leaves through the top stays put, so nothing flickers where the reader is. Shown at once under reduced motion.
 */
export function Reveal({ as: Tag = "div", variant = "rise", delay = 0, className, style, children, id }: RevealProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || reduced) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setShown(true);
      // out below the screen (scrolled back up): ready to enter again; out above: keep it shown
      else if (entry.boundingClientRect.top > 0) setShown(false);
    }, { rootMargin: "0px 0px -40px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced]);

  const visible = reduced || shown;
  return (
    <Tag
      ref={ref as never}
      id={id}
      className={className}
      style={{
        ...style,
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : FROM[variant],
        // entering: the stagger delay and a long settle; leaving (scrolled back up): at once and shorter
        transition: reduced ? undefined : visible ? `opacity 600ms ${EASE} ${delay}ms, transform 700ms ${EASE} ${delay}ms` : `opacity 300ms ${EASE}, transform 300ms ${EASE}`,
        willChange: visible ? undefined : "opacity, transform",
      }}
    >
      {children}
    </Tag>
  );
}

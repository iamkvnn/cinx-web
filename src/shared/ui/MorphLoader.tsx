import { motion } from "motion/react";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";

const POINTS = 72;

/** A closed outline as one polyline; every shape has the same point count, so the paths interpolate. */
function outline(radius: (angle: number) => number) {
  const points = Array.from({ length: POINTS }, (_, i) => {
    const angle = (i / POINTS) * Math.PI * 2;
    const r = radius(angle) * 46;
    return `${(50 + r * Math.cos(angle)).toFixed(2)} ${(50 + r * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
}

const SHAPES = {
  circle: outline(() => 0.9),
  cookie: outline((a) => 0.86 + 0.07 * Math.cos(9 * a)),
  flower: outline((a) => 0.78 + 0.16 * Math.cos(6 * a)),
  square: outline((a) => 0.89 * (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** -0.25),
};
const CYCLE = [SHAPES.circle, SHAPES.cookie, SHAPES.flower, SHAPES.square, SHAPES.circle];

interface MorphLoaderProps {
  /** Side in px. */
  size?: number;
  /** Names the loader for screen readers; without it the shape is decorative. */
  label?: string;
  className?: string;
}

/**
 * Material 3 Expressive loading shape: one soft shape rotating while it morphs circle, cookie, flower, rounded square.
 * Takes the text colour (brand by default). Reduced motion keeps the still cookie.
 */
export function MorphLoader({ size = 40, label, className }: MorphLoaderProps) {
  const reduced = useReducedMotion();
  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("inline-grid shrink-0 place-items-center text-brand", className)}
      style={{ width: size, height: size }}
    >
      <motion.svg
        viewBox="0 0 100 100"
        width="100%"
        height="100%"
        fill="currentColor"
        aria-hidden
        animate={reduced ? undefined : { rotate: 360 }}
        transition={{ duration: 3.2, ease: "linear", repeat: Infinity }}
      >
        <motion.path
          d={SHAPES.cookie}
          animate={reduced ? undefined : { d: CYCLE }}
          transition={{ duration: 4.8, ease: "easeInOut", repeat: Infinity }}
        />
      </motion.svg>
    </span>
  );
}

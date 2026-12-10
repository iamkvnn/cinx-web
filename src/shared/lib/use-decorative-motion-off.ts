import { useEffectsStore } from "@/shared/stores/effects-store";
import { useReducedMotion } from "./use-reduced-motion";

/**
 * True when decorative animation (the owl, celebrations, the moments) should hold still: the OS asks for reduced
 * motion, or the account turned effects off. Interface motion keeps reading `useReducedMotion` alone.
 */
export function useDecorativeMotionOff() {
  const reduced = useReducedMotion();
  const enabled = useEffectsStore((s) => s.enabled);
  return reduced || !enabled;
}

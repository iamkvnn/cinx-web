import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// the custom utilities in globals.css; without them `cn("z-10", "z-modal")` would keep both
const twMerge = extendTailwindMerge<"tactile">({
  extend: {
    classGroups: {
      z: [{ z: ["sticky", "nav", "fab", "overlay", "modal", "toast"] }],
      duration: [{ duration: ["fast", "base", "slow"] }],
      tactile: ["tactile"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

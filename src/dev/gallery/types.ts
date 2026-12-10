import type { ReactNode } from "react";

/** One variant of one component, rendered on its own stage. */
export interface Specimen {
  name: string;
  /** Where the component lives, e.g. "src/shared/ui/Button.tsx". */
  source: string;
  render: () => ReactNode;
  /** Short note on what this variant shows (state, edge case). */
  note?: string;
  /** Stage background: the page canvas (default), a white surface, or the dark ink surface. */
  surface?: "canvas" | "surface" | "ink";
  /** Stage padding off, for full-bleed components such as headers. */
  bleed?: boolean;
  /** Spans the full row, for page-wide components (headers, bars, tables). */
  wide?: boolean;
}

export interface GallerySection {
  id: string;
  title: string;
  /** Learner, studio or shared. */
  group: "Dùng chung" | "Learner" | "Studio";
  specimens: Specimen[];
}

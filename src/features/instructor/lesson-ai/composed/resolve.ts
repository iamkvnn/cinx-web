import type { SceneKind } from "@/shared/api/endpoints/lesson-draft-api";
import { LAYOUTS, type GridCell, type LayoutDecor, type LayoutRegion, type LayoutSet, type LayoutVariant, type LessonStyle } from "@/shared/types/lesson-style";
import { slotOf } from "../style/spec";

/** What decides the layout of one scene: the scene's own page and slot, and the layers above the course's style. */
interface Layers {
  scene: { kind: SceneKind; layout?: string | null; page?: LayoutVariant | null };
  /** the course's style: its template (which wins over everything) and its layout set */
  style: LessonStyle;
  /** the lesson's own set, from the draft (BR-AIS-29) */
  lessonSet?: LayoutSet | null;
}

/**
 * The variant a scene draws, or null when family A draws it (`LessonScene.layout` in `cinx/contracts/asyncapi/cinx-events.yaml`,
 * BR-AIS-29, 30). The scene's page, else the lesson's set, else the course's set, else family A. In a set, `slot-N` is the N-th
 * variant of the scene's kind (wrapping), an explicit id is that variant, a family-A name reads as its slot, anything else or
 * nothing is the first. A course on the owner's PowerPoint template never uses a set or a page (BR-AIS-25).
 * The variant comes back on the fine grid (24 × 12): a 12 × 6 set's cells are doubled.
 */
export function resolveVariant({ scene, style, lessonSet }: Layers): LayoutVariant | null {
  if (style.template) return null;
  const set = lessonSet ?? style.layoutSet;
  const fine = set ? set.grid?.cols === 24 : true;
  // a page has no grid of its own: it counts on the grid of the set that applies, else on 24 × 12 (render does the same)
  if (scene.page) return onFineGrid(scene.page, fine);
  const variants = set?.variants[scene.kind];
  if (!set || !variants?.length) return null;
  const layout = scene.layout;
  if (layout) {
    const slot = slotOf(layout);
    if (slot) return onFineGrid(variants[(slot - 1) % variants.length], fine);
    const byId = variants.find((variant) => variant.id === layout);
    if (byId) return onFineGrid(byId, fine);
    const position = (LAYOUTS[scene.kind] as readonly string[]).indexOf(layout);
    if (position >= 0) return onFineGrid(variants[position % variants.length], fine);
  }
  return onFineGrid(variants[0], fine);
}

const doubled = (at: GridCell): GridCell => ({ col: 2 * (at.col - 1) + 1, row: 2 * (at.row - 1) + 1, colSpan: 2 * at.colSpan, rowSpan: 2 * at.rowSpan });

// a scaled copy is made once per variant, so a redraw does not give React new objects
const scaled = new WeakMap<LayoutVariant, LayoutVariant>();

/** A variant counted on the 12 × 6 grid, on the 24 × 12 one: each cell is two cells wide and high, which is the same rectangle. */
function onFineGrid(variant: LayoutVariant, fine: boolean): LayoutVariant {
  if (fine) return variant;
  let copy = scaled.get(variant);
  if (!copy) {
    copy = {
      ...variant,
      regions: variant.regions.map((region): LayoutRegion => ({ ...region, at: doubled(region.at) })),
      decor: variant.decor?.map((decor): LayoutDecor => ({ ...decor, at: doubled(decor.at) })),
    };
    scaled.set(variant, copy);
  }
  return copy;
}

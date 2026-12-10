/**
 * Two-finger pinch on a canvas. `onScale` gets the ratio of the fingers' new distance to the last one (above 1 when they
 * spread). `multi` stays true from the second finger down until every finger is up, so the lift of a pinch never reads as a tap.
 */
export function pinchGesture(onScale: (ratio: number) => void) {
  const touches = new Map<number, { x: number; y: number }>();
  let last = 0;
  let multi = false;
  const span = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  return {
    get multi() {
      return multi;
    },
    down(e: PointerEvent) {
      if (e.pointerType !== "touch") return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        multi = true;
        last = span();
      }
    },
    move(e: PointerEvent) {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size !== 2) return;
      const now = span();
      if (last > 0 && now > 0) onScale(now / last);
      last = now;
    },
    up(e: PointerEvent) {
      touches.delete(e.pointerId);
      if (touches.size === 0) multi = false;
    },
  };
}

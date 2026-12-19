/** Structural equality for plain JSON, key order ignored: a card compares the live state with what the change wrote. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left).filter((key) => left[key] !== undefined);
  if (keys.length !== Object.keys(right).filter((key) => right[key] !== undefined).length) return false;
  return keys.every((key) => same(left[key], right[key]));
}

/** A change is undone when the live state is the one before it, so a reload shows the same button as before it. */
export const isUndone = (current: unknown, before: unknown, after: unknown) => !same(before, after) && same(current, before);

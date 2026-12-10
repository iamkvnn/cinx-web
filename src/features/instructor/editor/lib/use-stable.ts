import { useCallback, useLayoutEffect, useMemo, useRef } from "react";

/**
 * A callback whose identity never changes while it always runs the latest version. For the props of a memoised
 * child: the child keeps its render, the handler still sees today's state.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args: A) => latest.current(...args), []);
}

/**
 * One reference for as long as the value serialises the same, so a small object rebuilt on every keystroke stays one
 * prop. For plain JSON data only: the value handed back is a parsed copy.
 */
export function useStableValue<T>(value: T): T {
  const key = JSON.stringify(value);
  return useMemo(() => JSON.parse(key) as T, [key]);
}

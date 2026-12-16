import { useCallback } from "react";
import { create } from "zustand";
import { selectUserId, useAuthStore } from "@/features/auth";

const useKept = create<{ values: Record<string, unknown> }>(() => ({ values: {} }));

/**
 * `useState` that outlives the tool: what an instructor typed is still there after changing group or page.
 * Held in memory, per account; `initial` must keep its identity between renders.
 */
export function useKeptState<T>(name: string, initial: T) {
  const key = `${useAuthStore(selectUserId) ?? ""}:${name}`;
  const value = (useKept((s) => s.values[key]) as T | undefined) ?? initial;
  const set = useCallback(
    (next: T | ((old: T) => T)) =>
      useKept.setState((s) => {
        const old = (s.values[key] as T | undefined) ?? initial;
        return { values: { ...s.values, [key]: typeof next === "function" ? (next as (old: T) => T)(old) : next } };
      }),
    [key, initial],
  );
  return [value, set] as const;
}

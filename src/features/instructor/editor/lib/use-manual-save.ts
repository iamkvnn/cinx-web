import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isConflict, type SaveTracker } from "./save-tracker";
import type { AutosaveState } from "./use-autosave";

interface ManualSaveOptions<T> {
  /** names this save in the tracker */
  id: string;
  value: T;
  save: (value: T) => Promise<unknown>;
  /** What the server holds after a save, from its result; it becomes the baseline instead of the value sent. */
  baselineOf?: (result: unknown) => T | undefined;
  tracker: SaveTracker;
  enabled?: boolean;
  /** false while the value is loading; the first value seen once true is the baseline */
  ready?: boolean;
}

/** A value saved only when asked (`save`: a Save button, ⌘S, a release); a change waiting is reported so leaving warns. */
export function useManualSave<T>({ id, value, save, baselineOf, tracker, enabled = true, ready = true }: ManualSaveOptions<T>) {
  const serialized = useMemo(() => JSON.stringify(value), [value]);
  const [state, setState] = useState<AutosaveState>("idle");
  const baseline = useRef(serialized);
  const seeded = useRef(false);
  const latest = useRef({ value, serialized, save, baselineOf, enabled });
  const inflight = useRef<Promise<void> | null>(null);

  useEffect(() => {
    latest.current = { value, serialized, save, baselineOf, enabled };
  });

  useEffect(() => {
    if (!ready) return;
    if (!seeded.current) {
      seeded.current = true;
      baseline.current = serialized;
    }
    tracker.setPending(id, enabled && serialized !== baseline.current);
  }, [serialized, enabled, ready, id, tracker]);

  const run = useCallback(async (): Promise<void> => {
    if (inflight.current) return inflight.current;
    const current = latest.current;
    if (!current.enabled || current.serialized === baseline.current) return;
    setState("saving");
    const job = (async () => {
      try {
        const result = await tracker.track(id, () => current.save(current.value));
        const held = current.baselineOf?.(result);
        baseline.current = held === undefined ? current.serialized : JSON.stringify(held);
        setState("saved");
      } catch (error) {
        setState(isConflict(error) ? "conflict" : "error");
      } finally {
        inflight.current = null;
        tracker.setPending(id, latest.current.enabled && latest.current.serialized !== baseline.current);
      }
    })();
    inflight.current = job;
    return job;
  }, [id, tracker]);

  useEffect(() => tracker.registerFlush(id, run), [id, run, tracker]);
  useEffect(() => () => tracker.setPending(id, false), [id, tracker]);

  /** Takes `next` as what the server holds now (after a reload); nothing is saved for it. */
  const rebase = useCallback((next: T) => {
    baseline.current = JSON.stringify(next);
    setState("idle");
  }, []);

  return { state, flush: run, rebase };
}

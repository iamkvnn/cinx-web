import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isConflict, type SaveTracker } from "./save-tracker";

export type AutosaveState = "idle" | "saving" | "saved" | "error" | "conflict";

interface AutosaveOptions<T> {
  /** names this save in the tracker (one per form) */
  id: string;
  /** the form's value; it is saved a moment after it stops changing */
  value: T;
  save: (value: T) => Promise<unknown>;
  /** What the server holds after a save, from its result; it becomes the baseline instead of the value sent. */
  baselineOf?: (result: unknown) => T | undefined;
  tracker: SaveTracker;
  /** debounce, 800 ms by default */
  delayMs?: number;
  /** false while the value is invalid or the course is locked: nothing is saved and nothing is flagged */
  enabled?: boolean;
  /** true while a field is invalid: an edit made meanwhile is reported as blocked, not left silent */
  invalid?: boolean;
  /** false while the value is still loading; the first value seen once true is the baseline, so loading never saves */
  ready?: boolean;
}

/** Debounced autosave; the first value is the baseline so opening a form never saves, and leaving or ⌘S flushes. */
export function useAutosave<T>({ id, value, save, baselineOf, tracker, delayMs = 800, enabled = true, invalid = false, ready = true }: AutosaveOptions<T>) {
  // serialised once per value, not once per render of whoever holds the form
  const serialized = useMemo(() => JSON.stringify(value), [value]);
  const [state, setState] = useState<AutosaveState>("idle");
  const baseline = useRef(serialized);
  const latest = useRef({ value, serialized, save, baselineOf, enabled });
  const timer = useRef<number | undefined>(undefined);
  const running = useRef(false);
  const again = useRef(false);
  const runRef = useRef<() => Promise<void>>(() => Promise.resolve());

  useEffect(() => {
    latest.current = { value, serialized, save, baselineOf, enabled };
  });
  const inflight = useRef<Promise<void> | null>(null);

  /** Resolves when the save running now, and any save queued behind it, has finished. */
  const run = useCallback(async (): Promise<void> => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (running.current) {
      again.current = true;
      return inflight.current ?? undefined;
    }
    const current = latest.current;
    if (!current.enabled || current.serialized === baseline.current) {
      tracker.setPending(id, false);
      return;
    }
    running.current = true;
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
        running.current = false;
        if (again.current) {
          again.current = false;
          await runRef.current();
        } else {
          const next = latest.current;
          tracker.setPending(id, next.enabled && next.serialized !== baseline.current && timer.current !== undefined);
        }
      }
    })();
    inflight.current = job;
    return job;
  }, [id, tracker]);

  useEffect(() => {
    runRef.current = run;
  }, [run]);

  const seeded = useRef(false);
  useEffect(() => {
    if (!ready) {
      tracker.setPending(id, false);
      return;
    }
    if (!seeded.current) {
      seeded.current = true;
      baseline.current = serialized;
    }
    tracker.setBlocked(id, invalid && serialized !== baseline.current);
    if (!enabled || serialized === baseline.current) {
      tracker.setPending(id, false);
      return;
    }
    tracker.setPending(id, true);
    timer.current = window.setTimeout(() => void runRef.current(), delayMs);
    return () => window.clearTimeout(timer.current);
  }, [serialized, enabled, invalid, ready, delayMs, id, tracker]);

  useEffect(() => tracker.registerFlush(id, () => runRef.current()), [id, tracker]);

  // leaving the page flushes what is still waiting for its timer
  useEffect(
    () => () => {
      const current = latest.current;
      if (current.enabled && current.serialized !== baseline.current) void runRef.current();
      tracker.setPending(id, false);
      tracker.setBlocked(id, false);
    },
    [id, tracker],
  );

  /** Takes `next` as what the server holds now (after a reload); nothing is saved for it. */
  const rebase = useCallback((next: T) => {
    baseline.current = JSON.stringify(next);
    setState("idle");
  }, []);

  return { state, retry: run, flush: run, rebase };
}

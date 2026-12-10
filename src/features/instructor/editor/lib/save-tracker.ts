import { useEffect, useState, useSyncExternalStore } from "react";
import { toApiError } from "@/shared/api/errors";

export type SaveState = "idle" | "saving" | "saved" | "error" | "conflict";

/** 409 EDIT_CONFLICT: someone else saved the same thing while this tab was editing (api-contract-editor § 6). */
export function isConflict(error: unknown) {
  const e = toApiError(error);
  return e?.status === 409 && (e.code === "EDIT_CONFLICT" || e.code === undefined);
}

export interface SaveSnapshot {
  state: SaveState;
  savedAt: number | null;
  /** a save is queued, running or failed: the page must not be left silently */
  dirty: boolean;
  /** an edit cannot be saved until an invalid field is corrected */
  blocked: boolean;
  conflictOpen: boolean;
}

/** The editor's one save status: every save goes through `track`; read via useSyncExternalStore so render touches no ref. */
export class SaveTracker {
  private listeners = new Set<() => void>();
  private failed = new Map<string, () => Promise<unknown>>();
  private pending = new Set<string>();
  private blocked = new Set<string>();
  private flushers = new Map<string, () => Promise<void> | void>();
  private inflight = 0;
  private conflict = false;
  private conflictOpen = false;
  private savedAt: number | null;
  private onSaved: (() => void) | undefined;
  private snapshot: SaveSnapshot;

  constructor(initialSavedAt: number | null) {
    this.savedAt = initialSavedAt;
    this.snapshot = this.compute();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  setOnSaved(fn: (() => void) | undefined) {
    this.onSaved = fn;
  }

  private compute(): SaveSnapshot {
    const state: SaveState = this.inflight > 0 ? "saving" : this.conflict ? "conflict" : this.failed.size > 0 ? "error" : this.savedAt ? "saved" : "idle";
    return { state, savedAt: this.savedAt, dirty: this.inflight > 0 || this.failed.size > 0 || this.pending.size > 0 || this.blocked.size > 0, blocked: this.blocked.size > 0, conflictOpen: this.conflictOpen };
  }

  private emit() {
    const next = this.compute();
    const prev = this.snapshot;
    if (next.state === prev.state && next.savedAt === prev.savedAt && next.dirty === prev.dirty && next.blocked === prev.blocked && next.conflictOpen === prev.conflictOpen) return;
    this.snapshot = next;
    this.listeners.forEach((l) => l());
  }

  /** Runs one save and feeds the indicator; the error is rethrown to the caller. */
  track = async <T,>(key: string, fn: () => Promise<T>): Promise<T> => {
    this.inflight += 1;
    this.emit();
    try {
      const result = await fn();
      this.failed.delete(key);
      this.savedAt = Date.now();
      this.onSaved?.();
      return result;
    } catch (error) {
      this.failed.set(key, fn);
      if (isConflict(error)) {
        this.conflict = true;
        this.conflictOpen = true;
      }
      throw error;
    } finally {
      this.inflight -= 1;
      if (this.failed.size === 0) this.conflict = false;
      this.emit();
    }
  };

  /** A debounced edit waits for its timer. */
  setPending(key: string, value: boolean) {
    if (value === this.pending.has(key)) return;
    if (value) this.pending.add(key);
    else this.pending.delete(key);
    this.emit();
  }

  /** An edited form holds an invalid field, so its autosave is not running. */
  setBlocked(key: string, value: boolean) {
    if (value === this.blocked.has(key)) return;
    if (value) this.blocked.add(key);
    else this.blocked.delete(key);
    this.emit();
  }

  /** Every autosave registers how to run now (⌘S, leaving the page). */
  registerFlush(key: string, flush: () => Promise<void> | void) {
    this.flushers.set(key, flush);
    return () => {
      if (this.flushers.get(key) === flush) this.flushers.delete(key);
    };
  }

  flushAll = async () => {
    await Promise.all([...this.flushers.values()].map((flush) => Promise.resolve(flush()).catch(() => undefined)));
  };

  /** "Thử lại": runs every failed save again. */
  retryAll = () => {
    this.conflictOpen = false;
    this.emit();
    for (const [key, fn] of [...this.failed.entries()]) void this.track(key, fn).catch(() => undefined);
  };

  /** A call outside `track` (a tree move, a lesson add) failed: when it is a 409, open the conflict dialog. */
  reportConflict = (error: unknown) => {
    if (!isConflict(error)) return false;
    this.conflictOpen = true;
    this.emit();
    return true;
  };

  dismissConflict = () => {
    this.conflictOpen = false;
    this.emit();
  };
}

/** One tracker for the editor page; `onSaved` runs after every successful save (the readiness refresh). */
export function useSaveTracker(initialSavedAt: number | null, onSaved: () => void) {
  const [tracker] = useState(() => new SaveTracker(initialSavedAt));
  useEffect(() => {
    tracker.setOnSaved(onSaved);
  }, [tracker, onSaved]);
  return tracker;
}

export function useSaveSnapshot(tracker: SaveTracker) {
  return useSyncExternalStore(tracker.subscribe, tracker.getSnapshot);
}

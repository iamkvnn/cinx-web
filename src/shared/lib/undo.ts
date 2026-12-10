import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/stores/toast-store";

export interface UndoableOptions {
  /** Shown in the toast, e.g. "Note deleted". */
  message: string;
  /** Changes the UI at once (optimistic). */
  apply: () => void | Promise<void>;
  /** Puts the UI back; runs on Undo and when `commit` fails. */
  revert: () => void | Promise<void>;
  /** The real server call; runs when the toast expires or is dismissed without Undo. */
  commit: () => void | Promise<void>;
  /** How long Undo stays on offer, in ms (5000 by default). */
  duration?: number;
  /** The error toast's text when `commit` fails; falls back to the error's own message, then to `message`. */
  errorMessage?: string;
}

export type UndoResult = "committed" | "undone" | "failed";

/**
 * Optimistic action with an undo window: `apply` now, a toast with "Hoàn tác", and `commit` once the toast is gone.
 * The wait lives at module level, so it survives the caller unmounting (a route change).
 */
export function useUndoable() {
  const { t } = useTranslation("common");
  const label = t("ux.undo");
  return useCallback(
    async (options: UndoableOptions): Promise<UndoResult> => {
      const { message, apply, revert, commit, duration, errorMessage } = options;
      await apply();
      return new Promise<UndoResult>((resolve) => {
        const store = useToastStore;
        let undone = false;
        let settled = false;
        let unsubscribe = () => {};
        const settle = async () => {
          if (settled) return;
          settled = true;
          unsubscribe();
          window.removeEventListener("pagehide", settle);
          if (undone) return resolve("undone");
          try {
            await commit();
            resolve("committed");
          } catch (error) {
            await revert();
            store.getState().addToast(errorMessage ?? (error instanceof Error && error.message ? error.message : message), "error");
            resolve("failed");
          }
        };
        const id = store.getState().addToast(message, "info", undefined, duration ?? 5000, {
          label,
          onClick: () => {
            undone = true;
            void revert();
          },
        });
        unsubscribe = store.subscribe((state) => {
          if (!state.toasts.some((toast) => toast.id === id)) void settle();
        });
        // a closing tab is a dismissed toast: run the real call rather than lose it
        window.addEventListener("pagehide", settle);
      });
    },
    [label],
  );
}

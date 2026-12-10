import { create } from "zustand";

export type ToastType = "success" | "error" | "warning" | "info";

/** One button on the toast (Hoàn tác, Thử lại); the toast closes after it runs. */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  title?: string;
  duration?: number;
  action?: ToastAction;
}

interface ToastState {
  toasts: Toast[];
  /** Returns the toast's id, for `removeToast`. A toast with an action stays 5 s unless told otherwise. */
  addToast: (message: string, type?: ToastType, title?: string, duration?: number, action?: ToastAction) => string;
  removeToast: (id: string) => void;
}

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  addToast: (message, type = "info", title, duration, action) => {
    const id = Math.random().toString(36).substring(2, 9);
    const ms = duration ?? (action ? 5000 : 4000);
    set((state) => ({
      toasts: [...state.toasts, { id, message, type, title, duration: ms, action }],
    }));

    if (ms > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, ms);
    }
    return id;
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

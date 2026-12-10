import { useToastStore } from "@/shared/stores/toast-store";

export interface EditorToast {
  id: number;
  text: string;
  tone: "info" | "error";
  action?: { label: string; onClick: () => void };
  /** ms; the bar under an action toast counts it down */
  duration: number;
}

/**
 * The editor's toast API (undo, retry), kept so its callers do not change; the toasts themselves go to the
 * app's one stack (shared toast-store, drawn by ToastContainer).
 */
export class ToastStore {
  private seq = 0;
  private ids = new Map<number, string>();

  push = (toast: Omit<EditorToast, "id" | "duration"> & { duration?: number }) => {
    const id = ++this.seq;
    const shared = useToastStore.getState().addToast(toast.text, toast.tone === "error" ? "error" : "info", undefined, toast.duration ?? 5000, toast.action);
    this.ids.set(id, shared);
    return id;
  };

  dismiss = (id: number) => {
    const shared = this.ids.get(id);
    if (shared) useToastStore.getState().removeToast(shared);
    this.ids.delete(id);
  };
}

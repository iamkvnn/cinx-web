import { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import { useToastStore, type Toast } from "@/shared/stores/toast-store";
import { Button } from "../Button";

const TONE = {
  success: { icon: CheckCircle, color: "text-ok", bar: "bg-ok" },
  error: { icon: AlertCircle, color: "text-bad", bar: "bg-bad" },
  warning: { icon: AlertTriangle, color: "text-warn", bar: "bg-warn" },
  info: { icon: Info, color: "text-brand", bar: "bg-brand" },
} as const;

function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const { t } = useTranslation("common");
  const reduced = useReducedMotion();
  const [running, setRunning] = useState(false);
  const tone = TONE[toast.type];
  const Icon = tone.icon;

  // the bar under an action toast counts its time down, so "Hoàn tác" is not a surprise when it disappears
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setRunning(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-lg bg-surface py-3 pl-3.5 pr-2 font-learn text-fg shadow-lg animate-toast-in"
    >
      <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", tone.color)} />
      <div className="min-w-0 flex-1 text-sm">
        {toast.title ? <p className="m-0 mb-0.5 truncate font-bold text-fg">{toast.title}</p> : null}
        <p className="m-0 break-words font-medium text-fg">{toast.message}</p>
      </div>
      {toast.action ? (
        <Button
          variant="soft"
          size="sm"
          onClick={() => {
            toast.action?.onClick();
            onClose();
          }}
        >
          {toast.action.label}
        </Button>
      ) : null}
      <button
        type="button"
        onClick={onClose}
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-sm text-fg-subtle transition-colors duration-fast hover:bg-soft hover:text-fg"
        aria-label={t("toast.close")}
      >
        <X aria-hidden className="size-4" />
      </button>
      {toast.action && toast.duration && !reduced ? (
        <span
          aria-hidden
          className={cn("absolute bottom-0 left-0 h-0.5", tone.bar, running ? "w-0" : "w-full")}
          style={{ transition: `width ${toast.duration}ms linear` }}
        />
      ) : null}
    </div>
  );
}

/** The one toast stack (toast-store), above the assistant button; the editor's undo and retry toasts use it too. */
export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts);
  const removeToast = useToastStore((state) => state.removeToast);
  if (toasts.length === 0) return null;
  return (
    <div aria-live="polite" data-toast-stack className="pointer-events-none fixed inset-x-4 bottom-(--toast-bottom) z-toast flex flex-col gap-2 sm:left-auto sm:right-(--toast-right) sm:w-full sm:max-w-sm">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
      ))}
    </div>
  );
}

import { useRef } from "react";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { Button } from "../Button";
import { Dialog, DialogContent } from "../Dialog";

const TONE = {
  danger: { icon: AlertCircle, tint: "bg-bad-subtle text-bad", button: "danger" },
  warning: { icon: AlertTriangle, tint: "bg-warn-subtle text-warn", button: "primary" },
  info: { icon: Info, tint: "bg-brand-subtle text-brand", button: "primary" },
} as const;

/**
 * The app-wide confirm dialog (confirm-store). It may open over another dialog; Radix stacks them, so Escape
 * and the scrim cancel only this one. Focus starts on Cancel, the safe answer.
 */
export function ConfirmModal() {
  const { t } = useTranslation("common");
  const { isOpen, options, onConfirm, onCancel } = useConfirmStore();
  const cancelRef = useRef<HTMLButtonElement>(null);

  if (!options) return null;
  const { title, message, confirmText = t("confirm.ok"), cancelText = t("confirm.cancel"), type = "info" } = options;
  const tone = TONE[type as keyof typeof TONE] ?? TONE.info;
  const Icon = tone.icon;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent
        size="sm"
        title={
          <span className="flex items-start gap-3">
            <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-md [&_svg]:size-5", tone.tint)}>
              <Icon />
            </span>
            <span className="pt-1.5">{title}</span>
          </span>
        }
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelRef.current?.focus();
        }}
        footer={
          <>
            <Button ref={cancelRef} variant="secondary" size="sm" onClick={onCancel}>{cancelText}</Button>
            <Button variant={tone.button} size="sm" onClick={onConfirm}>{confirmText}</Button>
          </>
        }
      >
        <p className="m-0 whitespace-pre-line text-base text-fg-muted">{message}</p>
      </DialogContent>
    </Dialog>
  );
}

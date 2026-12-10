import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/Button";
import type { ButtonVariant } from "./classes";
import { StudioDialog } from "./StudioDialog";

interface ConfirmDialogProps {
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  tone?: Extract<ButtonVariant, "primary" | "badSolid">;
  /** resolves to close; a rejection keeps the dialog open (the caller toasts) */
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** A StudioDialog asking one question: Huỷ and one action, which shows a spinner and disables both while it runs. */
export function ConfirmDialog({ title, children, confirmLabel, tone = "primary", onConfirm, onClose }: ConfirmDialogProps) {
  const { t } = useTranslation("studio");
  const [running, setRunning] = useState(false);

  async function confirm() {
    if (running) return;
    setRunning(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      setRunning(false);
    }
  }

  return (
    <StudioDialog
      title={title}
      closeLabel={t("common.close")}
      onClose={() => (running ? undefined : onClose())}
      className="w-130"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={running}>{t("common.cancel")}</Button>
          <Button variant={tone === "badSolid" ? "danger" : "primary"} onClick={() => void confirm()} loading={running}>{confirmLabel}</Button>
        </>
      }
    >
      {children ? <div className="grid gap-3 px-5 py-4 text-base font-medium text-fg-muted">{children}</div> : null}
    </StudioDialog>
  );
}

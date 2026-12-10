import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";

interface ConflictDialogProps {
  /** "Giữ nội dung của tôi": closes the dialog; the text stays on the page for the user to paste */
  onKeep: () => void;
  /** "Tải lại": refetches the course and starts the forms again from it */
  onReload: () => void;
}

/** 409 EDIT_CONFLICT (ui-spec § Autosave and conflicts, ew-editor ?conflict). */
export function ConflictDialog({ onKeep, onReload }: ConflictDialogProps) {
  const { t } = useTranslation("studio");
  return (
    <StudioDialog
      title={t("editor.conflict.title")}
      closeLabel={t("common.close")}
      onClose={onKeep}
      className="w-[540px]"
      footer={
        <>
          <button type="button" onClick={onKeep} className={btn("ghost")}>{t("editor.conflict.keep")}</button>
          <button type="button" onClick={onReload} className={btn("primary")}><RefreshCw aria-hidden />{t("editor.conflict.reload")}</button>
        </>
      }
    >
      <p className="m-0 px-5 py-4 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("editor.conflict.text")}</p>
    </StudioDialog>
  );
}

import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StudioDialog } from "../ui/StudioDialog";
import { btn } from "../ui/classes";

/** 409 on a draft: someone, or CozX, saved a newer version. Same dialog as the editor's course conflict, with the draft's words. */
export function DraftConflict({ onKeep, onReload }: { onKeep: () => void; onReload: () => void }) {
  const { t } = useTranslation("studio");
  return (
    <StudioDialog
      title={t("lessonAi.conflict.title")}
      closeLabel={t("common.close")}
      onClose={onKeep}
      className="w-135"
      footer={
        <>
          <button type="button" onClick={onKeep} className={btn("ghost")}>{t("lessonAi.conflict.keep")}</button>
          <button type="button" onClick={onReload} className={btn("primary")}><RefreshCw aria-hidden />{t("lessonAi.conflict.reload")}</button>
        </>
      }
    >
      <p className="m-0 px-5 py-4 text-sm font-medium leading-relaxed text-fg-muted">{t("lessonAi.conflict.text")}</p>
    </StudioDialog>
  );
}

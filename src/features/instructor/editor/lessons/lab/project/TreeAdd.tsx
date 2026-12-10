import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/Tip";

/** The tree header's "new file" button; N does the same. */
export function TreeAddButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const { t } = useTranslation("studio");
  return <IconButton label={t("editor.labProject.tree.add")} keys="N" icon={Plus} tone="brand" onClick={onClick} disabled={disabled} />;
}

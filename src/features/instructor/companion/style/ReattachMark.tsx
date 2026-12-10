import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Scene } from "../../lesson-ai/model";
import { needsReattach } from "./cues";

/** "Cần gắn lại": the scene's lines are shown at its start until CozX attaches them to sentences again. */
export function ReattachMark({ scene }: { scene: Scene }) {
  const { t } = useTranslation("assistant");
  if (!needsReattach(scene)) return null;
  return (
    <span title={t("lessonStyle.reattachHint")} className="inline-flex shrink-0 items-center gap-1 font-bold text-warn-strong [&_svg]:size-3">
      <TriangleAlert aria-hidden />{t("lessonStyle.reattach")}
    </span>
  );
}

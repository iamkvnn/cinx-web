import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

/** "Chữ tràn" (BR-AIS-32): the scene's text is still longer than its box at the smallest size. Compact: the icon alone, named for a screen reader. */
export function OverflowMark({ compact }: { compact?: boolean }) {
  const { t } = useTranslation("studio");
  return (
    <span title={t("lessonAi.overflowHint")} className="inline-flex shrink-0 items-center gap-1 font-bold text-warn-strong [&_svg]:size-3">
      <TriangleAlert aria-hidden />
      {compact ? <span className="sr-only">{t("lessonAi.overflowMark")}</span> : t("lessonAi.overflowMark")}
    </span>
  );
}

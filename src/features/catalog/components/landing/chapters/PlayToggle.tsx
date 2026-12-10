import { Pause, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

/** The visible pause for a card that plays on its own (WCAG 2.2.2), so the pointer never has to stop it. */
export function PlayToggle({ paused, onToggle, className }: { paused: boolean; onToggle: () => void; className?: string }) {
  const { t } = useTranslation("common");
  const label = paused ? t("motion.play") : t("motion.pause");
  return (
    <button type="button" aria-pressed={paused} aria-label={label} title={label} onClick={onToggle} className={cn("ld-toggle", className)}>
      {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
    </button>
  );
}

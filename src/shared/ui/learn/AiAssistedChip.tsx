import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

/** "Có AI hỗ trợ": the instructor wrote this from an AI draft. Quiet, like the AI note on a graded assignment. */
export function AiAssistedChip({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      title={t("aiAssisted.hint")}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10.5px] font-semibold text-fg-subtle shadow-[0_0_0_1px_var(--color-line)]",
        className,
      )}
    >
      <Sparkles aria-hidden className="size-3" />
      {t("aiAssisted.label")}
    </span>
  );
}

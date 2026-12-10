import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

/**
 * The assistant's one entry, bottom right: the dock's button while its column is shut, and the workspace's while
 * its chat is folded or, on a phone, a sheet.
 */
export function AssistantFab({ open, onClick, haspopup, className }: { open: boolean; onClick: () => void; haspopup?: boolean; className?: string }) {
  const { t } = useTranslation("assistant");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup={haspopup ? "dialog" : undefined}
      aria-expanded={open}
      aria-label={t("launcherLabel")}
      title={t("launcher")}
      className={cn(
        "tactile fixed bottom-(--fab-bottom) right-5 z-fab inline-flex size-12 items-center justify-center gap-2 rounded-full font-learn text-sm font-extrabold [--depth:var(--color-ink-depth)] xl:w-auto xl:pl-3.5 xl:pr-4",
        open ? "bg-ai text-white hover:bg-ai/90" : "bg-ink text-white hover:bg-ink/90",
        className,
      )}
    >
      <Sparkles aria-hidden className={cn("size-4.5", open ? "text-white" : "text-pop")} />
      <span className="max-xl:sr-only">{t("launcher")}</span>
    </button>
  );
}
